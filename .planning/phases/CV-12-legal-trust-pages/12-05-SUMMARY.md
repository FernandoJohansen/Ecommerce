---
phase: 12-legal-trust-pages
plan: 05
subsystem: frontend
tags: [footer, legal, trust]
requires: [12-01, 12-04]
provides: [root-level footer on all non-admin routes]
key-files:
  modified: [frontend/src/components/Footer.tsx, frontend/src/routes/__root.tsx, frontend/src/routes/index.tsx, frontend/src/routes/atendimento.tsx, frontend/src/routes/pedidos.tsx, frontend/src/routes/carrinho.tsx, frontend/src/routes/produtos.tsx, frontend/src/routes/sobre.tsx]
requirements-completed: [LEGAL-01, LEGAL-02, LEGAL-03, LEGAL-04, LEGAL-06]
completed: 2026-12-17
---

# Phase 12 Plan 05: Footer Summary

Footer now shows LOJA-driven legal identity, policy links and a WhatsApp link, rendered once from `__root.tsx` on every route except /admin.

## Tasks
1. Footer extended (4 columns, Politicas column, contact with mailto/phone/WhatsAppLink/Instagram, razao social + CNPJ/CPF line) - 6acca46
2. Footer moved into RootComponent guarded by `useRouterState` pathname not starting with /admin; per-route imports removed from 6 routes - 1e9339d

## Verification
- Lint: 0 errors (6 pre-existing warnings); build passes.
- Only `__root.tsx` contains `<Footer`; no literal address/instagram in Footer.tsx.
- Dev-server curl check not run (build and static greps only).

## Deviations
None. Ran prettier on the six route files after removing the footer line.

## Self-Check: PASSED
