---
phase: CV-12-legal-trust-pages
fixed_at: 2026-12-17T21:00:00Z
review_path: .planning/phases/CV-12-legal-trust-pages/12-REVIEW.md
iteration: 2
findings_in_scope: 4
fixed: 3
skipped: 1
status: partial
---

# Phase CV-12: Code Review Fix Report

**Fixed at:** 2026-12-17T21:00:00Z
**Source review:** .planning/phases/CV-12-legal-trust-pages/12-REVIEW.md
**Iteration:** 2

**Summary:**
- Findings in scope: 4 (critical + warning; IN-01..IN-05 out of scope)
- Fixed: 3
- Skipped: 1

## Fixed Issues

### WR-02: The deploy guard only checks that fields are not `TODO_CAROLINA`, while the runtime checks are stricter

**Files modified:** `frontend/src/lib/loja.ts`, `frontend/src/lib/loja.test.ts`, `.github/workflows/deploy-frontend.yml`, `docs/DEPLOY.md`
**Commit:** 416d0d5
**Applied fix:** Added the pure helpers `whatsappValido(valor)` and `dadosLojaCompletos(dados)`, plus `lojaCompleta()`, which runs `dadosLojaCompletos` on `LOJA`. `dadosLojaCompletos` requires razão social, documento, e-mail, telefone and every endereço field to pass `campoPendente`, and requires the WhatsApp number to pass `whatsappValido`. `temWhatsapp()` now delegates to `whatsappValido`, so the guard and the runtime use the same rule. The workflow step ("Fail if seller data is incomplete") and the DEPLOY.md check now call `lojaCompleta()`. New tests cover `"42999999999"` (rejected), masked numbers, an empty or whitespace e-mail or documento, an empty CEP, and `PLACEHOLDER`. Checks: `bun test` 14 pass, eslint and prettier clean, the workflow YAML parses, and the guard still exits 1 on the current placeholders. The new helper also covers most of IN-04.

### WR-03: Pages that send customers to WhatsApp or e-mail still show no usable contact

**Files modified:** `frontend/src/components/ContatoLoja.tsx` (new), `frontend/src/routes/trocas-e-devolucoes.tsx`, `frontend/src/routes/privacidade.tsx`, `frontend/src/routes/termos.tsx`, `frontend/src/routes/pedidos.tsx`, `frontend/src/routes/checkout.tsx`, `frontend/src/routes/rastreio.$pedidoId.tsx`, `docs/DEPLOY.md`
**Commit:** 028f6a0
**Applied fix:** Added a new `ContatoLoja` component. It renders only channels that work, using `campoPendente` and `temWhatsapp`: "pelo e-mail <mailto> ou pelo WhatsApp". When both e-mail and WhatsApp are pending, it falls back to "pelo Instagram @carolinaviapiana" (the Instagram handle is filled in). It replaces the sentences that ask the customer to get in touch:
- `/trocas-e-devolucoes` "Como exercer" (the CDC art. 49 channel)
- `/privacidade` §1 contact and §8 data-subject rights channel
- `/termos` §8
- the `/pedidos` footnote
- the checkout no-shipping-quote message
- the `/rastreio` cancelled, expired and refunded messages

No contact data was invented. I added a DEPLOY.md checklist item that lists these pages, including `/trocas-e-devolucoes`, and says the guard (`lojaCompleta()`) must be on before the site is promoted. All of these pages read from `LOJA`, so the guard covers them. Checks: eslint and prettier clean, tsc shows no new errors (the only error is the existing `bun:test` types one), and `bun test` passes.
**Not covered (needs real data):**
- `/termos` §1 (seller identification: razão social, documento, e-mail, telefone) and `/privacidade` §1 (controller name and documento) still show `TODO_CAROLINA`. Hiding them would leave the legal identification incomplete, and they can only be fixed with Carolina's real data. Until then, the deploy guard (`LOJA_DADOS_OBRIGATORIOS=true`, option (a)) is the safeguard.
- I left the "entraremos em contato pelo WhatsApp" sentences in `comum.tsx`, `pix-view.tsx` and `pagamento.$pedidoId.tsx` unchanged, along with "combinamos os detalhes pelo WhatsApp" in `rastreio`. They describe the store contacting the customer, not the customer contacting the store.
- The wording of the policy pages changed slightly ("Fale conosco pelo ..."), but the substance is the same, so `POLITICAS_VERSAO` was not bumped. The legal review on the launch checklist should cover the new wording.

### WR-04: The `user_metadata` consent copy is described as "atomic proof", but the user can overwrite it

**Files modified:** `backend/app/api/v1/auth.py`, `backend/tests/test_consentimento_registro.py`
**Commit:** 720af26
**Applied fix:** Took the safer option. When the `consentimentos` insert fails, a new helper, `_registrar_aceite_app_metadata`, writes `{politicas_versao, politicas_aceitas_em}` to `app_metadata` through `supabase_auth.auth.admin.update_user_by_id`. This is the service-role admin API, the same one `delete_user` already uses. If that write also fails, the error is logged with `logger.exception` and signup still returns 201. The same `aceito_em` timestamp is now used for the `user_metadata` copy and the fallback. I reworded the comments and the ERROR log: `user_metadata` is now described as an informational copy the user can edit, and the log says "reinserir linha em consentimentos (fallback em app_metadata)". No backfill job was added. Three new tests cover: the fallback is called with the right uid, version and timestamp and never touches `user_metadata`; no fallback runs on success; and a failed fallback still returns 201 and logs two ERRORs. Checks: ruff clean, consent tests 41 pass, full backend suite 154 pass / 14 skipped.
**Requires human verification:** This was checked against mocks only. Confirm against a real Supabase project that `update_user_by_id` with `app_metadata` works with the service-role key in production.

## Skipped Issues

### WR-01: Consent records are cascade-deleted with the account

**File:** `supabase/migrations/20261217000000_consentimento_politicas.sql:15`
**Reason:** Awaiting a legal/product decision from the user, not a code fix. If the decision is to keep the evidence, the change needs a new dated migration (the existing one is already applied), a stored pseudonymous identifier, an update to §7 of `/privacidade`, and an ADR. The new `app_metadata` fallback from WR-04 is also deleted with the `auth.users` row.
**Original issue:** `ON DELETE CASCADE` on `consentimentos.user_id` means `DELETE /auth/meus-dados` erases every signup consent record, along with the `user_metadata` copy, so no evidence remains of which terms were accepted.

---

_Fixed: 2026-12-17T21:00:00Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_
