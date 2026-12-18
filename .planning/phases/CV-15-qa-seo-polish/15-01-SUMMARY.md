---
phase: 15-qa-seo-polish
plan: 01
subsystem: frontend-seo-analytics
tags: [seo, csp, analytics, cloudflare]
requires: []
provides: [paginaMeta, resumirTexto, montarCsp, cfBeaconScripts]
affects: [15-04, 15-05, 15-06, 15-07]
tech-stack:
  added: []
  patterns: [pure helpers tested with bun:test]
key-files:
  created:
    - frontend/src/lib/csp.ts
    - frontend/src/lib/csp.test.ts
    - frontend/src/lib/analytics.ts
    - frontend/src/lib/analytics.test.ts
  modified:
    - frontend/src/lib/seo.ts
    - frontend/src/lib/seo.test.ts
    - frontend/src/server.ts
    - .github/workflows/deploy-frontend.yml
    - docs/DEPLOY.md
decisions:
  - ROTAS_BLOQUEADAS exported so tests assert the sitemap never lists private routes
  - CSP opens Cloudflare hosts only when the same token validation as the beacon passes
metrics:
  completed: 2026-12-17
---

# Phase 15 Plan 01: SEO meta, CSP builder and analytics beacon Summary

Pure, tested helpers `paginaMeta`/`resumirTexto`, `montarCsp` and `cfBeaconScripts`, with the worker using `montarCsp` and the deploy workflow forwarding `VITE_CF_ANALYTICS_TOKEN` (notice only when missing).

## Tasks
1. paginaMeta/resumirTexto in seo.ts (TDD) - commit 8 tests added (16 total in seo.test.ts pass).
2. montarCsp, cfBeaconScripts, server.ts wired - CSP identical without token (asserted in test).
3. Workflow env + `::notice::` step + DEPLOY.md section (Portuguese).

Verification: `bun test src/lib` 37 pass; `bun run lint` 0 errors (6 pre-existing warnings); workflow YAML parses.

## Deviations from Plan
- Worktree was behind the plan base; reset to e6a745b per the startup check.
- `SITE_URL` reads `import.meta.env` defensively (cast) so bun test yields "".

## Known Stubs
None.

## Self-Check: PASSED
