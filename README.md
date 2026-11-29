# 1CE v2

1CE v2 is an independent music-project platform. The monorepo contains a React + TypeScript frontend, a Node.js API, a PostgreSQL database model and private Cloudflare R2 storage.

**Documentation:** Start here for local setup, then read the current checkpoint and engineering protocol in [docs/architecture.md](docs/architecture.md). Dedicated operational guides: [domain cutover](docs/domain-cutover-1ce-lol.md), [Instagram](docs/instagram-integration.md), [TikTok drafts](docs/tiktok-integration.md), and [Meta receipts](docs/t061-meta-receipts.md). Dated records are historical unless explicitly marked current.

## Current verified frontend checkpoint (2026-11-29 UTC)

- **Production:** [1ce.lol](https://1ce.lol) is served by Vercel project `1ce-v2`. Deployment for main `422d47cfd607ebd396677fba2d6b4a661045fba9` ([PR #146](https://github.com/tofdidthat/1ce-v2/pull/146)) was verified READY at the official domain. All seven PR checks passed. This is release evidence, not authenticated browser acceptance.
- **Architecture:** React/TypeScript web on Vercel; Node/TypeScript API at `https://1ce-v2-production.up.railway.app`; PostgreSQL and private Cloudflare R2. Keep v1 data and media isolated. The domain cutover was performed in November; do not repeat its historical pre-cutover instructions.
- **Projects:** Home and Profile reuse the inline Classic pack detail, direct track list, persistent player and authorized media. Pack metadata shows author, tracks and total duration; the experimental second layout and transition were removed. Waveform persistence, track ordering, drag-to-combine, non-destructive removal, downloads and stems are implemented in source. See the architecture guide for validation limits.
- **Publishing:** Source includes YouTube, Instagram Reels, and TikTok inbox drafts. TikTok is **not** automatic public Direct Post. Feature flags, provider approvals, credentials and real external-account acceptance must be checked separately. Telegram/Discord are not active publishers.
- **Next:** Review old open PRs before merging anything; prioritize scoped cleanup and performance/validation work listed in the architecture guide. Do not treat old roadmap checkpoints as deployment instructions.

## Repository structure

| Directory | Responsibility |
| --- | --- |
| `apps/web/` | Vite/React frontend, UI components, styling and frontend tests |
| `apps/api/` | Node.js API, authentication, uploads, media, Trash and backend tests |
| `apps/api/src/library-read-metadata.ts`, `library-streaming.ts` | Private metadata and streaming GET handlers behind the authenticated facade |
| `history/database/` | v2 SQL migrations and guarded historical application scripts |
| `scripts/` | Dependency and repository audits |
| `.github/workflows/` | CI, API tests, disposable PostgreSQL smoke, frontend builds |
| `docs/` | Canonical architecture and dedicated operational runbooks |

The original v1 repository, its live application, database, buckets and credentials are **read-only and outside the v2 deployment boundary**.

## Local development

Requirements: **Node.js 22+** and **pnpm 10.18.0** (pinned in root `package.json`). Run from the repository root:

```sh
pnpm install --frozen-lockfile
pnpm dev:web
```

In a second terminal:

```sh
pnpm --filter @1ce/api dev
```

Copy only the **variable names** from `apps/web/.env.example` and `apps/api/.env.example`; configure environment-specific secrets outside Git. `VITE_API_URL` must point to the intended **v2** API. Never reuse v1 database, session or R2 credentials. The approved shared Meta app registration is a documented provider-specific exception; never copy old user tokens.

## Validation

```sh
pnpm --filter @1ce/api test
node --experimental-strip-types --test apps/web/test/*.test.mjs
pnpm --filter @1ce/web typecheck
pnpm --filter @1ce/web build
node scripts/audit-dependencies.mjs
```

The GitHub Actions workflow tests API startup, ownership/pack contracts and migrations on **disposable PostgreSQL**, with the seven required checks above. A successful syntax-only R2 preflight is **not** a live R2 smoke test; external PostgreSQL/R2 tests must be isolated, explicitly authorized and never touch production media. Merges to `main` can trigger Vercel/Railway production deploys.

## Engineering rules

- Keep the v1 stack untouched; work on the v2 branch and environment only.
- Prefer existing components, CSS and TypeScript interfaces; avoid unnecessary files, duplication and unrelated refactors.
- Source in `apps/api/src/`, `apps/web/src/`, and `packages/shared/` is TypeScript-only, with `strict:true`, `allowJs:false`, and a recursive CI guard. Generated `dist/*.js`, tests and operator scripts are expected.
- Treat **implemented**, **merged**, **migrated**, **deployed** and **manually verified** as five different statuses.
- Do not reapply historical migrations or delete real user media because an older runbook says to.
- Review the relevant part of [the architecture and release guide](docs/architecture.md) before a change. Work in scoped batches, verify CI and get separate approval before production deploys or irreversible actions.
