---
phase: 10-production-deploy
plan: 06
subsystem: database
tags: [supabase-cli, migrations, cleanup, backup]
requires: [10-05]
provides:
  - "Prod CLI migration history = repo: 20261010000000 in Local and Remote, db push up to date (DEPLOY-04)"
  - "scripts/sql/limpeza_dados_teste.sql, rehearsed on local fixtures"
affects: [10-10, 16]
key-files:
  created:
    - scripts/sql/limpeza_dados_teste.sql
  modified:
    - docs/DEPLOY.md
    - backend/.env.example
decisions:
  - "CLI auth via SUPABASE_ACCESS_TOKEN env var: interactive `supabase login` hung in Fernando's terminal"
  - "D-15 revised: no password manager (KeePassXC file lost in a laptop change); lost secrets are regenerated in each service's dashboard; only the backup passphrase must be kept, on paper"
  - "Task 3 (backup restore test + prod cleanup) deferred to launch / Phase 16: the 2026-10-10 backups are unreadable (passphrase lost) and no destructive cleanup runs without a readable backup"
  - "No Local Supabase for the restore test (Fernando's request); when resumed, verify the new backup with `gpg -d … | pg_restore --list` instead of a local restore"
metrics:
  completed: 2026-10-24
status: partial
---

# Phase 10 Plan 06: CLI migration history on prod and test-data cleanup Summary

**Production's Supabase CLI history now matches the repo (schema push gate passed); the cleanup script is ready, but the cleanup itself waits for a new backup at launch.**

## Tasks

1. **[BLOCKING] Baseline marked applied on prod. DONE.** `supabase/migrations` holds only `20261010000000_baseline.sql`. Fernando authenticated with an access token, ran `link --project-ref pcpugcgefyrbybvgngmv` ("Finished supabase link"), `migration repair --status applied 20261010000000`, then:

   ```
   Local            | Remote           | Time (UTC)
   ------------------|------------------|---------------------
   20261010000000   | 20261010000000   | 2026-10-10 00:00:00
   ```

   `db push` → "Remote database is up to date." `supabase/.temp/project-ref` exists and is gitignored.
2. **Cleanup script. DONE** (`a0101a3`). Rehearsed on Local Supabase fixtures: aborts without or with the wrong `admin_email`; conferência shows 0 orders/payments/webhooks/audit, only the admin left; a new session still sees the fixtures (automatic rollback).
3. **Restore test + prod cleanup. DEFERRED.** The passphrase for `backups/viapiana_2026-10-10_*.dump.gpg` was only in KeePassXC, which was lost, so those files can't be opened. Fernando will take a new backup at launch. The cleanup runs after that, following steps 3–6 of the plan (prod dry run, real run with `COMMIT;`, orphan avatars), with step 1 replaced by `gpg -d <new>.dump.gpg | pg_restore --list`.

## Deviations

- `supabase login` hung (browser verification code, no output); switched to `SUPABASE_ACCESS_TOKEN` loaded with fish `read`. The first `read -s` attempts left the variable empty; it worked on retry.
- D-15 changed mid-plan (`c83bce1`): docs/DEPLOY.md "Segredos" now lists where to regenerate each secret; `.env.example` and 10-CONTEXT.md updated.

## Open items

- Prod still holds test orders/users (D-13/D-14 not met yet) → Phase 16 / launch.
- The two old `.dump.gpg` files are unreadable; they can be deleted.

## Self-Check: PARTIAL

- `test "$(ls supabase/migrations)" = "20261010000000_baseline.sql" && test -f supabase/.temp/project-ref` passes
- Migration list Local == Remote and db push up to date (pasted above)
- Post-cleanup counts: not available (Task 3 deferred)
