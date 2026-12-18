---
phase: 15-qa-seo-polish
plan: 06
subsystem: frontend-seo
tags: [seo, a11y, meta, privacy]
requires: [15-01]
provides: [per-page meta for sobre/legal/auth pages, main landmarks on auth pages]
key-files:
  modified:
    - frontend/src/routes/sobre.tsx
    - frontend/src/routes/privacidade.tsx
    - frontend/src/routes/termos.tsx
    - frontend/src/routes/trocas-e-devolucoes.tsx
    - frontend/src/routes/login.tsx
    - frontend/src/routes/cadastro.tsx
    - frontend/src/routes/esqueci-senha.tsx
    - frontend/src/routes/redefinir-senha.tsx
metrics:
  completed: 2026-12-17
---

# Phase 15 Plan 06: Page meta and landmarks Summary

Eight routes now use `paginaMeta`: four public pages with canonical/og, four auth pages with noindex and no canonical; auth forms have associated labels and a main landmark; privacy policy discloses cookieless Cloudflare Web Analytics.

## Tasks

1. About and legal pages (commit: see git log "feat(15-06): per-page meta for about and legal pages"). `POLITICAS_VERSAO` was "2026-12-17", so the disclosure was added (section 4 bullet and section 5 sentence) with no version change; loja.ts and backend untouched.
2. Auth pages (commit: "feat(15-06): noindex titles, main landmark..."). Titles Entrar, Criar conta, Esqueci minha senha, Redefinir senha; wrapper replaced by `<main id="conteudo">` (cadastro, both the confirmation view and the form); Label htmlFor + Input id added (previously none, which was the `label` Lighthouse failure); error paragraphs got role="alert".

## Verification

Built with VITE_SITE_URL=http://localhost:4318 and served via wrangler: all 8 pages have exactly one title, one og:title, one `<main id="conteudo">`; public pages have canonical with own path; auth pages have `noindex, nofollow` and no canonical. `bun run lint` 0 errors (6 pre-existing warnings), `bun test` 43 pass, build ok.

## Deviations

- The Lighthouse script (`qa-lighthouse.ts`) failed on `/` under the wrangler dev server ("page served as application/json"), so no new a11y/SEO scores were collected for /login and /cadastro. Not investigated (out of scope); the label and landmark-one-main causes were fixed in code.
- sobre.tsx: `<main>` wrapped in a fragment with Header outside; the `pt-24` div merged into main.

## Self-Check: PASSED
