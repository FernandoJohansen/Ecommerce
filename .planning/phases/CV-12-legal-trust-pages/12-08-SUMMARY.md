---
phase: 12-legal-trust-pages
plan: 08
subsystem: frontend
tags: [whatsapp, atendimento, legal]
requires: [12-01]
provides:
  - CompraProduto renderAcoesExtras prop and exported ItemAtual type
  - WhatsApp order action on AtendimentoForm
affects: []
key-files:
  modified:
    - frontend/src/components/CompraProduto.tsx
    - frontend/src/components/AtendimentoForm.tsx
decisions:
  - Disabled state uses aria-disabled, pointer-events-none and no href
metrics:
  completed: 2026-12-17
---

# Phase 12 Plan 08: WhatsApp order action on atendimento Summary

CompraProduto now exposes its current selection through an optional `renderAcoesExtras(item, podeComprar)` prop. AtendimentoForm uses it to render an "Enviar pedido pelo WhatsApp" link built with `whatsappLink`, so the atendimento copy ("enviado direto para o WhatsApp da loja") is true.

## Tasks

| Task | Commit |
|------|--------|
| 1 renderAcoesExtras + ItemAtual | see git log: "expose selection from CompraProduto" |
| 2 WhatsApp action in AtendimentoForm | see git log: "add WhatsApp order action to atendimento form" |

## Verification

Lint (0 errors, only pre-existing warnings) and build pass. produto.$slug.tsx and atendimento.tsx are unchanged. The manual browser check was not run.

## Deviations from Plan

None.

## Known Stubs

None. The WhatsApp number is the 12-01 placeholder in `loja.ts`, tracked as a launch blocker.

## Self-Check: PASSED
