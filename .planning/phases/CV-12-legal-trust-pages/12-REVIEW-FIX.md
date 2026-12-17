---
phase: CV-12-legal-trust-pages
fixed_at: 2026-12-17T20:07:07Z
review_path: .planning/phases/CV-12-legal-trust-pages/12-REVIEW.md
iteration: 1
findings_in_scope: 5
fixed: 4
skipped: 1
status: partial
---

# Phase CV-12: Code Review Fix Report

**Fixed at:** 2026-12-17T20:07:07Z
**Source review:** .planning/phases/CV-12-legal-trust-pages/12-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 5 (critical + warning)
- Fixed: 4
- Skipped: 1

## Fixed Issues

### CR-01: The deploy guard always fails once enabled, because the `PLACEHOLDER` constant contains `TODO_CAROLINA`

**Files modified:** `.github/workflows/deploy-frontend.yml`, `docs/DEPLOY.md`
**Commit:** b5703b7
**Applied fix:** The guard step now runs `bun -e 'import { possuiPlaceholders } from "./src/lib/loja"; process.exit(possuiPlaceholders() ? 1 : 0)'`, so it checks the `LOJA` values instead of grepping the file text. The step's working-directory is `frontend`. Run locally, it exits 1 while the placeholders remain. The DEPLOY.md "Verificar" item now uses the same command and says not to use grep.

### WR-01: Placeholder seller data and number-less WhatsApp links render on the live site

**Files modified:** `frontend/src/lib/loja.ts`, `frontend/src/lib/loja.test.ts`, `frontend/src/components/WhatsAppLink.tsx`, `frontend/src/components/Footer.tsx`, `frontend/src/components/AtendimentoForm.tsx`
**Commit:** 3119de3
**Applied fix:** Added `campoPendente(valor)` and `temWhatsapp()` (valid only with 12-13 digits) to `loja.ts`, with tests. When there is no number, `WhatsAppLink` renders its children as plain text. The footer leaves out the e-mail/mailto, phone and WhatsApp entries, and drops placeholder fields from the legal line. The homepage "Enviar pedido pelo WhatsApp" button is hidden when there is no number. Checks: `bun test src/lib/loja.test.ts` (8 pass), eslint clean, prettier clean, tsc shows no new errors in the touched files. The `bun:test` type error in loja.test.ts already existed.
**Not covered (needs human):** `/privacidade` and `/termos` still show `TODO_CAROLINA` as the data controller's name, document and e-mail. Hiding these fields would make the legal text incomplete, so they are left for the launch checklist and the fixed deploy guard (CR-01).

### WR-02: If the signup consent write fails, the account is created anyway with no proof of consent

**Files modified:** `backend/app/api/v1/auth.py`, `backend/tests/test_consentimento_registro.py`
**Commit:** 1033471
**Applied fix:** The `sign_up` call now also writes `politicas_versao` and `politicas_aceitas_em` (server UTC time) into `options.data`, so this copy is saved atomically with the account. A failed `consentimentos` insert is now logged with `logger.exception` (ERROR level) and includes the version. Tests assert the ERROR log and the metadata fields. 37 consent tests pass and ruff is clean.
**Caveat (requires human verification):** Users can change their own `user_metadata` with their JWT (12-RESEARCH.md). The metadata copy therefore only supports the evidence; the `consentimentos` row is still the primary proof. A backfill or sweep job was not added.

### WR-03: The frontend and backend policy versions are synced by hand, with no automated check

**Files modified:** `backend/tests/test_politicas_versao_sync.py` (new file)
**Commit:** 43ca6f7
**Applied fix:** Added a new pytest that parses `POLITICAS_VERSAO` from `frontend/src/lib/loja.ts` and asserts it is in `POLITICAS_VERSOES_ACEITAS`. CI checks out the full repo, so the test runs there. It skips only when `frontend/` is missing, for example in a backend-only image. To confirm it catches drift, I temporarily changed the frontend version: the test failed, and I restored the file.

## Skipped Issues

### WR-04: Consent records are cascade-deleted with the account, destroying the evidence of consent

**File:** `supabase/migrations/20261217000000_consentimento_politicas.sql:15`
**Reason:** This needs a legal/product decision, not a code fix. `ON DELETE CASCADE` was a deliberate, documented choice: see the migration header, 12-02-PLAN.md and 12-RESEARCH.md ("consistent with erasure"). The published privacy policy (§7) also says the account is deleted on request. Keeping consent rows means updating the policy text and deciding which identifier to keep. With `SET NULL` and nothing else, a row holds only a version and a timestamp, which proves nothing about who consented. If keeping the evidence is chosen, the change has to go in a new dated migration, because this one is already applied in production. Record the decision in an ADR.
**Original issue:** `ON DELETE CASCADE` on `consentimentos.user_id` means `DELETE /auth/meus-dados` erases every signup consent record for that user, so the store cannot later show which terms were accepted.

---

_Fixed: 2026-12-17T20:07:07Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
