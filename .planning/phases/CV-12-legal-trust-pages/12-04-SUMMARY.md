---
phase: 12-legal-trust-pages
plan: 04
subsystem: frontend
tags: [legal, lgpd, cdc, policy-pages]
requires: [12-01]
provides:
  - frontend/src/components/PoliticaLayout.tsx
  - routes /privacidade, /termos, /trocas-e-devolucoes
affects: [12-05]
key-files:
  created:
    - frontend/src/components/PoliticaLayout.tsx
    - frontend/src/routes/privacidade.tsx
    - frontend/src/routes/termos.tsx
    - frontend/src/routes/trocas-e-devolucoes.tsx
  modified:
    - frontend/src/routeTree.gen.ts
decisions:
  - Policy text is LOJA-driven; no seller literals in routes
  - Order expiry phrased without hour count
metrics:
  completed: 2026-12-17
---

# Phase 12 Plan 04: Policy pages Summary

Three SSR policy routes (privacidade, termos, trocas-e-devolucoes) on a shared PoliticaLayout showing "Última atualização" from loja.ts, with text derived from real system behavior (5-year anonymization, erasure, processors, CDC art. 49/26/18).

## Tasks

| Task | Commit |
|------|--------|
| 1 PoliticaLayout + /privacidade | feat(12-04) first commit |
| 2 /termos + /trocas-e-devolucoes (+ regenerated routeTree.gen.ts) | feat(12-04) second commit |

## Deviations from Plan

None. Worktree base needed a fast-forward to 0350af1 first. Prettier was applied to fix lint errors. No Footer is imported (12-05 owns it).

## Known Stubs

Pages render LOJA placeholders (TODO_CAROLINA) until Carolina supplies data; tracked as launch blocker in docs/DEPLOY.md. Legal text still requires lawyer review.

## Self-Check: PASSED
