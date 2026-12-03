import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AgentRunner, MockModelAdapter, type ModelAdapter } from "../src/agent.js";
import { loadConfig } from "../src/config.js";
import { createDefaultRegistry, evaluateArithmetic } from "../src/tools/index.js";

describe("loadConfig", () => {
  it("loads safe defaults for offline mock mode", () => {
    const cfg = loadConfig({});
    assert.equal(cfg.provider, "mock");
    assert.equal(cfg.maxSteps, 5);
    assert.equal(cfg.model, "gpt-4o-mini");
  });

  it("rejects openai provider without a valid API key", () => {
    assert.throws(
      () => loadConfig({ LLM_PROVIDER: "openai", LLM_API_KEY: "your-api-key-here" }),
      /LLM_API_KEY/
    );
  });

  it("rejects out-of-range AGENT_MAX_STEPS", () => {
    assert.throws(() => loadConfig({ AGENT_MAX_STEPS: "0" }), /AGENT_MAX_STEPS/);
  });
});

describe("evaluateArithmetic & ToolRegistry", () => {
  it("evaluates arithmetic expressions with precedence and parentheses", () => {
    assert.equal(evaluateArithmetic("25 * 4 + (10 - 2) / 2"), 104);
    assert.equal(evaluateArithmetic("-5 + 12"), 7);
  });

  it("rejects unsafe characters and division by zero", () => {
    assert.throws(() => evaluateArithmetic("process.exit(1)"), /unsupported/);
    assert.throws(() => evaluateArithmetic("10 / 0"), /Division by zero/);
  });

  it("executes built-in tools and handles unknown tools safely", async () => {
    const registry = createDefaultRegistry();
    const stats = await registry.execute("text_stats", { text: "hello world\nsecond line" });
    assert.equal(stats.ok, true);
    assert.deepEqual(JSON.parse(stats.output), { characters: 23, words: 4, lines: 2 });

    const missing = await registry.execute("does_not_exist", {});
    assert.equal(missing.ok, false);
  });
});

describe("AgentRunner", () => {
  it("completes a multi-step tool call using MockModelAdapter", async () => {
    const runner = new AgentRunner(new MockModelAdapter(), createDefaultRegistry(), 5);
    const result = await runner.run("Calculate 12 * 3 + 4");

    assert.equal(result.completed, true);
    assert.equal(result.steps.length, 2);
    assert.equal(result.steps[0].action.type, "tool_call");
    assert.equal(result.steps[0].toolOutput, "40");
    assert.equal(result.answer, "Result: 40");
  });

  it("stops cleanly when maxSteps is reached", async () => {
    const loopingAdapter: ModelAdapter = {
      async decide() {
        return { type: "tool_call", tool: "system_info", args: {} };
      },
    };
    const runner = new AgentRunner(loopingAdapter, createDefaultRegistry(), 2);
    const result = await runner.run("Loop forever");

    assert.equal(result.completed, false);
    assert.equal(result.steps.length, 2);
    assert.match(result.answer, /Reached max steps \(2\)/);
  });
});
