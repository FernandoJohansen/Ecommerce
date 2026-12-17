---
phase: 12-legal-trust-pages
plan: 07
subsystem: frontend
tags: [whatsapp, legal, order-pages]
requirements: [LEGAL-06]
key-files:
  modified:
    - frontend/src/components/pagamento/comum.tsx
    - frontend/src/components/pagamento/pix-view.tsx
    - frontend/src/components/pagamento/boleto-view.tsx
    - frontend/src/components/pagamento/cartao-view.tsx
    - frontend/src/routes/pagamento.$pedidoId.tsx
    - frontend/src/routes/rastreio.$pedidoId.tsx
    - frontend/src/routes/pedidos.tsx
completed: 2026-12-17
---

# Phase 12 Plan 07: WhatsApp links on order pages Summary

Every WhatsApp promise on payment, rastreio and pedidos pages is now a WhatsAppLink; order-specific ones pre-fill mensagemPedido(id).

## Commits
- Task 1: payment flow (PagamentoConfirmado gets optional pedidoId, passed from pix/boleto/cartao views and the route)
- Task 2: rastreio (MENSAGEM_TERMINAL became `{antes, depois}`; em_andamento line linked) and pedidos (generic link, no message, since the sentence is outside the per-order list)

## Verification
bun test (6 pass), lint 0 errors (6 pre-existing warnings), build passes. `wa.me` appears only in lib/loja.ts and loja.test.ts. Manual browser check not run.

## Deviations
Worktree base was behind; fast-forwarded. Otherwise none.

## Self-Check: PASSED
