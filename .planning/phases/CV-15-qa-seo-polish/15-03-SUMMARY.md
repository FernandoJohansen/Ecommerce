---
phase: 15-qa-seo-polish
plan: 03
subsystem: frontend-a11y-qa
tags: [a11y, focus, reduced-motion, mobile-menu, qa-scripts, lighthouse, cdp]
requires: []
provides:
  - global :focus-visible and prefers-reduced-motion rules
  - accessible mobile menu (aria-expanded, Escape, focus management, Tab trap)
  - PoliticaLayout with Header outside <main id="conteudo">
  - qa:overflow and qa:lighthouse manual gate scripts
affects: [15-04, 15-08]
key-files:
  created:
    - frontend/scripts/qa-overflow.ts
    - frontend/scripts/qa-lighthouse.ts
  modified:
    - frontend/src/styles.css
    - frontend/src/components/Header.tsx
    - frontend/src/components/PoliticaLayout.tsx
    - frontend/package.json
requirements: [QA-01, QA-03]
metrics:
  completed: 2026-12-17
---

# Phase 15 Plan 03: Global a11y and QA scripts Summary

Global focus ring (currentColor, no new token), reduced-motion rules, an accessible mobile menu, and two zero-dependency manual QA scripts (CDP overflow checker with API mocks; Lighthouse via bunx).

## Commits
- Task 1: feat(15-03) focus-visible, reduced motion, accessible mobile menu, legal main landmark
- Task 2: 9e7ce1f overflow checker
- Task 3: Lighthouse runner (see git log)

## Deviations from Plan

**1. [Rule 3 - Blocking] `bun run preview` cannot serve the build.** The TanStack preview plugin looks for `dist/server/server.js`, but the Cloudflare build emits `dist/server/index.js`. Serving instead with `node node_modules/wrangler/bin/wrangler.js dev --config dist/server/wrangler.json --port 4315 --ip 127.0.0.1` (must be run under node; under `bun --bun` workerd hangs). Documented in both script headers. Later plans must use this command, not `bun run preview`. Port 4315 used instead of 4173.

**2. [Rule 1] Lighthouse 13 has no `largest-contentful-paint-element` audit;** the LCP node is in `lcp-breakdown-insight`. The script reads that first and falls back to the old audit.

Both scripts use `--no-sandbox` for Chromium. No dependency added (bun.lock unchanged); lint has 0 errors.

## Baselines for 15-04 / 15-08

Lighthouse mobile, production build, local (before plans 15-04+):

| Route | a11y | perf | seo | LCP ms | LCP element / failed a11y audits |
|---|---|---|---|---|---|
| / (median of 3: LCP 3411, perf 89) | 100 | 89 | 100 | 3411 | h1.serif.animate-fade-up (hero heading; large element render delay ~1.2s from fade-up animation) |
| /produtos | 100 | 86 | 100 | 2964 | h1 |
| /produto/difusor-de-vidro | 96 | 97 | 100 | 1793 | logo span; landmark-one-main |
| /sobre | 100 | 93 | 100 | 2942 | h1 |
| /atendimento | 100 | 86 | 100 | 3231 | p |
| /privacidade, /termos, /trocas-e-devolucoes | 100 | 98 | 100 | ~1.8-2.0 s | p |
| /login | 88 | 97 | 66 | 1801 | label, landmark-one-main (seo 66, likely noindex/meta) |
| /cadastro | 93 | 98 | 66 | 1808 | label, landmark-one-main |

Home LCP is above the 2500 ms target; the LCP element is the hero h1 whose `animate-fade-up` delays render (250 ms delay + 0.9 s animation), so it is the main lever for 15-04.

## Overflow baseline (360 px, 20 routes, mocked API)
18/20 OK. Overflow found:
- /carrinho +330px (cart row with a very long product name in my fixture; real names are shorter but the row lacks min-w-0/wrap)
- /perfil +99px (button row "Loja / Pedidos / Carrinho / Sair" does not wrap)

768 and 1280 px not run here (script supports `--larguras`); plan 15-08 should run all three. Screenshots go to `--saida`.

## Known Stubs
None.

## Self-Check: PASSED
