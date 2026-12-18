---
phase: 15-qa-seo-polish
plan: 07
subsystem: frontend-seo
tags: [seo, a11y, noindex]
requires: [15-01, 15-06]
provides: [noindex and distinct titles on 7 private routes, main landmarks]
key-files:
  modified:
    - frontend/src/routes/carrinho.tsx
    - frontend/src/routes/pedidos.tsx
    - frontend/src/routes/checkout.tsx
    - frontend/src/routes/pagamento.$pedidoId.tsx
    - frontend/src/routes/rastreio.$pedidoId.tsx
    - frontend/src/routes/perfil.tsx
    - frontend/src/routes/admin.tsx
metrics:
  completed: 2026-12-17
---

# Phase 15 Plan 07: Private route meta Summary

All seven private routes (carrinho, checkout, pagamento, pedidos, rastreio, perfil, admin) now use `paginaMeta({ noindex: true })`: distinct title, `robots noindex, nofollow`, no canonical. Head and wrapper changes only; no logic touched.

## Tasks

1. Cart, orders, checkout (commit "feat(15-07): noindex titles and main landmark for cart, orders and checkout"). carrinho/pedidos: Header moved outside a `<main id="conteudo" className="pt-24">` inside a fragment. checkout: outer div became `<main id="conteudo">` (single return).
2. Payment, tracking, profile, admin (commit "feat(15-07): noindex titles and main landmark for payment, tracking, profile and admin"). Outer div became main in pagamento, rastreio (page component only; the inner `Rastreio` subcomponent is unchanged) and perfil. admin.tsx head only; admin.lazy.tsx untouched.

## Verification

Built with VITE_SITE_URL and served via wrangler on 4320: each of the 7 routes returns exactly one `noindex, nofollow`, zero canonicals, and its own title. /sitemap.xml lists only the 7 public routes. `bun run lint` 0 errors (6 pre-existing warnings), `bun test` 43 pass, build ok.

## Deviations

- These pages render client-side after an auth check, so the `<main>` landmark is not present in SSR HTML; it appears after hydration. Head meta is SSR as required.
- No Lighthouse run (known wrangler issue from 15-06).

## Self-Check: PASSED
