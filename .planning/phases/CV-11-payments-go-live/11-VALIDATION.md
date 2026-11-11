---
phase: 11
slug: payments-go-live
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-11-10
---

# Phase 11 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest (backend) + ruff; frontend `bun lint` only (no unit runner) |
| **Config file** | `backend/tests/conftest.py`, `backend/ruff.toml` |
| **Quick run command** | `cd backend && uv run pytest tests/test_webhook_hmac.py tests/test_order_state_machine.py -q` |
| **Full suite command** | `cd backend && uv run pytest tests/ -q && uv run ruff check app` |
| **Estimated runtime** | ~30 seconds |

---

## Sampling Rate

- **After every task commit:** Run quick run command
- **After every plan wave:** Run full suite command
- **Before `/gsd:verify-work`:** Full suite must be green, plus criterion-3 curl evidence and purchase evidence
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

*Filled in by the planner/executor once PLAN.md task IDs exist.*

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 11-W0 | — | 0 | PAY-02 | webhook spoofing | No secret + REQUIRE=true → 503; bad/missing sig → 401 | unit | `uv run pytest tests/test_webhook_failclosed.py -q` | ❌ W0 | ⬜ pending |
| 11-W0 | — | 0 | PAY-02 | replay | Duplicate event processed once | unit | `uv run pytest tests/ -q -k dedup` | ❌ W0 | ⬜ pending |
| 11-W0 | — | 0 | PAY-03 | — | Expiry sweep skips valid PIX/boleto, promotes approved | unit | `uv run pytest tests/ -q -k expir` | ❌ W0 | ⬜ pending |
| — | — | — | PAY-02 | webhook spoofing | HMAC valid/invalid/missing/stale | unit | `uv run pytest tests/test_webhook_hmac.py -q` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `backend/tests/test_webhook_failclosed.py` — 503/401 branches
- [ ] Webhook dedupe test (check `test_order_state_machine.py` first to avoid duplication)
- [ ] Expiry-skip test (`bloqueio_para_expiracao` / `expirar_pedidos_nao_pagos`)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Real PIX purchase → `pago` | PAY-01, PAY-03 | Real money, MP production | Buy Varetas R$ 8,00 with PIX, confirm QR, pay, check admin shows `pago` |
| Real card purchase → `pago` | PAY-01, PAY-03 | Real money | Buy with card via Bricks, confirm `pago`, refund in MP panel |
| Boleto created and reconciled | PAY-01, PAY-03 | Real money, 1-2 business day compensation | Generate boleto, pay, confirm `pago` after compensation |
| Unsigned prod webhook rejected | PAY-02 | Production endpoint | `curl -X POST $API/api/pagamento/webhook/mercadopago` → 401 |
| `/pagamento/metodos` all enabled | PAY-01 | Production config | `curl $API/api/pagamento/metodos` |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
