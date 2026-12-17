---
phase: 12-legal-trust-pages
plan: 06
subsystem: frontend
tags: [lgpd, consent, checkout, signup]
requirements: [LEGAL-05, LEGAL-06]
key-files:
  modified:
    - frontend/src/routes/cadastro.tsx
    - frontend/src/routes/checkout.tsx
decisions:
  - Checkout acceptance error is stored in the existing erros state (erros.aceite), validated in validar()
metrics:
  completed: 2026-12-17
---

# Phase 12 Plan 06: Consent checkboxes in signup and checkout Summary

Signup and checkout (guest and logged-in) now require a consent checkbox linking to the policies in a new tab, and send `aceite_politicas` and `politicas_versao` (POLITICAS_VERSAO) to the API. The "combinaremos a entrega pelo WhatsApp" text is now a WhatsAppLink.

## Commits
- 7baca85: signup checkbox, payload, disabled button
- 8704022: checkout checkbox, dadosCliente payload (shared by POST /pedidos and /carrinho/finalizar), button gating, WhatsAppLink

## Verification
- lint: 0 errors (6 pre-existing warnings in components/ui); build passes; acceptance greps verified.
- Manual browser test not run.

## Deviations from Plan
- Worktree base was behind; fast-forwarded to the expected commit.
- Checkout acceptance error uses `erros.aceite` (displayed under the checkbox) rather than a separate error state.

## Self-Check: PASSED
