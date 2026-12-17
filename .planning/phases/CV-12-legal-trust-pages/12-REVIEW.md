---
phase: CV-12-legal-trust-pages
reviewed: 2026-12-17T20:13:34Z
depth: standard
files_reviewed: 39
files_reviewed_list:
  - .github/workflows/ci.yml
  - .github/workflows/deploy-frontend.yml
  - backend/app/api/v1/auth.py
  - backend/app/core/politicas.py
  - backend/app/repositories/consent_repository.py
  - backend/app/schemas/auth.py
  - backend/app/schemas/order.py
  - backend/app/services/cart_service.py
  - backend/app/services/order_service.py
  - backend/tests/test_consentimento.py
  - backend/tests/test_consentimento_registro.py
  - backend/tests/test_politicas_versao_sync.py
  - docs/DEPLOY.md
  - frontend/src/components/AtendimentoForm.tsx
  - frontend/src/components/CompraProduto.tsx
  - frontend/src/components/Footer.tsx
  - frontend/src/components/PoliticaLayout.tsx
  - frontend/src/components/WhatsAppLink.tsx
  - frontend/src/components/pagamento/boleto-view.tsx
  - frontend/src/components/pagamento/cartao-view.tsx
  - frontend/src/components/pagamento/comum.tsx
  - frontend/src/components/pagamento/pix-view.tsx
  - frontend/src/lib/loja.test.ts
  - frontend/src/lib/loja.ts
  - frontend/src/routes/__root.tsx
  - frontend/src/routes/atendimento.tsx
  - frontend/src/routes/cadastro.tsx
  - frontend/src/routes/carrinho.tsx
  - frontend/src/routes/checkout.tsx
  - frontend/src/routes/index.tsx
  - frontend/src/routes/pagamento.$pedidoId.tsx
  - frontend/src/routes/pedidos.tsx
  - frontend/src/routes/privacidade.tsx
  - frontend/src/routes/produtos.tsx
  - frontend/src/routes/rastreio.$pedidoId.tsx
  - frontend/src/routes/sobre.tsx
  - frontend/src/routes/termos.tsx
  - frontend/src/routes/trocas-e-devolucoes.tsx
  - supabase/migrations/20261217000000_consentimento_politicas.sql
findings:
  critical: 0
  warning: 4
  info: 5
  total: 9
status: issues_found
---

# Phase CV-12: Code Review Report (re-review after fix pass 1)

**Reviewed:** 2026-12-17T20:13:34Z
**Depth:** standard
**Files Reviewed:** 39
**Status:** issues_found

## Summary

This is a re-review after fix commits b5703b7 (CR-01), 3119de3 (WR-01), 1033471 (WR-02) and 43ca6f7 (WR-03).

How each earlier finding stands now:

- **CR-01 (deploy guard): fixed.** The guard now runs `bun -e '... possuiPlaceholders() ...'` with `working-directory: frontend`. I checked it against the current `loja.ts` and it exits 1. Against a copy with every `PLACEHOLDER` field filled in, it exits 0. If the import fails, the step also fails, so the guard fails closed. The guard only checks that the fields are filled in, not that the values are valid (WR-02 below).
- **WR-01 (placeholder data / recipient-less WhatsApp links): partly fixed.** `WhatsAppLink`, the footer and the homepage button now hide links and fields that are still pending. The legal pages still show `TODO_CAROLINA` as text. The fix report also misses `/trocas-e-devolucoes`. Because WhatsApp now shows as plain text, the pages that tell customers to "fale pelo WhatsApp" give them no way to reach the store (WR-03).
- **WR-02 (signup consent write failure): fixed as described.** The failure is now logged at ERROR level and a copy of the consent goes into `user_metadata`. However, the user can overwrite that copy, so the code comments describing it as atomic proof claim too much (WR-04).
- **WR-03 (version sync): fixed.** `test_politicas_versao_sync.py` resolves the paths correctly (`parents[2]` is the repo root). It runs in CI because CI checks out the whole repo, and it passes locally (38 consent tests pass). One gap remains on the deploy-order side (IN-05).
- **Former WR-04 (CASCADE on consentimentos): still present, awaiting a legal/product decision.** Reported again as WR-01.
- **Former IN-01..IN-03: still present.** Reported again as IN-01..IN-03.

None of the fixes caused a regression that breaks the build or the tests: `bun test` gives 8 passes, eslint is clean on the files the fixes touched, and the backend consent and sync tests give 38 passes.

## Warnings

### WR-01: Consent records are cascade-deleted with the account (carried over, awaiting legal/product decision)

**File:** `supabase/migrations/20261217000000_consentimento_politicas.sql:15`
**Issue:** `user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` means `DELETE /auth/meus-dados` (`admin.delete_user`) erases every signup consent row for that user. The new `user_metadata` copy (from the WR-02 fix) is deleted along with the `auth.users` row, so no evidence of which terms the user accepted is left. LGPD art. 16 allows keeping data needed to meet a legal obligation or to exercise rights in legal proceedings. The fix pass skipped this on purpose: it was a documented design choice, and §7 of the privacy policy promises deletion. It is still unresolved.
**Fix:** Pending a decision. If the evidence is to be kept, add a **new** dated migration (this one is already applied in production). It would drop the FK and keep a non-identifying record, or use `ON DELETE SET NULL` together with a stored pseudonymous identifier (for example a salted hash of the user id or e-mail). Then update §7 of `/privacidade` and record the decision in an ADR.

### WR-02: The deploy guard only checks that fields are not `TODO_CAROLINA`, while the runtime checks are stricter, so the guard can pass with WhatsApp links hidden across the whole site

**File:** `.github/workflows/deploy-frontend.yml:108`, `frontend/src/lib/loja.ts:39-47,59-67`, `docs/DEPLOY.md:347`
**Issue:** After the WR-01 fix, `loja.ts` uses three different rules to decide whether a field is ready:
- `possuiPlaceholders()` (used by the deploy guard and the DEPLOY.md check) flags only the exact value `"TODO_CAROLINA"`.
- `campoPendente()` (used at runtime) also treats `""` or whitespace as pending.
- `temWhatsapp()` (used at runtime) requires 12-13 digits.

So these launch states pass the guard and deploy, yet leave the site broken in silence:
- `whatsapp: "42999999999"`: the DEPLOY.md format already invites this mistake ("55 + DDD"), and leaving out `55` gives 11 digits. `temWhatsapp()` returns false, so every WhatsApp link on the site (footer, checkout, payment, rastreio, pedidos, legal pages) becomes plain text and the homepage order button disappears.
- `email: ""` or `documento: ""`: the footer drops the field, but `/privacidade`, `/termos` and `/trocas-e-devolucoes` render an empty controller document or e-mail.

The guard exists to stop exactly this kind of incomplete launch, and it does not catch these cases.
**Fix:** Give the guard and the runtime one shared rule. Add a single exported `lojaCompleta()` function and use it in both the workflow and DEPLOY.md:
```ts
export function lojaCompleta(): boolean {
  const { razaoSocial, documento, email, telefone } = LOJA;
  return ![razaoSocial, documento, email, telefone].some(campoPendente) && temWhatsapp();
}
```
```yaml
if ! bun -e 'import { lojaCompleta } from "./src/lib/loja"; process.exit(lojaCompleta() ? 0 : 1)'; then
```
Add a test that a value like `"42999999999"` is rejected (see IN-04).

### WR-03: Pages that send customers to WhatsApp or e-mail still show no usable contact; `/trocas-e-devolucoes` was missed by the fix

**File:** `frontend/src/routes/trocas-e-devolucoes.tsx:32-35`, `frontend/src/routes/privacidade.tsx:26-31,99-102`, `frontend/src/routes/termos.tsx:27-34,82-83`, `frontend/src/routes/pedidos.tsx:178-179`, `frontend/src/routes/checkout.tsx:587-592`, `frontend/src/components/pagamento/comum.tsx:37-41`
**Issue:** The WR-01 fix turns WhatsApp mentions into plain text while there is no number, and the footer now leaves out the e-mail, phone and WhatsApp entries. The body text was not changed, so it still tells the customer to use those channels:
- `/trocas-e-devolucoes:32`: "Avise-nos pelo e-mail TODO_CAROLINA ou pelo WhatsApp". This is the only published way to exercise the CDC art. 49 right of withdrawal. Neither channel works, and the footer no longer shows any number or e-mail. The fix report's "not covered" note lists only `/privacidade` and `/termos`.
- `/privacidade:28,99`: the controller's name, document and contact, and the data-subject (titular) rights request channel, show as `TODO_CAROLINA` or plain-text "WhatsApp".
- `/pedidos:179`, `checkout:589`: "fale pelo WhatsApp" / "combinaremos a entrega pelo WhatsApp" with no number anywhere on the site.

The deploy guard is still opt-in (`LOJA_DADOS_OBRIGATORIOS` is unset), so nothing stops these pages from being served. The site is currently private, which lowers the impact, but the gap is now invisible: the footer looks clean, and the broken references are buried in body text.
**Fix:** Pick one of:
- (a) Turn on the guard (`LOJA_DADOS_OBRIGATORIOS=true`) before the site is publicly reachable, with WR-02 fixed so the guard is reliable.
- (b) Render the contact sentences conditionally. For example, when `campoPendente(LOJA.email) && !temWhatsapp()`, fall back to a working channel (the Instagram link, which is filled in) instead of naming channels that do not exist.

Either way, add `/trocas-e-devolucoes` to the launch checklist next to `/privacidade` and `/termos`.

### WR-04: The `user_metadata` consent copy is described as "atomic proof", but the user can overwrite it and nothing reconciles it

**File:** `backend/app/api/v1/auth.py:103-113,137-143`
**Issue:** The comment says the copy is "gravada junto com a conta (atômica)" and that "ainda há prova de qual versão foi aceita e quando". The ERROR log says "aceite salvo em user_metadata". `user_metadata` is writable by the account owner: any authenticated user can call `PUT /auth/v1/user {"data": {"politicas_aceitas_em": ..., "politicas_versao": ...}}` with the public anon key and their own JWT, which is the same call `_update_user_metadata` makes at line 42. So for the accounts where the `consentimentos` insert failed, the only remaining "evidence" is a value the data subject can change. No backfill job re-creates the missing row either, so the ERROR log is the only signal. The fix report notes this caveat, but the code comments and log message present the copy as proof, which could mislead whoever handles a future dispute or incident.
**Fix:** In the `except` branch, write the fallback to `app_metadata`. Only the service role can write it:
```python
except Exception:
    logger.exception("Falha ao registrar consentimento de %s (versão %s)", uid, versao)
    try:
        supabase.auth.admin.update_user_by_id(
            uid, {"app_metadata": {"politicas_versao": versao, "politicas_aceitas_em": aceito_em}}
        )
    except Exception:
        logger.exception("Fallback app_metadata também falhou para %s", uid)
```
Alternatively, keep the `user_metadata` copy but reword the comment and the log ("cópia não confiável; reinserir linha em consentimentos"), and add a small admin script that backfills `consentimentos` from it.

## Info

### IN-01: `politicas_versao` is normalized differently in signup and in orders (carried over)

**File:** `backend/app/schemas/auth.py:48`, `backend/app/schemas/order.py:94`
**Issue:** `SignupRequest` strips whitespace (`StringConstraints(strip_whitespace=True, max_length=20)`). `DadosCliente` uses `Field(max_length=20)` with no strip. So `"2026-12-17 "` is accepted at signup and rejected at checkout.
**Fix:** Define one shared annotated type, for example `PoliticasVersao` in `app/core/politicas.py`, and use it in both schemas.

### IN-02: A signup test asserts only that the status is not 422 (carried over)

**File:** `backend/tests/test_consentimento.py:137-143`
**Issue:** `test_signup_com_aceite_passa_validacao` patches `senha_vazada` to return `True` and asserts `status_code != 422`. A 500 would also pass.
**Fix:** Assert `r.status_code == 400`, the expected response for a leaked password. Or patch `senha_vazada` to `False` with a mocked `sign_up` result and assert 201.

### IN-03: Matching the admin route by `startsWith("/admin")` is too broad (carried over)

**File:** `frontend/src/routes/__root.tsx:125`
**Issue:** Any future route that starts with `/admin` (for example `/administracao`) would also lose the footer.
**Fix:** `pathname === "/admin" || pathname.startsWith("/admin/")`.

### IN-04: The `temWhatsapp` test repeats the function's own regex, so it checks nothing

**File:** `frontend/src/lib/loja.test.ts:56-60`
**Issue:** `expect(temWhatsapp()).toBe(/^\d{12,13}$/.test(numero))` copies the implementation. It passes whatever the rule is, and it never exercises a valid number or an 11-digit one. The function reads the `LOJA` constant directly, so it cannot be tested with other inputs.
**Fix:** Add a pure helper, `whatsappValido(valor: string)`, test it with `"5542999999999"` (true), `"42999999999"` (false) and `PLACEHOLDER` (false), and have `temWhatsapp()` delegate to it.

### IN-05: The version sync test does not cover deploy order

**File:** `backend/tests/test_politicas_versao_sync.py:16-26`, `.github/workflows/deploy-frontend.yml:11-16`, `docs/DEPLOY.md:346`
**Issue:** The new test makes sure the frontend version is in the backend's allow-list in the same commit. But the frontend deploys automatically after CI passes, and the backend deploy is a separate manual step. So a commit that bumps both still ships the new frontend first, and signups and checkouts get 422 until the backend is deployed. The DEPLOY.md note "Fazer deploy do backend primeiro" is the only safeguard.
**Fix:** Bump the backend allow-list in its own earlier commit and deploy it before changing `POLITICAS_VERSAO`. Optionally, add a deploy-frontend step that calls a backend endpoint exposing the accepted versions and fails if the new version is missing.

---

_Reviewed: 2026-12-17T20:13:34Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
