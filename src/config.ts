export type LlmProvider = "mock" | "openai";

export interface AppConfig {
  provider: LlmProvider;
  apiKey?: string;
  baseUrl: string;
  model: string;
  maxSteps: number;
  logLevel: "debug" | "info" | "warn" | "error";
}

/**
 * Loads and validates runtime configuration from environment variables.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const rawProvider = (env.LLM_PROVIDER ?? "mock").trim().toLowerCase();
  if (rawProvider !== "mock" && rawProvider !== "openai") {
    throw new Error(`Invalid LLM_PROVIDER "${rawProvider}". Expected "mock" or "openai".`);
  }

  const rawMaxSteps = env.AGENT_MAX_STEPS ?? "5";
  const maxSteps = Number.parseInt(rawMaxSteps, 10);
  if (!Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > 25) {
    throw new Error(`Invalid AGENT_MAX_STEPS "${rawMaxSteps}". Expected an integer between 1 and 25.`);
  }

  const apiKey = env.LLM_API_KEY?.trim() || undefined;
  if (rawProvider === "openai" && (!apiKey || apiKey === "your-api-key-here")) {
    throw new Error("LLM_API_KEY must be set to a valid key when LLM_PROVIDER=openai.");
  }

  const rawLogLevel = (env.LOG_LEVEL ?? "info").trim().toLowerCase();
  const validLevels = new Set(["debug", "info", "warn", "error"]);
  const logLevel = validLevels.has(rawLogLevel)
    ? (rawLogLevel as AppConfig["logLevel"])
    : "info";

  return {
    provider: rawProvider,
    apiKey,
    baseUrl: (env.LLM_BASE_URL ?? "https://api.openai.com/v1").replace(/\/+$/, ""),
    model: env.LLM_MODEL?.trim() || "gpt-4o-mini",
    maxSteps,
    logLevel,
  };
}
