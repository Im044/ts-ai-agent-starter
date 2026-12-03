import { AgentRunner, createModelAdapter } from "./agent.js";
import { loadConfig } from "./config.js";
import { createDefaultRegistry } from "./tools/index.js";

function parseArgs(argv: string[]): { goal: string; json: boolean } {
  let json = false;
  const positional: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--json") {
      json = true;
    } else if (arg === "--goal" && i + 1 < argv.length) {
      positional.push(argv[++i]);
    } else if (!arg.startsWith("--")) {
      positional.push(arg);
    }
  }

  return {
    goal: positional.join(" ").trim() || "Calculate 25 * 4 + 10",
    json,
  };
}

async function main(): Promise<void> {
  const { goal, json } = parseArgs(process.argv.slice(2));
  const config = loadConfig();
  const registry = createDefaultRegistry();
  const adapter = createModelAdapter(config);
  const runner = new AgentRunner(adapter, registry, config.maxSteps);

  const result = await runner.run(goal);

  if (json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  console.log(`Goal: ${goal}`);
  console.log(`Provider: ${config.provider} (${config.model})`);
  for (const step of result.steps) {
    if (step.action.type === "tool_call") {
      console.log(
        `[Step ${step.step}] tool=${step.action.tool} args=${JSON.stringify(step.action.args)} -> ${step.toolOutput}`
      );
    } else {
      console.log(`[Step ${step.step}] final`);
    }
  }
  console.log(`\n${result.answer}`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Error: ${message}`);
  process.exitCode = 1;
});
