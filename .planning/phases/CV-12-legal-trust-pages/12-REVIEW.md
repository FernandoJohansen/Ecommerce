---
phase: CV-12-legal-trust-pages
reviewed: 2026-12-17T00:00:00Z
depth: standard
files_reviewed: 38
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
  critical: 1
  warning: 4
  info: 3
  total: 8
status: issues_found
---

# Phase CV-12: Code Review Report

**Reviewed:** 2026-12-17T00:00:00Z
**Depth:** standard
**Files Reviewed:** 38
**Status:** issues_found

## Summary

I reviewed the phase-12 diff (`e1ed0d6..HEAD`). It covers the legal pages, the global footer, the shared seller-data module (`loja.ts`), WhatsApp deep links, consent capture in signup and checkout, the consent migration, and the opt-in deploy guard.

The backend consent validation is solid. `StrictBool` plus an allow-list of versions, a server-side timestamp, and the `identities` check that avoids leaking which e-mails already have accounts all hold up. Their tests cover the main negative cases.

The most serious defect is in the launch tooling. Once the `TODO_CAROLINA` deploy guard is turned on, it can never pass, so frontend deploys stop entirely. Other issues:
- Placeholder seller data and dead WhatsApp links show on the live site, and no runtime check prevents it.
- If writing the signup consent fails, the failure is swallowed. The account is still created, with no record of consent.
- Consent records are cascade-deleted.
- The policy version is kept in sync between frontend and backend by hand, and nothing checks it.

## Critical Issues

### CR-01: The deploy guard always fails once enabled, because the `PLACEHOLDER` constant contains `TODO_CAROLINA`

**File:** `.github/workflows/deploy-frontend.yml:102-108`, `frontend/src/lib/loja.ts:5`, `docs/DEPLOY.md` (checklist, "Verificar" item)
**Issue:** The guard removes full-line `//` comments and then greps for `TODO_CAROLINA`. But `loja.ts:5` is real code, not a comment:
```ts
export const PLACEHOLDER = "TODO_CAROLINA";
```
That line survives the comment filter, so `grep -q TODO_CAROLINA` matches even after every seller field is filled in. After `LOJA_DADOS_OBRIGATORIOS=true` is set (a launch checklist step), every frontend deploy fails, hotfixes included. The DEPLOY.md check "`grep -rn TODO_CAROLINA frontend/src` deve mostrar apenas comentários" can never pass either. `loja.test.ts` imports `PLACEHOLDER`, so deleting the constant is not a clean fix.
**Fix:** Check the `LOJA` values rather than the raw text, reusing the existing helper. For example, in the guard step:
```yaml
run: |
  if bun -e 'import { possuiPlaceholders } from "./src/lib/loja"; process.exit(possuiPlaceholders() ? 1 : 0)'; then :; else
    echo "::error::frontend/src/lib/loja.ts ainda contém TODO_CAROLINA ..."; exit 1
  fi
```
Alternatively, exclude the `PLACEHOLDER` declaration line: `grep -v '^\s*//' src/lib/loja.ts | grep -v 'export const PLACEHOLDER' | grep -q TODO_CAROLINA`. Update the DEPLOY.md verification item to match.

## Warnings

### WR-01: Placeholder seller data and number-less WhatsApp links render on the live site; `possuiPlaceholders()` is never used at runtime

**File:** `frontend/src/lib/loja.ts:7-20,37-41,47-55`, `frontend/src/components/Footer.tsx`, `frontend/src/components/AtendimentoForm.tsx:161-177`, `frontend/src/routes/privacidade.tsx:26-28`, `frontend/src/routes/termos.tsx:27-34`
**Issue:** While `LOJA.whatsapp === "TODO_CAROLINA"`, `whatsappLink()` strips non-digits and returns `https://wa.me/` or `https://wa.me/?text=...`. That link has no recipient. Every new "WhatsApp" link points to it: the footer, checkout, payment fallback, rastreio, pedidos, and the homepage "Enviar pedido pelo WhatsApp" button. Before this phase, those were plain text. On the payment-fallback screens ("entraremos em contato pelo WhatsApp"), the link is the customer's only contact route, and it is broken.

The footer, `/privacidade` and `/termos` also show `TODO_CAROLINA` as the data controller's name, document and e-mail, and the footer has `mailto:TODO_CAROLINA`. The deploy guard is opt-in and broken (CR-01). `possuiPlaceholders()` is exported and tested but never called, so nothing stops this content from reaching users.
**Fix:** Use `possuiPlaceholders()` (or a per-field check) at runtime. When `LOJA.whatsapp` is a placeholder, `WhatsAppLink` should render plain text, and the homepage WhatsApp button should be hidden. Footer contact fields that are placeholders should be omitted.
```tsx
const temWhatsapp = /^\d{12,13}$/.test(LOJA.whatsapp);
if (!temWhatsapp) return <>{children}</>;
```

### WR-02: If the signup consent write fails, the account is created anyway with no proof of consent

**File:** `backend/app/api/v1/auth.py:123-129`
**Issue:** `registrar_consentimento` failures are caught and only logged as a warning. The Supabase account already exists at that point, so the user ends up with an active account and no row in `consentimentos`. Under LGPD (art. 8 §2), the controller must be able to prove consent. This path loses that proof silently, and nothing retries or alerts. `test_falha_ao_registrar_nao_quebra_signup` locks this behavior in.
**Fix:** Log at `error`/`exception` level so monitoring raises an alert. Also add a fallback: for example, store `politicas_versao` and the acceptance time in the user's `user_metadata` in the `sign_up` call itself, so the evidence is written atomically with the account. A retry or a sweep job that backfills missing consent rows would also work.

### WR-03: The frontend and backend policy versions are synced by hand, with no automated check

**File:** `frontend/src/lib/loja.ts:33`, `backend/app/core/politicas.py:8`
**Issue:** `POLITICAS_VERSAO` (frontend) must be a member of `POLITICAS_VERSOES_ACEITAS` (backend). If someone bumps the frontend value and forgets the backend, or deploys the frontend first, every signup and every checkout returns 422 ("Versão das políticas inválida"). The only safeguard is comments and a DEPLOY.md checklist item. The backend tests hardcode `"2026-12-17"`, so they do not catch drift either.
**Fix:** Add a backend test (run in CI) that reads `frontend/src/lib/loja.ts` and asserts that the version is accepted:
```python
import re, pathlib
src = pathlib.Path(__file__).parents[2].joinpath("frontend/src/lib/loja.ts").read_text()
versao = re.search(r'POLITICAS_VERSAO = "([^"]+)"', src).group(1)
assert versao in POLITICAS_VERSOES_ACEITAS
```

### WR-04: Consent records are cascade-deleted with the account, destroying the evidence of consent

**File:** `supabase/migrations/20261217000000_consentimento_politicas.sql:15`
**Issue:** `ON DELETE CASCADE` on `consentimentos.user_id` means `DELETE /auth/meus-dados` (`auth.py:250`, `admin.delete_user`) erases every consent record for that user. Orders keep `politicas_versao`/`politicas_aceitas_em` because they are anonymized, not deleted, but signup consent is gone. If a dispute comes up later, the store cannot show which terms the user accepted. LGPD art. 16 allows keeping data needed to meet legal obligations or to exercise rights in legal proceedings.
**Fix:** If keeping consent evidence is intended, use `ON DELETE SET NULL` (with `user_id` nullable). Or decouple the records from `auth.users` and keep a non-identifying record (version, timestamp, and a hash of the user id). Record the decision in the plan/ADR either way.

## Info

### IN-01: `politicas_versao` is normalized differently in signup and in orders

**File:** `backend/app/schemas/auth.py:31`, `backend/app/schemas/order.py:94`
**Issue:** `SignupRequest` uses `StringConstraints(strip_whitespace=True, max_length=20)`, while `DadosCliente` uses `Field(max_length=20)` with no strip. `"2026-12-17 "` is accepted at signup and rejected at checkout.
**Fix:** Define one shared annotated type (for example `PoliticasVersao` in `core/politicas.py`) and use it in both schemas.

### IN-02: A signup test asserts only that the status is not 422

**File:** `backend/tests/test_consentimento.py:137-143`
**Issue:** `test_signup_com_aceite_passa_validacao` patches `senha_vazada` to return `True` and asserts `status_code != 422`. Any other failure (500, 400) passes the test, so it proves very little.
**Fix:** Assert the expected status explicitly, for example the 400 for a leaked password, or patch `senha_vazada` to `False` and assert 201.

### IN-03: Matching the admin route by `startsWith("/admin")` is too broad

**File:** `frontend/src/routes/__root.tsx:125`
**Issue:** Any future route beginning with `/admin` (for example `/administracao-publica`) would also lose the footer.
**Fix:** Use `pathname === "/admin" || pathname.startsWith("/admin/")`.

---

_Reviewed: 2026-12-17T00:00:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
