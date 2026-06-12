# Uncover Truth

Uncover Truth is a full-stack AGPLv3 logic puzzle game built with React, Vite, Express, Docker, automated tests, and GitLab compliance tooling.

Players assign each suspect as a truth-teller or liar, then validate the only logically consistent solution. The application uses a React/Vite client, an Express API, shared JavaScript puzzle logic, and a production Docker image.

Live deployment: https://uncover-truth.vercel.app

## Project Description

Use this GitLab project description:

```text
Uncover Truth is a full-stack AGPLv3 logic puzzle game built with React, Vite, Express, Docker, automated tests, and GitLab compliance tooling.
```

## Features

- Truth-teller and liar logic puzzles
- Difficulty modes with scoring, timers, and hints
- Optional AI hints and solution explanations through Ollama or BYOK cloud providers
- React frontend with Vite
- Express API and static production serving
- Shared puzzle validation logic
- Docker and Docker Compose support
- ESLint, Prettier, Knip, Vitest, coverage, Gitleaks, Git-Cliff, and GitLab CI configuration

## Requirements

- Node.js >= 20
- npm
- Docker and Docker Compose, optional
- pre-commit, optional for local hooks
- gitleaks and git-cliff, optional for local security scanning and changelog generation

## Install

```bash
npm install
```

This installs the root tooling and workspace dependencies for `client` and `server`.

## Run Locally

```bash
npm run build
npm run dev
```

Open `http://localhost:3000`.

For frontend-only development:

```bash
npm run dev --workspace client
```

The Vite dev server runs on `http://localhost:5173` and proxies `/api` to `http://localhost:3000`.

## Docker

```bash
docker compose up --build
```

Open `http://localhost:3000`.

If Ollama is running on the host machine, Docker Desktop users can keep the default `OLLAMA_BASE_URL` value from
`docker-compose.yml`. Linux users may need to set `OLLAMA_BASE_URL` to an address reachable from the container.

## Vercel Deployment

This repository is ready for Vercel.

Production URL: https://uncover-truth.vercel.app

Recommended Vercel project settings:

```text
Framework Preset: Other
Build Command: npm run build
Output Directory: client/dist
Install Command: npm install
```

The included `vercel.json` configures:

- `client/dist` as the static frontend output
- `/api/*` rewrites to the Express serverless function in `api/index.js`
- SPA fallback rewrites to `index.html`

Deploy with the Vercel CLI:

```bash
npm install -g vercel
vercel
vercel --prod
```

Or import the Git repository in the Vercel dashboard and deploy from the `main` branch.

Note: the local Express server is still used for `npm run dev`. Vercel uses `api/index.js` as the serverless API entrypoint.

## Environment

Copy `.env.example` when local overrides are needed.

```text
NODE_ENV=development
PORT=3000
OLLAMA_BASE_URL=http://host.docker.internal:11434
AI_REQUEST_TIMEOUT_MS=15000
AI_RATE_LIMIT_WINDOW_MS=60000
AI_RATE_LIMIT_MAX=20
```

## AI Assistance

AI assistance is optional and request-scoped. The game supports:

- Ollama for local inference without an API key
- OpenAI, Gemini, and Anthropic through Bring Your Own Key tokens entered in the browser
- Local-only privacy mode, which restricts AI requests to Ollama
- AI hint generation and AI solution explanation requests

BYOK tokens are held only in browser memory and sent with each AI request. They are not written to `localStorage`,
server environment files, logs, or the repository.

Start Ollama locally, then pull a supported model:

```bash
ollama pull llama3.1
```

The backend checks Ollama through `OLLAMA_BASE_URL`, defaulting to `http://localhost:11434` outside Docker.

AI API examples:

```bash
curl http://localhost:3000/api/ai/providers
```

```bash
curl -X POST http://localhost:3000/api/ai/hint \
  -H "Content-Type: application/json" \
  -d '{"provider":"ollama","model":"llama3.1","puzzleIndex":0,"assignments":{"alice":"truth"}}'
```

```bash
curl -X POST http://localhost:3000/api/ai/explain \
  -H "Content-Type: application/json" \
  -d '{"provider":"openai","model":"gpt-4o-mini","apiKey":"request-scoped-token","puzzleIndex":0,"assignments":{}}'
```

Migration note: no database or saved-key migration is required. Existing players see the same puzzle behavior until
they choose to use AI settings.

## Scripts

```bash
npm run install:all
npm run dev
npm run build
npm run start
npm run lint
npm run lint:fix
npm run format
npm run format:check
npm run knip
npm run test
npm run coverage
npm run audit
npm run changelog
```

## Compliance Validation

Run the full local validation sequence before release:

```bash
npm install
npm run lint
npm run format:check
npm run knip
npm run test
npm run coverage
npm run audit
npm run build
```

Coverage output is generated in `coverage/`, including `coverage/lcov.info`.

## Security

Secret scanning is configured with `.gitleaks.toml`, GitLab CI, and pre-commit. Run locally with:

```bash
gitleaks detect --source . --config .gitleaks.toml --redact
```

Dependency auditing is explicit:

```bash
npm audit --audit-level=high
```

Report vulnerabilities using the process in `SECURITY.md`.

## Pre-commit Hooks

Install and run hooks:

```bash
pre-commit install
pre-commit run --all-files
```

Hooks cover whitespace, JSON/YAML checks, ESLint, and Gitleaks.

## Changelog

`CHANGELOG.md` follows Keep a Changelog and Semantic Versioning. Generate updates with:

```bash
npm run changelog
```

This uses `git-cliff -o CHANGELOG.md`.

## Release Tags

Do not create tags automatically from CI or automation. For the initial release, run:

```bash
git tag -a v1.0.0 -m "Initial release"
git push origin v1.0.0
```

## Repository Structure

```text
.
├── client/              # React/Vite frontend
├── server/              # Express server
├── shared/              # Shared puzzle data and validation
├── specs/               # Spec-kit feature docs
├── test/                # Vitest test suite
├── Dockerfile
├── docker-compose.yml
├── package.json
└── README.md
```

Generated dependency and build artifacts such as `node_modules/`, `client/dist/`, and `coverage/` are intentionally ignored.

## License

This project is licensed under the GNU Affero General Public License v3.0 only. See `LICENSE`.
