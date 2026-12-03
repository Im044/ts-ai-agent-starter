import type { AppConfig } from "./config.js";
import type { ToolDefinition, ToolRegistry } from "./tools/index.js";

export type AgentAction =
  | { type: "tool_call"; tool: string; args: Record<string, unknown>; thought?: string }
  | { type: "final"; answer: string; thought?: string };

export interface AgentMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
}

export interface ModelAdapter {
  decide(messages: AgentMessage[], tools: ToolDefinition[]): Promise<AgentAction>;
}

export interface AgentStepLog {
  step: number;
  action: AgentAction;
  toolOutput?: string;
}

export interface AgentRunResult {
  answer: string;
  steps: AgentStepLog[];
  completed: boolean;
}

/**
 * Deterministic offline adapter for local development, demos, and testing.
 */
export class MockModelAdapter implements ModelAdapter {
  async decide(messages: AgentMessage[]): Promise<AgentAction> {
    const lastTool = [...messages].reverse().find((m) => m.role === "tool");
    if (lastTool) {
      return {
        type: "final",
        thought: "Tool returned a result; summarizing for the user.",
        answer: `Result: ${lastTool.content}`,
      };
    }

    const userMsg = messages.find((m) => m.role === "user")?.content ?? "";
    const calcMatch = userMsg.match(/([0-9]+(?:\.[0-9]+)?(?:\s*[+\-*/]\s*[0-9]+(?:\.[0-9]+)?)+)/);
    if (calcMatch) {
      return {
        type: "tool_call",
        thought: "Detected an arithmetic expression; invoking calculator.",
        tool: "calculator",
        args: { expression: calcMatch[1] },
      };
    }

    if (/\b(word|char|count|stats)\b/i.test(userMsg)) {
      return {
        type: "tool_call",
        thought: "Detected a text statistics request; invoking text_stats.",
        tool: "text_stats",
        args: { text: userMsg },
      };
    }

    if (/\b(system|node|platform|version|time)\b/i.test(userMsg)) {
      return {
        type: "tool_call",
        thought: "Detected a system info request; invoking system_info.",
        tool: "system_info",
        args: {},
      };
    }

    return {
      type: "final",
      thought: "No tool required; returning direct response.",
      answer: `Processed goal in mock mode: "${userMsg}"`,
    };
  }
}

/**
 * OpenAI-compatible chat completions adapter using native fetch (zero SDK dependencies).
 */
export class OpenAICompatibleAdapter implements ModelAdapter {
  constructor(private readonly config: AppConfig) {}

  async decide(messages: AgentMessage[], tools: ToolDefinition[]): Promise<AgentAction> {
    const toolGuide = tools
      .map((t) => `- ${t.name}: ${t.description} (params: ${JSON.stringify(t.parameters)})`)
      .join("\n");

    const systemPrompt = [
      "You are a concise tool-using AI agent. Respond ONLY with valid JSON.",
      'To call a tool: {"type":"tool_call","tool":"<name>","args":{...},"thought":"..."}',
      'To finish: {"type":"final","answer":"...","thought":"..."}',
      `Available tools:\n${toolGuide}`,
    ].join("\n\n");

    const response = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.model,
        temperature: 0,
        messages: [
          { role: "system", content: systemPrompt },
          ...messages.map((m) => ({
            role: m.role === "tool" ? "user" : m.role,
            content: m.role === "tool" ? `Tool output: ${m.content}` : m.content,
          })),
        ],
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`LLM API error (${response.status}): ${body}`);
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content?.trim();
    if (!raw) {
      throw new Error("LLM API returned an empty response.");
    }

    return JSON.parse(raw) as AgentAction;
  }
}

/**
 * Executes a bounded multi-step tool-calling loop for a given user goal.
 */
export class AgentRunner {
  constructor(
    private readonly adapter: ModelAdapter,
    private readonly registry: ToolRegistry,
    private readonly maxSteps = 5
  ) {}

  async run(goal: string): Promise<AgentRunResult> {
    const messages: AgentMessage[] = [{ role: "user", content: goal }];
    const steps: AgentStepLog[] = [];

    for (let step = 1; step <= this.maxSteps; step++) {
      const action = await this.adapter.decide(messages, this.registry.list());

      if (action.type === "final") {
        steps.push({ step, action });
        return { answer: action.answer, steps, completed: true };
      }

      const result = await this.registry.execute(action.tool, action.args);
      steps.push({ step, action, toolOutput: result.output });

      messages.push({
        role: "assistant",
        content: JSON.stringify(action),
      });
      messages.push({
        role: "tool",
        content: result.output,
      });
    }

    return {
      answer: `Reached max steps (${this.maxSteps}) without a final answer.`,
      steps,
      completed: false,
    };
  }
}

/**
 * Builds the appropriate ModelAdapter for the active configuration.
 */
export function createModelAdapter(config: AppConfig): ModelAdapter {
  return config.provider === "openai"
    ? new OpenAICompatibleAdapter(config)
    : new MockModelAdapter();
}
