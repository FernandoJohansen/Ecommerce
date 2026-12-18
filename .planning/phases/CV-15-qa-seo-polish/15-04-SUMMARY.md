---
phase: 15-qa-seo-polish
plan: 04
subsystem: frontend-root-home
tags: [seo, analytics, a11y, lcp, hero]
requires: [15-01, 15-02, 15-03]
provides:
  - root head with opt-in Cloudflare beacon, skip link, 404 main landmark
  - home meta via paginaMeta (single og:title/description, canonical, og:url)
  - responsive hero (480/828/1066 avif+webp) with image preload
affects: [15-08]
key-files:
  modified:
    - frontend/src/routes/__root.tsx
    - frontend/src/routes/index.tsx
requirements: [QA-02, QA-03, QA-04, QA-05]
metrics:
  completed: 2026-12-17
---

# Phase 15 Plan 04: Root and home wiring Summary

Root now provides the opt-in analytics beacon, a "Pular para o conteúdo" skip link and a 404 landmark; the home uses paginaMeta and a responsive hero.

## Commits
- 3ce11b4: feat(15-04) root head/skip link/404 landmark, home meta and responsive hero (both tasks in one commit; same two files were edited together)

## Verification (production build served by wrangler dev, port 4390)
- No token: no `cloudflareinsights` in HTML or CSP. With a 32-char token: beacon script with `data-cf-beacon` present and CSP contains both `https://static.cloudflareinsights.com` and `https://cloudflareinsights.com`. Rebuilt without token afterwards.
- Home HTML: 1 og:title, 1 og:description, canonical and og:url = `http://127.0.0.1:4390/`; skip link first in body; `id="conteudo"` present; srcset has 480/828/1066 avif and webp.
- Preload with `imageSrcSet`/`imageSizes` renders in SSR HTML (kept).
- Unknown URL returns HTTP 404 (no noindex workaround needed).
- `bun test` 43 pass, lint 0 errors.

## Lighthouse home (mobile, median of 3, local)
| | a11y | perf | LCP |
|---|---|---|---|
| Baseline (15-03) | 100 | 89 | 3411 ms |
| After hero srcset/preload | 100 | 92 | 3109 ms |
| After removing h1 animationDelay | 100 | 92 | 3091 ms |

LCP element remains the hero `h1.animate-fade-up` (the image is not the LCP). Gap to 2500 ms: ~590 ms, still open for plan 15-08. Remaining lever: the 0.9 s `animate-fade-up` opacity animation on the h1 itself (e.g. skip the animation for the h1 or shorten it), plus possibly render-blocking Google Fonts CSS.

## Deviations from Plan
- **[Rule 3]** Plan commands use `bun run preview` on port 4173; per 15-03 this does not work, so wrangler dev on port 4390 was used (4316/4317 were already taken by parallel plans, wrangler silently shifted ports, so a unique port was used to avoid hitting another plan's server).
- Both tasks committed together in one commit.
- `<Header />` moved out of `<main>` via a fragment, as planned.

## Known Stubs
None.

## Self-Check: PASSED
