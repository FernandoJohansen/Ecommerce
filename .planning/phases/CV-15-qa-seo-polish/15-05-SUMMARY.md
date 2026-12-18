---
phase: 15-qa-seo-polish
plan: 05
subsystem: frontend-seo
tags: [seo, ssr, images, a11y]
requires: [15-01, 15-02]
provides: [product SSR meta, product 404, srcset on product photos]
key-files:
  modified:
    - frontend/src/routes/produto.$slug.tsx
    - frontend/src/routes/produtos.tsx
    - frontend/src/routes/atendimento.tsx
    - frontend/src/components/AtendimentoForm.tsx
requirements: [QA-02, QA-03, QA-04]
completed: 2026-12-17
---

# Phase 15 Plan 05: Product meta, 404 and srcset Summary

SSR loader on /produto/$slug seeds the `["produtos"]` query and emits product title, description, absolute og:image and canonical; unknown slugs return 404; all product photos use `srcSetDaFoto`.

## Tasks

1. Product page: loader (8 s timeout, try/catch fallback to generic meta), `notFound()` for unknown slugs, `paginaMeta` head, main photo `loading="eager"` + `fetchPriority="high"`, `<main id="conteudo">` (own logo bar outside), `text-xs` instead of `text-[10px]`. Commit: feat(15-05) product page.
2. produtos/atendimento: `paginaMeta` (og + canonical), `<Header/>` moved outside `<main id="conteudo">`, `srcSetDaFoto` in produtos and AtendimentoForm, `text-[10px]` replaced. Commit: feat(15-05) catalog.

## Verification

- lint 0 errors (6 pre-existing warnings), bun test 43 pass, build OK.
- Real Render backend unreachable from sandbox: fallback confirmed (200, title "Produto — Carolina Viapiana", default og-image, canonical).
- Happy path verified against a local mock backend: title "Difusor de Vidro — Carolina Viapiana", description HTML-escaped, absolute og:image of the bundled photo, `/produto/nao-existe` returns 404.
- /produtos has one og:title, canonical and `id="conteudo"`.

## Deviations

None. Servers started (wrangler, mock) were stopped. Lighthouse/axe runs were not part of this plan.

## Self-Check: PASSED
