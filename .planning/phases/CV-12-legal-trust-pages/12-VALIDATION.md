---
phase: 12
slug: legal-trust-pages
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-17
---

# Phase 12 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest 8.4.1 + TestClient (backend), ruff; frontend `bun run lint` + `bun run build`, plus `bun test` (built-in, no new dependency) for the WhatsApp helper |
| **Config file** | `backend/ruff.toml`, `backend/tests/conftest.py`, `.github/workflows/ci.yml` |
| **Quick run command** | `cd backend && uv run pytest tests/test_consentimento.py -q` |
| **Full suite command** | `cd backend && uv run pytest tests/ -q && uv run ruff check app` ; `cd frontend && bun test && bun run lint && bun run build` |
| **Estimated runtime** | ~60 seconds |

---

## Sampling Rate

- **After every task commit:** Run the quick run command (backend tasks) or `bun run lint` (frontend tasks)
- **After every plan wave:** Run the full suite command
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 60 seconds

---

## Per-Task Verification Map

To be filled by the planner/executor once task IDs exist. Requirement → check mapping from RESEARCH.md:

| Requirement | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|-------------|-----------------|-----------|-------------------|-------------|--------|
| LEGAL-05 | `POST /pedidos` and `POST /carrinho/finalizar` without consent or with unknown version → 422 | unit | `uv run pytest tests/test_consentimento.py -q` | ❌ W0 | ⬜ pending |
| LEGAL-05 | `POST /auth/signup` without consent → 422, Supabase never called | unit | same | ❌ W0 | ⬜ pending |
| LEGAL-05 | `criar_pedido` stores server-side `politicas_aceitas_em` + `politicas_versao` | unit | same | ❌ W0 | ⬜ pending |
| LEGAL-05 | Signup writes `consentimentos` only when identities non-empty (no account enumeration) | unit | same | ❌ W0 | ⬜ pending |
| LEGAL-01..04 | Routes exist, footer in root layout, policy links present | build + lint | `cd frontend && bun run lint && bun run build` | ✅ | ⬜ pending |
| LEGAL-01..06 | Placeholders only in `loja.ts` | grep | `grep -rln TODO_CAROLINA frontend/src` lists only `src/lib/loja.ts` | ✅ | ⬜ pending |
| LEGAL-06 | `whatsappLink` uses fixed host, digits-only number, encoded text | unit | `cd frontend && bun test src/lib/loja.test.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `backend/tests/test_consentimento.py` — LEGAL-05
- [ ] `frontend/src/lib/loja.test.ts` — LEGAL-06 (`bun test`; check the `@/` alias works or keep the helper dependency-free)
- [ ] `backend/tests/integration/test_orders.py` — add consent fields to payloads

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Footer with seller data visible on login, checkout, produto, rastreio; hidden on admin | LEGAL-01 | No e2e infra | `bun dev`, open each route |
| Signup/checkout submit disabled until checkbox checked; links open in new tab | LEGAL-05 | No e2e infra | Fill forms in `bun dev` |
| Every "WhatsApp" mention is a working `wa.me` link with correct prefill | LEGAL-06 | No e2e infra | Click each link on the 7 pages + footer |
| Atendimento action prefills product, size and scent | LEGAL-06 (D-13) | No e2e infra | Select options, click, inspect URL |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
