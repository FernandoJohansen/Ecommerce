---
phase: 12-legal-trust-pages
plan: 01
subsystem: frontend
tags: [legal, whatsapp, ci, config]
requires: []
provides:
  - frontend/src/lib/loja.ts (LOJA, POLITICAS_VERSAO, POLITICAS_ATUALIZADA_EM, whatsappLink, mensagemPedido, possuiPlaceholders)
  - frontend/src/components/WhatsAppLink.tsx
affects: [12-04, 12-05, 12-06, 12-07]
tech-stack:
  added: []
  patterns: [dependency-free lib module testable with bun test]
key-files:
  created:
    - frontend/src/lib/loja.ts
    - frontend/src/lib/loja.test.ts
    - frontend/src/components/WhatsAppLink.tsx
  modified:
    - .github/workflows/ci.yml
    - .github/workflows/deploy-frontend.yml
    - docs/DEPLOY.md
decisions:
  - Placeholder guard in deploy is opt-in via repo variable LOJA_DADOS_OBRIGATORIOS
  - mensagemPedido uses first 8 chars uppercased (order pages show no existing short code)
metrics:
  completed: 2026-12-17
---

# Phase 12 Plan 01: Seller data module and WhatsApp helper Summary

Single seller-data module `loja.ts` with a fixed-host `whatsappLink` helper, a `WhatsAppLink` component, `bun test` in CI, an opt-in deploy guard against `TODO_CAROLINA`, and launch-blocker docs.

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| 1 loja.ts + tests | 4beb8d6 | 6 bun tests pass, lint clean |
| 2 WhatsAppLink, CI, guard, DEPLOY.md | cf0307d | build passes |

## Deviations from Plan

None in behavior. Footer address and instagram were copied into LOJA but Footer.tsx was not changed (out of this plan's file list; later plans consume LOJA). The order pages show no short code, so mensagemPedido uses `slice(0, 8).toUpperCase()`.

## Known Stubs

LOJA fields razaoSocial, documento, email, telefone and whatsapp are intentional `TODO_CAROLINA` placeholders (D-01, D-02), tracked as launch blockers in docs/DEPLOY.md.

## Self-Check: PASSED
