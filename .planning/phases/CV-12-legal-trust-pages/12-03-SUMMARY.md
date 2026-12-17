---
phase: 12-legal-trust-pages
plan: 03
subsystem: backend-api
tags: [lgpd, consent, supabase]
requirements: [LEGAL-05]
key-files:
  created:
    - backend/app/repositories/consent_repository.py
    - backend/tests/test_consentimento_registro.py
  modified:
    - backend/app/services/order_service.py
    - backend/app/services/cart_service.py
    - backend/app/api/v1/auth.py
decisions:
  - "Server timestamp via datetime.now(timezone.utc) on orders; consentimentos.aceito_em uses DB default"
  - "Signup consent insert is non-fatal (logged warning) and skipped when identities is empty"
metrics:
  completed: 2026-12-17
---

# Phase 12 Plan 03: Persist policy consent Summary

Orders (POST /pedidos and cart checkout) now store politicas_versao plus a server-generated politicas_aceitas_em; new signups write a consentimentos row, skipped for already-registered emails so responses stay identical.

## Commits
- 238d974: order consent persistence (criar_pedido, create_pedido, checkout_cart)
- 9bbd948: consent_repository, signup write, tests

## Verification
Full backend suite 149 passed, 14 skipped; ruff clean (main checkout venv).

## Deviations from Plan
- Worktree base was behind; fast-forwarded to the expected commit.
- Signup route is /api/auth/signup (plan tests assumed no /v1); tests use the real path.
- Tests were written alongside the implementation in one pass rather than separate RED commits.

## Deploy note
Do not push to origin until 12-09 applies migration 20261217000000 in production.

## Self-Check: PASSED
