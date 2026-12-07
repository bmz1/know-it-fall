# Contributing to Know-It-Fall

Thanks for taking the time to contribute! Whether it's a bug fix, UX tweak, new game rule idea, or documentation improvement, pull requests are welcome.

## Getting Started

1. Fork the repository and clone your fork.
2. Make sure you have **Node.js 22+** and **pnpm 10** installed.
3. Install dependencies and prepare your local environment:

   ```bash
   pnpm install
   cp apps/worker/.dev.vars.example apps/worker/.dev.vars
   pnpm --filter @kif/worker exec wrangler d1 migrations apply know-it-fall --local
   ```

4. Start both the Cloudflare Worker (`:8787`) and the Vite dev server (`:5173`):

   ```bash
   pnpm dev
   ```

   Vite binds with `host: true`, so phones on the same Wi-Fi can join using your machine's LAN IP. (Note: browser camera access for selfies requires HTTPS or `localhost`, so LAN phones fall back to the drawing canvas.)

## Project Structure

- `packages/protocol` — Shared Effect Schema definitions for WebSocket messages, question sets, JSON import/export documents (`kif-set@1`), and playable-set validation rules.
- `apps/worker` — Hono API router, Better Auth (on D1), R2 avatar/image storage, and the `Room` Durable Object state machine (`lobby.ts`, `game.ts`, `scoring.ts`, `views.ts`).
- `apps/web` — React 19 + Vite + Tailwind CSS v4 + shadcn/ui frontend covering the landing page (`/`), TV host screen (`/host/:code`), phone controller (`/play/:code`), and set editor (`/edit`).
- `PLAN.md` — Detailed design doc covering game rules, phase timings, protocol design, and architecture decisions.

## Making Changes

- **Keep game rules pure:** Logic in `apps/worker/src/lobby.ts`, `game.ts`, `scoring.ts`, and `views.ts` is written as pure functions of `(state, now, random)` so it stays fast and deterministic to test.
- **Keep protocol changes synchronized:** Update `packages/protocol` first when changing messages or set schemas; both the Worker and Web app depend on it directly.
- **Add tests for rule changes:** Unit tests live alongside the code in `packages/protocol/src/*.test.ts` and `apps/worker/src/*.test.ts`.

## Before Opening a Pull Request

Run the full verification suite locally:

```bash
pnpm typecheck
pnpm test
pnpm build
```

Keep PRs focused and include a short summary of what changed and why. For visual UI changes, screenshots or screen recordings (TV and/or phone) are greatly appreciated.
