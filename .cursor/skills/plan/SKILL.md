---
name: plan
description: >-
  Assess whether and how to integrate Cursor Agent Kit (Team Kit plugin, project
  skills, hooks, MCP, SDK) into Uncover Truth. Use when the user runs /plan,
  asks "can we integrate agent kit to this project", or wants an integration
  plan for Cursor agents, plugins, or the Cursor SDK in this repo.
disable-model-invocation: true
---

# /plan — Agent Kit Integration for Uncover Truth

Answer: **can we integrate agent kit to this project**

Produce a feasibility plan, not implementation. Do not install packages, edit app code, or open PRs unless the user approves a phase from the plan.

## Scope: What "Agent Kit" Means Here

Cursor has no single product named "Agent Kit." Map the user's intent to one or more layers:

| Layer                          | What it is                                                         | Touches runtime app?               |
| ------------------------------ | ------------------------------------------------------------------ | ---------------------------------- |
| **Cursor Team Kit**            | Marketplace plugin (skills, subagents, rules) for IDE/CI workflows | No — developer tooling only        |
| **Project plugin**             | `.cursor-plugin/` or `.cursor/skills/`, rules, hooks in-repo       | No — developer tooling only        |
| **Cursor SDK** (`@cursor/sdk`) | Programmatic agents for scripts, CI, backends                      | Only if you add automation scripts |
| **In-game AI**                 | Existing `/api/ai/*` with Ollama + BYOK providers                  | Yes — already integrated           |

These layers are **orthogonal**. Team Kit improves how contributors work in Cursor; it does not replace or require changes to the Express AI hint pipeline.

## Before Planning

Read these files first (skip missing ones):

- `AGENTS.md` — hard constraints for AI contributors
- `README.md` — architecture, AI assistance section, deployment
- `package.json` — workspaces, scripts, validation chain
- `.gitlab-ci.yml` — CI stages already enforced
- `server/ai/` — existing provider abstraction (Ollama, OpenAI, Gemini, Anthropic)

Note project constraints that affect integration:

- JavaScript monorepo (`client/`, `server/`, `shared/`); do not migrate app code to TypeScript
- Do not add root `tsconfig.json` for app code (type-check exists for tooling only)
- Preserve game behavior and visual design
- AGPL-3.0 — any bundled automation/scripts inherit license obligations
- Vercel serverless (`api/index.js`) + local Express dev split
- BYOK tokens are request-scoped in the browser; never persisted server-side

## Decision Framework

Work through these questions in order. Stop early when the answer is clearly "no value" for a layer.

### 1. Goal classification

| User goal                                                      | Recommended layer                             | Avoid                                     |
| -------------------------------------------------------------- | --------------------------------------------- | ----------------------------------------- |
| Better CI fixes, code review, local UI checks in Cursor        | Team Kit or custom project skills/hooks       | Rewriting in-game AI                      |
| Repo-specific agent knowledge (puzzle rules, i18n, compliance) | `.cursor/skills/` + `AGENTS.md`               | Duplicating `skills.md` without structure |
| Automated PRs, scheduled agents, CI bots                       | Cursor SDK in a `scripts/` or `tools/` folder | Embedding SDK in Express request path     |
| Smarter in-game hints for players                              | Extend `server/ai/` providers                 | Cursor SDK (wrong runtime)                |

### 2. Team Kit fit (IDE workflow)

**Good fit** when the team uses Cursor and wants:

- `fix-ci`, `check-compiler-errors`, `deslop` skills aligned with existing `npm run lint && npm run test && npm run build`
- `ci-watcher` subagent during GitLab MR review
- `control-ui` for verifying React/Vite UI locally

**Friction**:

- GitLab CI (not GitHub Actions) — some Team Kit skills assume GitHub PR checks; note gaps and fall back to GitLab log URLs
- No change to player-facing features

**Recommendation pattern**: install Team Kit at user or project level; add 1–2 project-specific skills for puzzle/i18n/compliance rules rather than forking Team Kit.

### 3. Project-native agent kit (in-repo)

**Good fit** — low risk, high value:

```
.cursor/
├── skills/          # domain skills (puzzles, i18n, AI providers, compliance)
└── hooks.json       # optional: pre-commit alignment with husky
```

Align new skills with existing docs: `AGENTS.md`, `skills.md`, `CONTRIBUTING.md`.

**Do not** duplicate validation scripts already in `package.json`; skills should _invoke_ them.

### 4. Cursor SDK fit (programmatic)

**Good fit** for automation outside the game:

- GitLab CI job that runs `Agent.prompt(...)` for release changelog drafts or compliance doc checks
- Local script to generate puzzle content drafts (human review required)
- Cloud agent opening MRs for dependency bumps (with `skipReviewerRequest` in CI)

**Poor fit**:

- Replacing `server/ai/aiService.js` hint/explain endpoints
- Running agents inside Vercel serverless handlers (cold start, secrets, timeout)
- Adding `@cursor/sdk` to `client/` or `server/` workspace dependencies without isolation

**Isolation pattern** (recommended if SDK is approved):

```
tools/agent-sdk/     # separate package.json, TypeScript OK here only
├── package.json     # @cursor/sdk dependency
├── run-ci-fix.mjs   # invoked from GitLab with CURSOR_API_KEY secret
└── README.md        # not required by compliance; add only if user asks
```

Read the `sdk` skill before proposing SDK code. Require `CURSOR_API_KEY` as a CI secret, never in `.env.example` committed values.

### 5. In-game AI boundary

Existing architecture is correct for players:

- Browser → Express `/api/ai/hint|explain` → provider registry → Ollama or BYOK cloud LLM
- Rate limits, redaction, local-only mode already in `server/ai/`

Agent Kit integration **must not** merge Cursor agent runtime into this path unless the user explicitly requests a separate "admin/dev agent" feature with its own auth and rate limits.

## Output Template

Deliver the plan in this structure:

```markdown
# Agent Kit Integration Plan — Uncover Truth

## Executive summary

[2–3 sentences: recommended yes/no/partial, primary layer, main reason]

## Current state

[Bullet summary of existing AI + dev tooling relevant to the ask]

## Recommended approach

[Primary layer + secondary optional layer]

## What we will NOT do

[Explicit non-goals, especially in-game AI replacement and TS migration]

## Phases

### Phase 0 — Discovery (no code)

- [ ] …

### Phase 1 — …

- [ ] …

### Phase N — …

- [ ] …

## Risks and mitigations

| Risk | Impact | Mitigation |
| ---- | ------ | ---------- |

## Validation

[Which existing npm scripts prove each phase; no new validation chain unless necessary]

## Open questions

[Only questions you cannot answer from the repo — max 3]
```

## Phase Sizing Guide

Keep phases small and reviewable:

| Phase | Typical deliverable                           | Validates with                                |
| ----- | --------------------------------------------- | --------------------------------------------- |
| 0     | Written plan approval                         | N/A                                           |
| 1     | Team Kit or 1 project skill                   | Manual `/skill-name` smoke test               |
| 2     | `.cursor/skills/` for puzzles/i18n/compliance | Agent invokes skill; `npm run test` unchanged |
| 3     | Optional `tools/agent-sdk/` + GitLab secret   | Dry-run script locally; CI job in draft MR    |
| 4     | Optional hooks mirroring husky                | `pre-commit run --all-files`                  |

## Anti-patterns for This Repo

- Installing `@cursor/sdk` in root `package.json` workspaces
- Using Cursor cloud agents against production Vercel without repo clone access review
- Storing `CURSOR_API_KEY` in `.env.example` or client bundle
- Skills that rewrite puzzle logic without `test/shared.test.js` coverage
- Team Kit skills that assume GitHub-only CI without documenting GitLab equivalents

## After the Plan

End with a single decision ask:

> **Proceed with Phase [N]?** (yes / adjust scope / no)

Do not start implementation until the user confirms.
