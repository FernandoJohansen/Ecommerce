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
| 11-01-T1 | 01 | 1 | PAY-02 | T-11-01, T-11-02 | No secret + REQUIRE=true -> 503; missing/bad/stale sig -> 401; duplicate event processed once | unit | `cd backend && uv run pytest tests/test_webhook_failclosed.py tests/test_webhook_dedupe.py tests/test_webhook_hmac.py -q` | ❌ W0 | ⬜ pending |
| 11-01-T2 | 01 | 1 | PAY-03 | T-11-03 | Sweep skips vigent PIX/boleto/card, promotes approved, expires unpaid + returns stock | unit | `cd backend && uv run pytest tests/ -q -k expir` | ❌ W0 | ⬜ pending |
| 11-02-T1 | 02 | 1 | PAY-01, PAY-02 | T-11-07, T-11-08, T-11-10 | Runbook: 1h expiry, exact env values, temporary origin + removal, no secrets in docs | grep | `grep -n "expire after 1h" .planning/ROADMAP.md && grep -c "PEDIDO_EXPIRA_HORAS=1" docs/DEPLOY.md` | ✅ | ⬜ pending |
| 11-02-T2 | 02 | 1 | PAY-01, PAY-02 | T-11-05, T-11-09 | CI guard for public key; verify script never exposes secret | script | `bash -n scripts/verify_webhook.sh && (scripts/verify_webhook.sh --help; test $? -eq 2)` | ❌ W0 | ⬜ pending |
| 11-03-T1 | 03 | 2 | PAY-01, PAY-02 | T-11-11, T-11-15 | MP app + webhook created, secrets never in chat | manual | — (checkpoint) | n/a | ⬜ pending |
| 11-03-T2 | 03 | 2 | PAY-01, PAY-02 | T-11-11, T-11-14 | Render env set; only exact localhost:8787 origin added | smoke | `curl -s https://ecommerce-vdmm.onrender.com/api/pagamento/metodos` | n/a | ⬜ pending |
| 11-03-T3 | 03 | 2 | PAY-01, PAY-02 | T-11-12, T-11-14 | metodos all true + 12x; unsigned/bad webhook -> 401; foreign origin blocked | smoke | `scripts/verify_webhook.sh https://ecommerce-vdmm.onrender.com` | after 11-02 | ⬜ pending |
| 11-04-T1 | 04 | 3 | PAY-02 | T-11-16, T-11-17 | Signed webhook accepted; replay logged as duplicate | manual | `MP_WEBHOOK_SECRET=... scripts/verify_webhook.sh <API> --replay` (Fernando's terminal) | after 11-02 | ⬜ pending |
| 11-04-T2 | 04 | 3 | PAY-01 | T-11-19, T-11-20 | Public key variable set before push; push approved | cli | `gh variable list \| grep VITE_MERCADO_PAGO_PUBLIC_KEY` | n/a | ⬜ pending |
| 11-04-T3 | 04 | 3 | PAY-01 | T-11-18 | Deploy green; workers.dev returns 200 with the app | smoke | `curl -s -o /dev/null -w '%{http_code}' https://viapianastore.paradoxxnoob.workers.dev/` | n/a | ⬜ pending |
| 11-05-T1 | 05 | 4 | PAY-01 | T-11-21, T-11-26 | Local prod build on :8787, wrangler.jsonc untouched | smoke | `curl -sI http://localhost:8787/ \| grep -i content-security-policy` | n/a | ⬜ pending |
| 11-05-T2 | 05 | 4 | PAY-03 | T-11-22..25 | Real PIX + card -> pago once, refunded | manual E2E | — (real money) | n/a | ⬜ pending |
| 11-05-T3 | 05 | 4 | PAY-03 | T-11-24 | Boleto survives 1h sweep; unpaid order expires + stock back | manual E2E | — (real money, 80 min wait) | n/a | ⬜ pending |
| 11-06-T1 | 06 | 5 | PAY-02 | T-11-27 | Temporary origin removed | smoke | preflight from http://localhost:8787 has no allow-origin | n/a | ⬜ pending |
| 11-06-T2 | 06 | 5 | PAY-02, PAY-03 | T-11-27..30 | CORS closed, site public, no secrets in git, webhook fail-closed | smoke | `scripts/verify_webhook.sh https://ecommerce-vdmm.onrender.com && scripts/smoke.sh https://ecommerce-vdmm.onrender.com` | after 11-02 | ⬜ pending |
| 11-06-T3 | 06 | 5 | PAY-03 | T-11-23 | Boleto reconciled to pago (async, 1-2 business days) | manual | — | n/a | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `backend/tests/test_webhook_failclosed.py` — 503/401 branches (11-01-T1)
- [ ] `backend/tests/test_webhook_dedupe.py` — webhook dedupe (11-01-T1)
- [ ] `backend/tests/test_expiracao_skip.py` — `bloqueio_para_expiracao` / `expirar_pedidos_nao_pagos` (11-01-T2)
- [ ] `scripts/verify_webhook.sh` — production webhook check (11-02-T2)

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
