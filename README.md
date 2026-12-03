# ts-ai-agent-starter

A lightweight, production-ready **TypeScript AI Agent & Tool-Calling Starter** inspired by trending TypeScript agent architectures ([openclaw/openclaw](https://github.com/openclaw/openclaw) & [morluto/rea](https://github.com/morluto/rea)).

Designed with zero runtime dependencies, strict TypeScript typing, an offline `mock` mode that runs immediately without API keys, an OpenAI-compatible `fetch` adapter, unit tests via `node:test`, Docker packaging, and GitHub Actions CI.

---

## Folder Structure

```text
ts-ai-agent-starter/
├── .github/
│   └── workflows/
│       └── ci.yml          # Automated typecheck, build, and test pipeline
├── src/
│   ├── agent.ts            # Bounded ReAct agent loop & model adapters (mock + OpenAI-compatible)
│   ├── config.ts           # Environment variable loader & strict validation
│   ├── index.ts            # CLI entry point (--goal, --json)
│   └── tools/
│       └── index.ts        # Typed ToolRegistry + calculator, text_stats, system_info tools
├── tests/
│   └── agent.test.ts       # Unit & integration tests using Node's built-in test runner
├── .dockerignore
├── .env.example            # Safe environment template (never commit real secrets)
├── .gitignore
├── Dockerfile              # Multi-stage production container (non-root user)
├── LICENSE                 # MIT License
├── package.json
└── tsconfig.json
```

---

## What Was Built

1. **Typed Tool Registry (`src/tools/index.ts`)**: Pluggable `ToolRegistry` with safe error isolation and three built-in tools (`calculator` with a safe recursive-descent arithmetic parser—no `eval`, `text_stats`, and `system_info`).
2. **Bounded Agent Loop (`src/agent.ts`)**: `AgentRunner` executes a step-bounded tool-calling loop with two adapters:
   - `MockModelAdapter`: Works offline out of the box for local testing and CI.
   - `OpenAICompatibleAdapter`: Uses native `fetch` against any OpenAI-compatible `/chat/completions` endpoint with zero external SDK bloat.
3. **Strict Config Validation (`src/config.ts`)**: Validates `LLM_PROVIDER`, `AGENT_MAX_STEPS` (`1–25`), and `LLM_API_KEY` before execution.
4. **CLI & JSON Output (`src/index.ts`)**: Run goals directly from the terminal in human-readable or `--json` mode.
5. **Tests, Docker & CI**: Full `node:test` suite, multi-stage `Dockerfile`, and `.github/workflows/ci.yml`.

---

## Quick Start (Local)

### Prerequisites
- **Node.js** `>= 22.0.0` (tested on Node `24.x`)
- **npm** `>= 10.0.0`

### 1. Install & Configure
```bash
git clone https://github.com/Im044/ts-ai-agent-starter.git
cd ts-ai-agent-starter
npm install
cp .env.example .env
```

> By default, `LLM_PROVIDER=mock` in `.env.example`, so you can run and test everything immediately with **zero API keys**.

### 2. Build & Run
```bash
npm run build
npm start -- --goal "Calculate 25 * 4 + 10"
```

JSON output mode:
```bash
npm start -- --goal "Count words in this sample text" --json
```

Development watch mode (Node native TypeScript stripping):
```bash
npm run dev -- --goal "Show system info"
```

### 3. Using an OpenAI-Compatible Provider
Update `.env`:
```env
LLM_PROVIDER=openai
LLM_API_KEY=sk-your-real-key
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-4o-mini
```
Then run `npm start -- --goal "Your task here"`.

---

## Testing & Verification

```bash
npm run typecheck   # Strict TypeScript check (tsc --noEmit)
npm run build       # Compile to dist/
npm test            # Compile and run all tests via node --test
```

---

## Deployment

### Option A: Docker (Recommended for Containers / Cloud Run / Fly.io / Railway)
Build the multi-stage production image:
```bash
docker build -t ts-ai-agent-starter .
```

Run in offline mock mode:
```bash
docker run --rm ts-ai-agent-starter --goal "Calculate 15 * 8"
```

Run with an OpenAI-compatible API key:
```bash
docker run --rm -e LLM_PROVIDER=openai -e LLM_API_KEY=sk-your-key ts-ai-agent-starter --goal "Summarize system info"
```

### Option B: Cloud Platforms (Railway / Render / Fly.io)
1. Connect this GitHub repository to your platform of choice.
2. Set the build method to **Dockerfile** (or `npm ci && npm run build` with start command `npm start`).
3. Add environment variables (`LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL`, `AGENT_MAX_STEPS`) in the platform's secret manager—never commit `.env`.

---

## License

MIT — see [LICENSE](./LICENSE).
