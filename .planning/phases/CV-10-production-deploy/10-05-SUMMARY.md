---
phase: 10-production-deploy
plan: 05
subsystem: database
tags: [supabase, migrations, baseline, seed, local-dev]
requires: [10-01, 10-04]
provides:
  - "Prod schema gap closed: 2026-09-13_mp_pix_constraint applied (PIX via Mercado Pago no longer violates the CHECK)"
  - "supabase/migrations/20261010000000_baseline.sql reproduces prod public schema exactly on a fresh DB"
  - "supabase/seed.sql (local only), legacy migrations archived in supabase/legacy-migrations/"
  - "backend/.env points at Local Supabase; integration tests and smoke pass locally"
affects: [10-06]
key-files:
  created:
    - supabase/migrations/20261010000000_baseline.sql
    - supabase/seed.sql
    - supabase/legacy-migrations/README.md
  modified:
    - backend/schema.sql
    - backend/.env.example
    - docs/issues.md
decisions:
  - "Baseline keeps the dump body as-is (no lines stripped) and appends explicit REVOKEs: on a fresh DB, Supabase default privileges grant ALL to anon/authenticated, and the dump does not emit the revokes that prod has"
  - "seed.sql schema-qualifies produtos/aromas because the baseline sets search_path to '' for the session"
metrics:
  completed: 2026-10-11
---

# Phase 10 Plan 05: Baseline, seed and Local Supabase Summary

**Prod now has every legacy migration applied, and one CLI baseline migration rebuilds that exact schema locally (normalized diff empty).**

## Tasks

1. **Gap fix on prod** (human-action, no commit). Fernando ran `backups/schema/gap_fix.sql` with psql: `BEGIN / ALTER TABLE ×3 / COMMIT`. Fresh dump `backups/schema/prod_schema.sql` (newer than gap_fix.sql) shows `CHECK (txid IS NOT NULL OR mp_payment_id IS NOT NULL)` and `status DEFAULT 'pending'`. All 11 D-24 checks now PRESENT; the remaining prod-vs-replay diff is column order and the replay-only `pedidos.cpf` (both accepted in 10-04).
2. **Baseline + seed + archive** (`fc26204`). `db reset` → `Finished supabase db reset`; `diff -u backups/schema/prod.norm.sql backups/schema/local_baseline.norm.sql` → empty. Seed: produtos 8, aromas 11, storage.buckets 2. Baseline: 0 `INSERT INTO`, 9 `REVOKE`, 2 `CREATE POLICY`, no psql meta-commands. 18 files + README in `supabase/legacy-migrations/`; `backend/migrations/` gone; `backend/schema.sql` starts with the `HISTÓRICO` header.
3. **Local .env + tests** (`f16483d`). `backend/.env` created (it did not exist, per 10-03) with `SUPABASE_URL=http://127.0.0.1:54321`, local SERVICE_ROLE_KEY, `ALLOWED_ORIGINS=http://localhost:8080`, `ENVIRONMENT=development`, `ENABLE_API_DOCS=true`; still gitignored. `uv run pytest tests/integration` → **14 passed, 0 skipped**. `scripts/smoke.sh http://127.0.0.1:8000` → all 6 checks OK, `smoke OK`.

## Deviations

- **Explicit REVOKEs appended to the baseline.** The first reset gave a diff where local had extra grants (anon/authenticated EXECUTE on the 3 stock functions, authenticated on pedidos/pedido_itens, anon INSERT on pedidos). That is Supabase's default privileges on a fresh DB; prod had them revoked by the legacy RLS hardening. Added 6 REVOKE statements with a Portuguese comment. Prod is unaffected (10-06 only marks the baseline as applied).
- **Seed tables schema-qualified** (`public.produtos`, `public.aromas`) after the first reset failed with `relation "produtos" does not exist`.
- **Fish shell / Docker:** Fernando's shell is fish (`read -s -P … -x`); the Supabase CLI needed the password percent-encoded in the URL (psql accepted it raw); Docker commands still need `newgrp docker`. One `db reset` failed with a health-check timeout (slow 32 s checkpoint); the retry passed.
- **backend/.env written by Fernando** via a scratchpad script: the secret-read guard hook blocks agent commands touching `backend/.env`, so the plan's grep checks on that file were not run by the agent. The file's content comes entirely from the script.

## Self-Check: PASSED

- `ls supabase/migrations/` → `20261010000000_baseline.sql`
- `ls supabase/legacy-migrations/*.sql | wc -l` → 18; `test ! -d backend/migrations`
- `test backups/schema/prod_schema.sql -nt backups/schema/gap_fix.sql` → true
- Commits `fc26204`, `f16483d` exist
