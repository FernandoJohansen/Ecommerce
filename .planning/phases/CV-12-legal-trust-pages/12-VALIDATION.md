---
phase: 12
slug: legal-trust-pages
status: approved
nyquist_compliant: true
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

| Task ID | Plan | Wave | Requirement | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------------|-----------|-------------------|-------------|--------|
| 12-01-01 | 01 | 1 | LEGAL-01, LEGAL-06 | wa.me fixed host, digits-only number, encoded text | unit | `cd frontend && bun test src/lib/loja.test.ts && bun run lint` | ❌ W0 (created in task) | ⬜ pending |
| 12-01-02 | 01 | 1 | LEGAL-01, LEGAL-06 | Placeholder guard (opt-in) blocks prod deploy | build + grep | `cd frontend && bun test && bun run lint && bun run build` + grep `LOJA_DADOS_OBRIGATORIOS` | ✅ | ⬜ pending |
| 12-02-01 | 02 | 1 | LEGAL-05 | Missing/false consent or unknown version → 422 on signup, `/pedidos`, `/carrinho/finalizar` | unit | `cd backend && uv run pytest tests/test_consentimento.py -q && uv run ruff check app` | ❌ W0 (created in task) | ⬜ pending |
| 12-02-02 | 02 | 1 | LEGAL-05 | `consentimentos` RLS on, no anon/authenticated privileges | migration + psql | `bunx supabase@2.120.0 db reset` + psql privilege checks | ✅ | ⬜ pending |
| 12-03-01 | 03 | 2 | LEGAL-05 | Server-side timestamp + version stored on both order paths | unit | `cd backend && uv run pytest tests/test_consentimento_registro.py -q` | ❌ W0 (created in task) | ⬜ pending |
| 12-03-02 | 03 | 2 | LEGAL-05 | Consent row only when identities non-empty (no enumeration) | unit | `cd backend && uv run pytest tests/test_consentimento_registro.py tests/test_consentimento.py -q` | ❌ W0 | ⬜ pending |
| 12-04-01 | 04 | 2 | LEGAL-02 | No hardcoded seller data in policy text | build + grep | `cd frontend && bun run lint && bun run build` + grep | ✅ | ⬜ pending |
| 12-04-02 | 04 | 2 | LEGAL-03, LEGAL-04 | N/A | build + grep | `bun run build` + grep `7 dias`, `30 dias`, `art. 49` | ✅ | ⬜ pending |
| 12-08-01 | 08 | 2 | LEGAL-06 | N/A | build + grep | `bun run lint && bun run build` + grep `ItemAtual` | ✅ | ⬜ pending |
| 12-08-02 | 08 | 2 | LEGAL-06 | Prefill has no PII, encoded | build + grep | `bun run build` + grep `renderAcoesExtras=` | ✅ | ⬜ pending |
| 12-05-01 | 05 | 3 | LEGAL-01..04, LEGAL-06 | External links `rel="noopener noreferrer"` | build + grep | `bun run lint && bun run build` + no hardcoded address in Footer | ✅ | ⬜ pending |
| 12-05-02 | 05 | 3 | LEGAL-01 | N/A | build + grep | only `__root.tsx` renders `<Footer` | ✅ | ⬜ pending |
| 12-06-01 | 06 | 3 | LEGAL-05 | Submit disabled until checked; API still enforces | build + grep | `bun run build` + grep `aceite_politicas: aceite` | ✅ | ⬜ pending |
| 12-06-02 | 06 | 3 | LEGAL-05, LEGAL-06 | Guest + logged-in payloads carry consent | build + grep | `bun run build` + grep `politicas_versao: POLITICAS_VERSAO` | ✅ | ⬜ pending |
| 12-09-01 | 09 | 3 | LEGAL-05 | Dry run before prod push | CLI | `bunx supabase@2.120.0 db push --dry-run` | ✅ | ⬜ pending |
| 12-09-02 | 09 | 3 | LEGAL-05 | Human confirms prod push | checkpoint | — | — | ⬜ pending |
| 12-09-03 | 09 | 3 | LEGAL-05 | Prod RLS on, no anon/authenticated privileges | CLI | `bunx supabase@2.120.0 migration list` | ✅ | ⬜ pending |
| 12-07-01 | 07 | 4 | LEGAL-06 | Order prefill without PII | build + grep | `bun run build` + grep `WhatsAppLink` in payment views | ✅ | ⬜ pending |
| 12-07-02 | 07 | 4 | LEGAL-06 | No stray `wa.me` literals outside `lib/loja` | build + grep | `bun run build` + `grep -rl 'wa\.me' src` only in `lib/loja*` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `backend/tests/test_consentimento.py` — LEGAL-05 (12-02 Task 1)
- [ ] `backend/tests/test_consentimento_registro.py` — LEGAL-05 (12-03)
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

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [ ] Feedback latency < 60s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-12-17
