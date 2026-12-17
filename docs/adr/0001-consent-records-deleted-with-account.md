# Consent records are deleted with the account

**Status:** accepted (2026-12-17)

## Context

Phase 12 records the customer's acceptance of the store policies in two places:

- `pedidos.politicas_versao` and `pedidos.politicas_aceitas_em`, on every order;
- `consentimentos`, one row per signup, with `user_id REFERENCES auth.users(id) ON DELETE CASCADE`
  (`supabase/migrations/20261217000000_consentimento_politicas.sql`). If that insert fails, signup
  writes a fallback copy to the user's `app_metadata`.

The Phase 12 code review (WR-01 in `12-REVIEW.md`) pointed out that deleting the account
(`DELETE /auth/meus-dados`) removes the signup consent rows and the `app_metadata` copy, so no proof
of the signup consent remains.

## Decision

Keep the cascade: consent records from signup are deleted together with the account.

## Reasons

- Privacy policy §7 already tells customers that their account is deleted on request. Keeping the
  rows would mean rewriting that text and bumping `POLITICAS_VERSAO`.
- After deletion there is no account left whose consent needs proving. Orders keep their own
  `politicas_versao` / `politicas_aceitas_em` (anonymized, not deleted), so every purchase still
  shows which policy version was accepted and when.
- A row kept with `user_id` set to `NULL` would hold only a version and a timestamp, which does not
  show who consented. Keeping an identifier (for example a hash of the e-mail) would mean keeping
  personal data the customer asked to erase.

## Consequences

- Nothing proves signup consent for a deleted account. Accepted.
- If a legal review requires keeping signup consent, change the foreign key in a **new** dated
  migration (the current one is applied in production), rewrite privacy policy §7, and supersede
  this ADR.
