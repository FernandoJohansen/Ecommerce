# Phase 11: Payments Go-Live - Research

**Researched:** 2026-11-10
**Domain:** Mercado Pago (PIX, card via Bricks, boleto) production enablement on FastAPI (Render) + TanStack Start (Cloudflare Workers)
**Confidence:** HIGH on code audit (read directly), MEDIUM on MP-panel behavior (not re-verified online this session)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Payments go to Carolina's Mercado Pago account (exception to Phase 10 D-06).
- **D-02:** Fernando sets it up signed in with Carolina's login (with her help for 2FA). Creates the CheckoutBricks application, copies production Access Token and Public Key, configures the webhook (event "Pagamentos") to get the secret.
- **D-03:** Straight to production credentials, no MP test-credential round. Validation with real low-value purchases.
- **D-04:** `MERCADO_PAGO_WEBHOOK_URL` = current Render URL (`https://<render-service>.onrender.com/api/pagamento/webhook/mercadopago`). Phase 14 moves it to the `api.` subdomain; secret stays.
- **D-05:** Signature check stays fail-closed: `MERCADO_PAGO_WEBHOOK_SECRET` set and `WEBHOOK_REQUIRE_SIGNATURE=true` on Render.
- **D-06:** `VITE_MERCADO_PAGO_PUBLIC_KEY` goes into the GitHub variable, then the frontend deploy runs again (baked into build). `MERCADO_PAGO_ACCESS_TOKEN` + webhook vars on Render only.
- **D-07:** Order expiry stays 1h (`PEDIDO_EXPIRA_HORAS=1`). Only applies to `novo` orders with no payable payment; valid PIX (24h), boleto before due date (3 days), card in review are skipped.
- **D-08:** Update docs: ROADMAP.md Phase 11 criterion 4 (24h -> 1h, orders with no payment started) and `docs/DEPLOY.md` "Fase 3" note. Set `PEDIDO_EXPIRA_HORAS=1` explicitly on Render.
- **D-09:** Installments up to 12x (`MERCADO_PAGO_MAX_PARCELAS=12`).
- **D-10:** Installment interest paid by the customer (MP default).
- **D-11:** All three methods at launch: PIX, card, boleto.
- Carried forward: WhatsApp never used for orders/payment (P10 D-10); production directly, no staging (P10 D-09); secrets only in Render/GitHub (P10 D-15).

### Claude's Discretion
- How real test purchases reach the frontend (site stays offline, `workers_dev: false`; must NOT become public to customers; memory rule: keep `workers_dev:false` committed, curl site after every frontend deploy).
- Test purchase details (which purchases, boleto paid vs only generated, refunds, marking/cleanup of test orders).
- How to verify criterion 3 in production (unsigned webhook rejected, valid processed once).

### Deferred Ideas (OUT OF SCOPE)
- Webhook URL to `api.carolinaviapiana.com.br` (Phase 14).
- Removing WhatsApp checkout fallback (Phase 12).
- Cleaning up production test orders (can join Phase 16).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PAY-01 | MP production credentials set (`MERCADO_PAGO_ACCESS_TOKEN`, `VITE_MERCADO_PAGO_PUBLIC_KEY`) | `MERCADO_PAGO_ENABLED = bool(token)` flips checkout with no code change; public key read at build time in `cartao-view.tsx` and `deploy-frontend.yml` already passes `vars.VITE_MERCADO_PAGO_PUBLIC_KEY` |
| PAY-02 | Webhook with secret and signature check on | `_validar_assinatura_mp` + fail-closed 503 branch already implemented; `webhook_events` table exists in prod (10-04-SUMMARY) |
| PAY-03 | Real low-value PIX, card, boleto succeed; order turns `pago` in admin | Webhook + fallback poll + `expirar_pedidos_nao_pagos` all mark `pago`; needs real E2E purchases (human) |
</phase_requirements>

## Summary

The payment stack is fully built; this phase is ~90% configuration and human-run verification. Code audit found NO blocking code gap. The checkout flips to MP automatically when `MERCADO_PAGO_ACCESS_TOKEN` is set. Webhook is fail-closed (401 on missing/invalid/stale signature, 503 when secret missing and `WEBHOOK_REQUIRE_SIGNATURE=true`), idempotent through `webhook_events` (upsert ignore_duplicates keyed on `x-request-id`, fallback `data.id`), and re-fetches the payment from MP before trusting anything. Expiry (1h) already skips orders with a payable PIX/boleto/card and promotes approved-but-unmarked orders to `pago`.

Real work: (1) docs corrections (D-08), (2) Render/GitHub/MP-panel configuration (human-only), (3) a way to run test purchases against the prod API without exposing the site, (4) a repeatable criterion-3 verification script, (5) real E2E purchases and refunds. Small optional hardening items are listed under "Code gaps".

**Primary recommendation:** Do test purchases from a locally served PRODUCTION build (`bun build` then `wrangler dev` or `vite preview`-equivalent) pointed at the prod API with its origin temporarily in Render `ALLOWED_ORIGINS`; keep `workers_dev:false`; no deploy of the Worker needed except the public-key rebuild, which must be followed by a curl check.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Card tokenization (Bricks) | Browser (MP SDK iframe) | — | Card data never touches our servers; needs public key at build time |
| Create PIX/boleto/card payment | API / Backend | MP API | Access token is server-only |
| Webhook auth + idempotency | API / Backend | Database (`webhook_events`) | HMAC verify, dedupe, re-fetch from MP |
| Order -> `pago` | API / Backend | Database | `_aplicar_status_mp`, poll, expiry sweep |
| CSP allowing MP domains | Frontend Server (Worker `server.ts`) | — | Already allows `*.mercadopago.com`, `*.mlstatic.com`, `*.mercadolibre.com` in script/connect/frame/img |
| Credentials | Render env / GitHub variable | MP panel | Public key baked into build; token + secret Render-only |

## Standard Stack

No new packages. Existing: `@mercadopago/sdk-react` (frontend, already imported in `cartao-view.tsx`), backend `mercadopago_client.py` (httpx to `https://api.mercadopago.com`), pytest + ruff in CI. [VERIFIED: codebase grep]

## Package Legitimacy Audit

No external packages are installed in this phase. Nothing to audit.

## Audit: code vs CONTEXT decisions

| Area | Finding | Verdict |
|------|---------|---------|
| MP switch | `config.py:32` `MERCADO_PAGO_ENABLED = bool(MERCADO_PAGO_ACCESS_TOKEN)`; `/pagamento/metodos` returns pix/cartao/boleto = enabled, `max_parcelas` | OK, config only |
| Signature fail-closed | `payments.py`: secret set -> `_validar_assinatura_mp` (401 absent/invalid/stale, `hmac.compare_digest`, ts tolerance 300s default); no secret + `WEBHOOK_REQUIRE_SIGNATURE` (default true) -> 503 | OK (D-05) |
| Idempotency | `webhook_evento_novo(event_id,"mercadopago")` upsert ignore_duplicates; table `webhook_events` PRESENT in prod, RLS on | OK |
| Notification URL | `notification_url = MERCADO_PAGO_WEBHOOK_URL` set on PIX/card/boleto payloads (payment_service lines ~173/368/471) | OK; must be set or MP uses panel URL only |
| Expiry | `PEDIDO_EXPIRA_HORAS` default 1; `bloqueio_para_expiracao` returns aprovado/pendente/None; PIX vigente 86400s, boleto 3 days | Matches D-07; docs say 24h (fix D-08) |
| Installments | `MERCADO_PAGO_MAX_PARCELAS` default 12 | OK (D-09) |
| Public key | `cartao-view.tsx` reads `import.meta.env.VITE_MERCADO_PAGO_PUBLIC_KEY`; `deploy-frontend.yml` passes `vars.VITE_MERCADO_PAGO_PUBLIC_KEY` (no fail-if-missing guard, unlike `VITE_API_URL`) | OK; optional guard |
| CSP | `server.ts` CSP covers SDK script, iframes, XHR, images for MP/ML domains; connect-src adds `VITE_API_URL` origin | OK, likely no change; verify in browser console during first card test |
| Startup warning | `main.py` lifespan logs warning if MP enabled but secret missing | Useful as Render-log check |

### Code gaps / optional consistency fixes (small)
1. **Docs only (required, D-08):** `.planning/ROADMAP.md` line ~105 ("expire after 24h") -> "expire after 1h (orders with no payment started)"; `docs/DEPLOY.md` Fase 3 "Atenção" paragraph (24h -> 1h, mention PIX 24h / boleto 3d exceptions; add explicit `PEDIDO_EXPIRA_HORAS=1`). Also DEPLOY.md "Site privado" text says gate is removed at end of Phase 11 while site stays offline until Phase 14; reconcile.
2. **Idempotency edge (optional, LOW risk):** event is registered BEFORE the MP re-fetch. If the MP lookup raises `HTTPException`, the handler returns `processados:0` with the event already recorded; an MP retry reusing the same `x-request-id` would be dropped as duplicate. Mitigated by `sincronizar_pagamentos_pendentes` (fallback poll, pending > 10 min) and the expiry sweep. Acceptable; document, do not change unless planner wants a small fix (register after successful processing). [VERIFIED: payment_service.py:548-570]
3. **Signature manifest lowercase rule (optional):** MP docs state an alphanumeric `data.id` must be lowercased in the manifest; payment IDs are numeric so no effect. [ASSUMED, from MP docs memory]
4. **Optional CI guard:** add "Fail if VITE_MERCADO_PAGO_PUBLIC_KEY is missing" step to `deploy-frontend.yml`, matching the `VITE_API_URL` guard, so a rebuild without the key does not silently show "método indisponível" on the card tab. Cheap, recommended once MP is on.
5. No code changes needed for `workers_dev`; do not touch committed `wrangler.jsonc`.

## Test-purchase access approach (recommendation)

Options considered:
- **A. Local production build against the prod API (RECOMMENDED).** Build with `VITE_API_URL=<render url>` and `VITE_MERCADO_PAGO_PUBLIC_KEY=<prod key>` in a local env file (gitignored), serve with `wrangler dev` (runs `src/server.ts` with `import.meta.env.PROD` CSP) on `http://localhost:8787`, and add that origin to Render `ALLOWED_ORIGINS` (and `FRONTEND_URL` only if back_urls need it) temporarily; remove after tests. Site never public, `workers_dev` untouched, no extra deploy, and it exercises the real CSP. Risk: MP Card Brick/device-id on `http://localhost` with production public key should work (localhost is a secure context) but is not verified; Supabase Auth redirect URLs would need localhost if testing logged-in flows, so use GUEST checkout (payment-token flow) for tests.
- **B. Fallback: Access-gated workers.dev.** Re-enable workers.dev via dashboard (not committed config) with Cloudflare Access (email = Fernando, One-time PIN, preview URLs disabled) per DEPLOY.md "Site privado"; the committed deploy re-enables workers.dev (memory note), so after every deploy: curl the site unauthenticated and expect the Access redirect/403; if it returns 200 with app HTML, disable immediately. Use only if A fails with MP SDK.
- Public-key rebuild (D-06) still requires running "Deploy Frontend" from `main`; it deploys to a Worker with workers.dev route possibly re-enabled -> run `curl -sI https://viapianastore.<sub>.workers.dev` right after and confirm not public (memory rule). Under A, the deployed bundle is not used for tests, so the rebuild can be deferred to the end and still must be curl-checked.

Cleanup tasks (must exist in plan): remove localhost origin from `ALLOWED_ORIGINS`, confirm `workers_dev:false`, confirm no Access/preview exposure.

## Human-only steps (checkpoint tasks, autonomous: false)

1. MP panel with Carolina's login (2FA): create CheckoutBricks application; ensure production credentials are activated (MP may require completing account/business data) [ASSUMED]; copy Access Token + Public Key.
2. MP panel Webhooks: URL = Render URL, event "Pagamentos" (payment), save, copy secret.
3. Render env: `MERCADO_PAGO_ACCESS_TOKEN`, `MERCADO_PAGO_WEBHOOK_URL`, `MERCADO_PAGO_WEBHOOK_SECRET`, `WEBHOOK_REQUIRE_SIGNATURE=true`, `PEDIDO_EXPIRA_HORAS=1`, `MERCADO_PAGO_MAX_PARCELAS=12`, temporary `ALLOWED_ORIGINS` addition. Then verify Render log has no webhook-secret warning and `/api/pagamento/metodos` returns all true.
4. GitHub variable `VITE_MERCADO_PAGO_PUBLIC_KEY` + manual "Deploy Frontend" run + curl check.
5. Real purchases (PIX R$ 8, card, boleto) and refunds in MP panel.
Agent-doable: docs edits, optional CI guard, verification script, unit tests, curl checks that need no secret, reading Render/admin state only if given access.

Note: use a buyer e-mail/card different from Carolina's seller account; MP can reject or flag self-payments between payer and seller. [ASSUMED] Also expect first real card payments to possibly hit MP anti-fraud rejection; retry with a different card/documented CPF.

## Test purchase plan
- **PIX (Varetas R$ 8,00):** guest checkout, QR appears, pay from bank app; webhook flips order to `pago` (check Render log `payment.succeeded`, admin shows `pago`); refund in MP panel.
- **Card:** same product, real card (use 1x and optionally one multi-installment to confirm clamp/interest), order `pago` via webhook; refund in MP panel.
- **Boleto:** generate (R$ 8,00; due in 3 days); verify order stays `novo` and is NOT expired by the 1h sweep (valid proof of D-07); recommended to pay it for real (R$ 8) so reconciliation to `pago` is demonstrated; bank compensation can take 1-2 business days so this verification is asynchronous and the plan should allow a deferred final check. Alternative if the owner will not pay: cancel and record "generated only" as partial for criterion 2 - requires explicit user acceptance.
- Mark test orders (e.g. note/e-mail `teste+...`) so Phase 16 cleanup finds them; refunds do not delete orders.

## Criterion 3 verification (production)

1. Unsigned: `curl -i -X POST "$API/api/pagamento/webhook/mercadopago?type=payment&data.id=123" -H 'content-type: application/json' -d '{}'` -> expect 401 "Assinatura do webhook ausente".
2. Bad signature: add `-H 'x-signature: ts=1,v1=deadbeef' -H 'x-request-id: x'` -> 401 (invalid or expired).
3. Valid + once: MP panel "Simular" sends a signed test; Render log shows `webhook.received`. For replay, run a local shell script (secret from env var, never committed or logged) that computes HMAC over `id:<id>;request-id:<rid>;ts:<ts_ms>;` and POSTs twice within the 300s tolerance with the same `x-request-id`; first returns `{"processados":0|1}`, second logs `webhook.duplicate` and returns `{"processados":0}`; confirm one row in `webhook_events` for that event_id. Note rate limit is 60/min.
4. Real purchases double as proof: one `payment.succeeded` log and one `pago` transition per payment.
5. Fail-closed proof (optional, brief): temporarily unset secret is NOT recommended in prod; rely on unit tests `tests/test_webhook_hmac.py` and a new test for the 503 branch.

## Common Pitfalls

1. **Public key baked at build time:** setting the GitHub var without rerunning Deploy Frontend leaves the card tab "método indisponível". Verify with a build containing the key.
2. **Deploy re-enables workers.dev:** `wrangler deploy` can flip the route even with `workers_dev:false`; curl after every deploy (memory rule).
3. **CORS:** test origin missing from `ALLOWED_ORIGINS` (no trailing slash, exact origin incl. port) -> browser errors that look like payment failures; production rejects `*`.
4. **Render free cold start:** MP webhook must answer within 22s; UptimeRobot keeps it awake, but first call after sleep may retry; idempotency + poll cover it.
5. **Webhook timestamp tolerance (300s):** clock skew or delayed MP retries get 401; MP retries later with new ts, and the poll backs up.
6. **Secret handling:** webhook secret and access token must never appear in logs, chat, commits, or curl history; use env vars in scripts. Regenerate in panel if leaked.
7. **Secret rotation:** MP panel secret and Render value must match exactly; changing one without the other makes every webhook 401 (orders then rely on poll, delayed >10 min).
8. **Test credentials vs production key mix-up:** Access Token and Public Key must be from the same application and both production (prefix `APP_USR-`); mixing causes Brick errors. [ASSUMED]
9. **Self-purchase / anti-fraud rejection** (see above).
10. **Expiry vs unpaid cart:** orders with no payment started cancel after 1h; confirm a user who opens the PIX after 55 min still has a vigent charge (PIX created at that point gets a 24h charge, order stays alive via `bloqueio_para_expiracao`).

## Don't Hand-Roll
| Problem | Use Instead |
|---------|-------------|
| Card capture | MP Card Payment Brick (already) |
| Webhook auth | Existing HMAC code + MP re-fetch; don't add IP allowlisting |
| Dedupe | `webhook_events` table |

## Security Domain (ASVS L1, enforcement on)

| ASVS | Applies | Control |
|------|---------|---------|
| V2/V3 | Partly | Guest payment token (`X-Payment-Token`), Bearer for logged users (existing) |
| V4 Access control | Yes | `exigir_acesso_pedido` object-level auth on resumo/pix/mp endpoints |
| V5 Input validation | Yes | Pydantic schemas; webhook body re-verified against MP |
| V6 Cryptography | Yes | HMAC-SHA256, `compare_digest`; never hand-roll |
| V8/V9 Data/config | Yes | Secrets only in Render/GitHub; PCI scope minimized by Bricks (SAQ A-style) |

| Threat | STRIDE | Mitigation |
|--------|--------|------------|
| Forged webhook marking order paid | Spoofing/Tampering | HMAC verify + re-fetch status from MP; fail-closed 401/503 |
| Replay of valid webhook | Replay/DoS | ts freshness 300s + `webhook_events` dedupe + rate limit 60/min |
| Secret/token leakage | Info disclosure | Render-only; no logging; rotate on suspicion |
| Payment spam | DoS | `10/minute` limiter on pix/cartao/boleto creation |
| CORS widening left in prod | Tampering | Task to remove localhost from `ALLOWED_ORIGINS`; never `*` (startup guard exists) |
| Site exposed with test config | Info disclosure | `workers_dev:false`, curl after deploy |
| Card data exposure | Info disclosure | Brick iframe tokenization; CSP restricts frames/scripts |

Block level high: replay and forgery are mitigated in code; the planner must include the cleanup/exposure checks.

## Environment Availability

| Dependency | Needed by | Available | Fallback |
|------------|-----------|-----------|----------|
| Render dashboard, GitHub vars, MP panel (Carolina login) | Config | Human access | Checkpoints |
| `bun`, `wrangler` locally | Option A | Probe at execution (`bun --version`, `bunx wrangler --version`) | Option B |
| `curl`, `openssl` | Criterion 3 script | Typically present | — |
| Real card, bank app (PIX/boleto) | PAY-03 | Human | None |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | pytest (backend, `uv run pytest tests/ -q`, run in CI) + ruff |
| Config file | `backend/tests/conftest.py`, `backend/ruff.toml` |
| Quick run | `cd backend && uv run pytest tests/test_webhook_hmac.py tests/test_order_state_machine.py -q` |
| Full suite | `cd backend && uv run pytest tests/ -q && uv run ruff check app` |
| Frontend | `cd frontend && bun lint` (no unit test runner detected) |

### Phase Requirements -> Test Map
| Req | Behavior | Type | Command | Exists |
|-----|----------|------|---------|--------|
| PAY-02 | HMAC valid/invalid/missing/stale | unit | `uv run pytest tests/test_webhook_hmac.py -q` | yes |
| PAY-02 | No secret + REQUIRE -> 503; secret absent + REQUIRE false -> accepted | unit | new `tests/test_webhook_failclosed.py` | Wave 0 |
| PAY-02 | Duplicate event_id processed once (mock repo) | unit | new test on `processar_webhook_mercadopago` | Wave 0 |
| PAY-03/D-07 | `bloqueio_para_expiracao` / sweep skips vigent PIX/boleto, promotes approved | unit | new test with mocked repos | Wave 0 |
| PAY-01 | `/pagamento/metodos` all true in prod | smoke | `curl $API/api/pagamento/metodos` | n/a |
| PAY-03 | Real PIX/card/boleto -> `pago` | manual E2E | checkpoint with admin screenshot/logs | manual-only (real money) |
| PAY-02 | Unsigned prod webhook -> 401 | smoke | curl (above) | n/a |

### Sampling
- Per commit: quick run; per wave: full suite; phase gate: full suite green + criterion 3 curl evidence + purchase evidence.

### Wave 0 Gaps
- [ ] `backend/tests/test_webhook_failclosed.py` (503/401 branches via TestClient or direct call, monkeypatching config)
- [ ] idempotency + expiry-skip tests (check existing `test_order_state_machine.py` first to avoid duplicates)

## Assumptions Log
| # | Claim | Risk if wrong |
|---|-------|---------------|
| A1 | MP may require account/business data completion before production credentials activate | Extra human step |
| A2 | Self-purchase (payer = seller) may be rejected/flagged | Test failures; use different buyer |
| A3 | MP Card Brick works with prod key on `http://localhost` | Fall back to Option B |
| A4 | `data.id` lowercase rule irrelevant for numeric IDs | None |
| A5 | Production Access Token/Public Key prefixed `APP_USR-` | Cosmetic |
| A6 | Boleto compensation takes 1-2 business days | Async verification timing |

## Open Questions (RESOLVED)
1. Will Carolina/Fernando actually pay the R$ 8 boleto? (affects whether criterion 2 can fully close in this phase.) Recommend yes.
   RESOLVED: yes. The boleto is generated and paid in 11-05 Task 3; payment reconciliation is confirmed in 11-06 Task 3.
2. Is the Cloudflare Access app from Phase 10 D-16 still configured? Check before choosing Option B.
   RESOLVED: moot. Option A (local production build on localhost:8787) was chosen in 11-05; Cloudflare Access was never configured in Phase 10 (Zero Trust declined).
3. Should the idempotency-ordering edge (gap 2) be fixed? Recommendation: leave, document.
   RESOLVED: leave as is; the behavior is documented by a test in 11-01.

## Sources
### Primary (HIGH)
- Codebase: `backend/app/api/v1/payments.py`, `services/payment_service.py`, `services/expiracao_service.py`, `repositories/webhook_repository.py`, `core/config.py`, `main.py` lifespan, `frontend/src/server.ts`, `components/pagamento/cartao-view.tsx`, `.github/workflows/deploy-frontend.yml`, `frontend/wrangler.jsonc`, `docs/DEPLOY.md` Fase 3
- `docs/research/mercado-pago.md` (webhook signature, 22s response, retries)
- `.planning/phases/CV-10-production-deploy/10-04-SUMMARY.md` (webhook_events present in prod)
### Tertiary (LOW)
- MP panel behavior items tagged [ASSUMED]; no online re-verification this session.

## Metadata
**Research date:** 2026-11-10 | **Valid until:** ~30 days
