# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in Know-It-Fall, please **do not** open a public GitHub issue.

Instead, report it privately using [GitHub Security Advisories](https://github.com/bmz1/know-it-fall/security/advisories/new) on this repository.

Please include:

- A clear description of the vulnerability and its potential impact
- Steps to reproduce (or a proof of concept)
- Any suggested fix or mitigation, if you have one

You can expect an acknowledgment within a few days, and we will work with you on a coordinated fix before public disclosure.

## Scope & Design Notes

- **Secret management:** Production secrets (`BETTER_AUTH_SECRET`) are stored as Cloudflare Worker secrets and must never be committed to git. Local development uses `apps/worker/.dev.vars`, which is gitignored.
- **In-game client mechanics:** Power-up clearing overlays (Freeze, Gloop, Bomb) are enforced client-side by design since Know-It-Fall is built for friends playing together in the same room. Server-side validation still protects room membership, answer finality, scoring, set ownership, and image uploads.
