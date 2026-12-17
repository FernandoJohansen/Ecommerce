# Phase 11: Payments Go-Live - Context

**Gathered:** 2026-11-10
**Status:** Ready for planning

<domain>
## Phase Boundary

Turn on real online payments in production. Customers pay with PIX, card or boleto through Mercado Pago, and the order turns `pago` automatically through a signed webhook (with the existing fallback poll as backup). The payment code already exists from v1.0 (`backend/app/services/payment_service.py`, `mercadopago_client.py`, `app/api/v1/payments.py`, `frontend/src/components/pagamento/*`). This phase is mostly credentials, configuration, small consistency fixes and real end-to-end test purchases (PAY-01, PAY-02, PAY-03).

Not in this phase: custom domain or api subdomain (Phase 14), removing the WhatsApp fallback (Phase 12), shipping and email (Phase 13).

</domain>

<decisions>
## Implementation Decisions

### Mercado Pago account & credentials
- **D-01:** Payments go to **Carolina's Mercado Pago account** (her seller account, as in `docs/DEPLOY.md` "Fase 3"). This is an explicit **exception to Phase 10 D-06** (all other services stay in Fernando's accounts): the money must land with the store owner.
- **D-02:** **Fernando sets it up while signed in with Carolina's login** (with her help for 2FA). He creates the CheckoutBricks application, copies the production Access Token and Public Key, and configures the webhook (event "Pagamentos") to get the secret.
- **D-03:** **Straight to production credentials**, no MP test-credential round (consistent with Phase 10 D-09, no staging). Validation is done with real low-value purchases.
- **D-04:** `MERCADO_PAGO_WEBHOOK_URL` = the **current Render URL** (`https://<render-service>.onrender.com/api/pagamento/webhook/mercadopago`). In Phase 14 this env var and the URL in the MP panel are updated to the `api.` subdomain; the secret stays the same.
- **D-05:** Signature check stays **fail-closed**: `MERCADO_PAGO_WEBHOOK_SECRET` set and `WEBHOOK_REQUIRE_SIGNATURE=true` on Render (the code default is already `true`).
- **D-06:** `VITE_MERCADO_PAGO_PUBLIC_KEY` goes into the GitHub variable, then the frontend deploy is run again (the key is baked into the build). `MERCADO_PAGO_ACCESS_TOKEN` + webhook vars go on Render only.

### Payment rules
- **D-07:** Order expiry stays at **1h** (`PEDIDO_EXPIRA_HORAS=1`, current code default). This only applies to `novo` orders with **no payable payment**: orders with a valid PIX (24h), a boleto before its due date (3 days) or a card in review are skipped by `expiracao_service` until that payment lapses.
- **D-08:** Update the docs to match D-07: ROADMAP.md Phase 11 success criterion 4 ("expire after 24h" becomes 1h, orders with no payment started) and the `docs/DEPLOY.md` "Fase 3" note ("expira em 24h"). Set `PEDIDO_EXPIRA_HORAS=1` explicitly on Render so it doesn't depend on the default.
- **D-09:** Card installments **up to 12x** (`MERCADO_PAGO_MAX_PARCELAS=12`, current).
- **D-10:** **Installment interest is paid by the customer** (Mercado Pago default). No interest-free installments configured in the MP panel.
- **D-11:** **All three methods at launch: PIX, card, boleto** (required by PAY-03 and the roadmap criteria; the user didn't answer the direct question, so it's set by the requirement).

### Carried forward from Phase 10
- WhatsApp is never used for orders or payment (Phase 10 D-10). Once MP is configured, the checkout uses the MP flow; the WhatsApp fallback code itself is removed in Phase 12.
- Production directly, no staging (Phase 10 D-09). Secrets live only in Render/GitHub and are regenerated in the dashboard if lost (Phase 10 D-15 revised).

### Update 2026-12-17: site is public
- Fernando decided the frontend at https://viapianastore.paradoxxnoob.workers.dev is **public**. `frontend/wrangler.jsonc` now has `"workers_dev": true` (commit c4a85d5); `"preview_urls": false` stays. This supersedes the "offline until Phase 14" rule (Phase 10 D-16, commit 10b92e3) and the "must not become public" constraint below.
- Consequence: the Deploy Frontend run in 11-04 that bakes in the production public key makes payments live for real customers on the public site. That deploy is effectively the go-live. The Phase 12 seller-data guard (`LOJA_DADOS_OBRIGATORIOS=true`) should be on before it.
- After every frontend deploy, curl the workers.dev URL and expect **200 with the app** (memory rule, updated).
- The local-build test approach in 11-05 (Option A) still works; with the site public, the test purchases may instead run on the deployed site after 11-04, which makes the temporary localhost CORS entry (11-03 / 11-06) unnecessary.

### Claude's Discretion
- **How the real test purchases reach the frontend.** *(Original constraint, superseded 2026-12-17, see above.)* The site was offline on purpose (`frontend/wrangler.jsonc` `"workers_dev": false`, commit 10b92e3, "offline until Phase 14"), and Phase 10 D-16 said to remove the Access gate at the end of Phase 11. The planner picks the approach (e.g. temporarily turning workers.dev back on behind the Cloudflare Access gate limited to Fernando's email, or running the frontend locally against the prod API with the origin temporarily in `ALLOWED_ORIGINS`) and states it in the plan.
- **Test purchase details:** which purchases (Varetas, R$ 8,00 by default), whether the boleto is paid or only generated and reconciled through the webhook, refunding the card/PIX tests in the MP panel, and how test orders are marked/cleaned up in the prod DB (cleanup can join the Phase 16 test-data cleanup).
- How to verify criterion 3 (unsigned webhook rejected, valid one processed only once) in production, e.g. a curl with no signature expecting 401/403 plus checking idempotency in the webhook events table.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Runbook & requirements
- `docs/DEPLOY.md` §"Fase 3 — Pagamentos: PIX, cartão e boleto (Mercado Pago)": step-by-step for credentials, webhook and the E2E test
- `.planning/REQUIREMENTS.md`: PAY-01, PAY-02, PAY-03
- `.planning/ROADMAP.md` §"Phase 11: Payments Go-Live": goal and success criteria (criterion 4 to be corrected per D-08)
- `.planning/phases/CV-10-production-deploy/10-CONTEXT.md`: D-06, D-09, D-10, D-15, D-16 (accounts, no staging, WhatsApp rule, secrets, Access gate)
- `PENDENCIAS.txt` → Sprint 6b: original MP integration details
- `docs/research/mercado-pago.md`: Mercado Pago research (credentials, Bricks, webhooks)

### Payment code
- `backend/app/core/config.py`: `MERCADO_PAGO_*`, `WEBHOOK_REQUIRE_SIGNATURE`, `PEDIDO_EXPIRA_HORAS`, `ALLOWED_ORIGINS`
- `backend/app/api/v1/payments.py`: endpoints, `_validar_assinatura_mp`, `_validar_frescor_ts`, webhook handler
- `backend/app/services/payment_service.py`: PIX expiry (86400s), boleto due date (3 days), installments clamp, `bloqueio_para_expiracao`
- `backend/app/services/expiracao_service.py`: expiry sweep rules
- `backend/app/services/mercadopago_client.py`
- `frontend/src/routes/pagamento.$pedidoId.tsx`, `frontend/src/components/pagamento/`: Bricks / PIX / boleto views
- `frontend/wrangler.jsonc`: `workers_dev: true` (public since 2026-12-17), `preview_urls: false`

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- Whole MP flow is built: PIX (QR + 24h validity), card via Bricks (installments clamp to `MERCADO_PAGO_MAX_PARCELAS`), boleto (due in 3 days), webhook with HMAC signature + timestamp freshness check, fallback poll.
- `MERCADO_PAGO_ENABLED = bool(MERCADO_PAGO_ACCESS_TOKEN)`: setting the token switches the checkout from the WhatsApp fallback to MP with no code change.
- `expiracao_service.expirar_pedidos_nao_pagos()` already marks approved-but-unmarked orders `pago` and skips pending PIX/boleto/card.

### Established Patterns
- Everything degrades cleanly without credentials; configuration is per-env-var on Render, public key via GitHub variable + rebuild.
- Background jobs run in-process; the Render free instance is kept awake by UptimeRobot (Phase 10 D-03/D-29).

### Integration Points
- Render env vars (backend), GitHub Actions variable `VITE_MERCADO_PAGO_PUBLIC_KEY` + "Deploy Frontend" workflow (frontend), MP panel webhook (external).

</code_context>

<specifics>
## Specific Ideas

- Test product: Varetas, R$ 8,00 (from the roadmap and DEPLOY.md).
- Order turns `pago` visibly in the admin (PAY-03).

</specifics>

<deferred>
## Deferred Ideas

- Webhook URL to `api.carolinaviapiana.com.br`: Phase 14.
- Removing the WhatsApp checkout fallback: Phase 12.
- Cleaning up production test orders: can join Phase 16's test-data cleanup.

</deferred>

---

*Phase: 11-Payments Go-Live*
*Context gathered: 2026-11-10*
