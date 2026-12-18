---
phase: 15-qa-seo-polish
plan: 08
subsystem: qa
tags: [overflow, lighthouse, lcp, seo]
requirements: [QA-01, QA-02, QA-03, QA-04]
key-files:
  modified:
    - frontend/src/routes/carrinho.tsx
    - frontend/src/routes/checkout.tsx
    - frontend/src/routes/perfil.tsx
    - frontend/src/routes/index.tsx
    - .planning/phases/CV-15-qa-seo-polish/15-VALIDATION.md
metrics:
  completed: 2026-12-17
---

# Phase 15 Plan 08: QA gate and fixes Summary

All measured gates are met on the local production build (wrangler dev, mocked /api): zero overflow on 20 routes at 4 widths, Lighthouse a11y 100 everywhere, home median LCP 1789 ms.

## Gate results

| Gate | Result | Numbers |
|------|--------|---------|
| Overflow 360/412/768/1280, 20 routes | Met | 80/80 OK, no ERRO |
| Lighthouse a11y >= 90 (10 routes) | Met | 100 on all |
| Home LCP median < 2500 ms | Met | 1789 ms (3 runs); before fix 3082 ms; perf 98 |
| SSR SEO smoke, 20 routes | Met | one title, one og:title each; public routes canonical own path, no noindex; private + auth routes noindex, no canonical; 404 route returns 404 |
| robots.txt / sitemap.xml / og:image | Met | 200 with Sitemap line; sitemap lists 7 public routes only; og:image absolute |
| bun test / lint / build | Met | 43 pass; 0 lint errors (6 pre-existing warnings); build ok |

Lighthouse perf on other pages: /produtos 87, /sobre 87, /atendimento 88 (LCP 3.2-3.4 s on those, not gated; text LCP). SEO 66 on /login and /cadastro is expected (noindex by design).

Confirmed: login/cadastro label and landmark fixes and the /produto landmark pass Lighthouse (a11y 100).

## Fixes (commits)
- 9633407 fix: carrinho and checkout grids use `minmax(0,1fr)` (long names forced a 690 px column, +330 px overflow at 360; +1 px at 768 on checkout); perfil header wraps; `break-words` on item names.
- Hero h1 fade-up animation removed (opacity-0 start delayed LCP): 3082 -> 1789 ms.
- Google Fonts weights not trimmed (not needed once LCP met).

## Visual check at 360 px
Screenshots of /checkout and /carrinho reviewed: no clipping or overlap. Others covered by the overflow gate.

## Deviations
- The overflow script stalled when run for 4 widths in a single process; ran one process per width instead. Preview via wrangler dev on port 4330 (plan's `bun run preview` does not serve the Cloudflare build), with VITE_SITE_URL=http://127.0.0.1:4330.
- Manual rows (Cloudflare analytics dashboard, link preview) remain pending for 15-09 / human.
