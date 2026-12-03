import os from "node:os";

export interface ToolResult {
  ok: boolean;
  output: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, string>;
  execute(args: Record<string, unknown>): Promise<ToolResult> | ToolResult;
}

/**
 * Evaluates a basic arithmetic expression (+, -, *, /, parentheses) without eval.
 */
export function evaluateArithmetic(expression: string): number {
  const cleaned = expression.replace(/\s+/g, "");
  if (!cleaned || !/^[0-9+\-*/().]+$/.test(cleaned)) {
    throw new Error("Expression contains unsupported characters.");
  }

  let pos = 0;

  const parseExpression = (): number => {
    let value = parseTerm();
    while (pos < cleaned.length && (cleaned[pos] === "+" || cleaned[pos] === "-")) {
      const op = cleaned[pos++];
      const right = parseTerm();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  };

  const parseTerm = (): number => {
    let value = parseFactor();
    while (pos < cleaned.length && (cleaned[pos] === "*" || cleaned[pos] === "/")) {
      const op = cleaned[pos++];
      const right = parseFactor();
      if (op === "/") {
        if (right === 0) throw new Error("Division by zero.");
        value /= right;
      } else {
        value *= right;
      }
    }
    return value;
  };

  const parseFactor = (): number => {
    if (cleaned[pos] === "+" || cleaned[pos] === "-") {
      const sign = cleaned[pos++] === "-" ? -1 : 1;
      return sign * parseFactor();
    }
    if (cleaned[pos] === "(") {
      pos++;
      const value = parseExpression();
      if (cleaned[pos] !== ")") {
        throw new Error("Mismatched parentheses.");
      }
      pos++;
      return value;
    }
    const start = pos;
    while (pos < cleaned.length && /[0-9.]/.test(cleaned[pos])) {
      pos++;
    }
    if (start === pos) {
      throw new Error(`Unexpected token at position ${pos}.`);
    }
    const num = Number(cleaned.slice(start, pos));
    if (!Number.isFinite(num)) {
      throw new Error("Invalid numeric literal.");
    }
    return num;
  };

  const result = parseExpression();
  if (pos !== cleaned.length) {
    throw new Error(`Unexpected trailing input at position ${pos}.`);
  }
  return result;
}

/**
 * Registry that stores and dispatches typed agent tools.
 */
export class ToolRegistry {
  private readonly tools = new Map<string, ToolDefinition>();

  register(tool: ToolDefinition): this {
    if (this.tools.has(tool.name)) {
      throw new Error(`Tool "${tool.name}" is already registered.`);
    }
    this.tools.set(tool.name, tool);
    return this;
  }

  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  list(): ToolDefinition[] {
    return Array.from(this.tools.values());
  }

  async execute(name: string, args: Record<string, unknown>): Promise<ToolResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      return { ok: false, output: `Unknown tool: ${name}` };
    }
    try {
      return await tool.execute(args);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { ok: false, output: `Tool "${name}" failed: ${message}` };
    }
  }
}

/**
 * Creates a ToolRegistry preloaded with safe, built-in utility tools.
 */
export function createDefaultRegistry(): ToolRegistry {
  const registry = new ToolRegistry();

  registry.register({
    name: "calculator",
    description: "Evaluate a basic arithmetic expression (+, -, *, /, parentheses).",
    parameters: { expression: "string" },
    execute(args) {
      const expr = typeof args.expression === "string" ? args.expression : "";
      const result = evaluateArithmetic(expr);
      return { ok: true, output: String(result) };
    },
  });

  registry.register({
    name: "text_stats",
    description: "Count characters, words, and lines in a text string.",
    parameters: { text: "string" },
    execute(args) {
      const text = typeof args.text === "string" ? args.text : "";
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      const lines = text ? text.split(/\r?\n/).length : 0;
      return {
        ok: true,
        output: JSON.stringify({ characters: text.length, words, lines }),
      };
    },
  });

  registry.register({
    name: "system_info",
    description: "Return runtime platform, Node.js version, and UTC timestamp.",
    parameters: {},
    execute() {
      return {
        ok: true,
        output: JSON.stringify({
          node: process.version,
          platform: os.platform(),
          arch: os.arch(),
          timestamp: new Date().toISOString(),
        }),
      };
    },
  });

  return registry;
}
