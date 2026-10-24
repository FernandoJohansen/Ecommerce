---
phase: CV-10-production-deploy
fixed_at: 2026-10-24T23:30:39Z
review_path: .planning/phases/CV-10-production-deploy/10-REVIEW.md
iteration: 1
findings_in_scope: 10
fixed: 10
skipped: 0
status: all_fixed
---

# Phase 10: Code Review Fix Report

**Fixed at:** 2026-10-24T23:30:39Z
**Source review:** .planning/phases/CV-10-production-deploy/10-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 10 (1 critical, 9 warnings; Info excluded by fix_scope)
- Fixed: 10
- Skipped: 0

Verification: `pytest tests/ -m "not integration"` gives 91 passed. `ruff check app` is clean. Both workflow YAMLs parse. `wrangler.jsonc` parses, and wrangler 4.112's schema supports `preview_urls`. The SQL migrations were checked by reading only, because no Local Supabase was started.

## Fixed Issues

### CR-01: LGPD audit-log anonymization targets a non-existent column and can never match deleted orders

**Files modified:** `backend/app/main.py`, `backend/tests/test_anonimizacao.py` (new)
**Commit:** 675d1f8
**Status:** fixed: requires human verification (logic)
**Applied fix:** New `_anonimizar_audit_log_antigo(supabase, cutoff)`. It sets `detalhes = NULL` on `audit_log` rows where `acao = 'pedido.excluir'`, `created_at < cutoff` and `detalhes IS NOT NULL`. It runs on every pass and no longer depends on `ids_anonimizados`. The tests use a fake Supabase client that records each query. They check three things: the step runs even when no order was anonymized, the filters are correct, and every filtered column is one that `audit_service.registrar_auditoria` writes (so `recurso_id` cannot come back).

### WR-01: Global `Exception` handler 503 lacks CORS and mislabels client errors

**Files modified:** `backend/app/main.py`, `backend/tests/test_health.py`
**Commit:** 4e32cc7
**Status:** fixed: requires human verification (status mapping)
**Applied fix:** The handler is now registered for `postgrest.exceptions.APIError`, so it runs inside `ExceptionMiddleware`, which sits within CORS and SecurityHeaders. Error codes are mapped:
- 22P02 and PGRST116 return 404
- 23505 returns 409
- 23502, 23503, 23514 and 22001 return 400
- everything else returns 503

The DB message never goes into the response. Tests check the 404, 409, 400 and 503 cases, that the CORS header is present, that the message is not leaked, and that a different class named `APIError` is not caught.

### WR-02: Anonymization job not idempotent; partial failure leaves payment PII

**Files modified:** `backend/app/main.py`, `backend/tests/test_anonimizacao.py`
**Commit:** 467eb0b
**Status:** fixed: requires human verification (logic)
**Applied fix:** The job is split into three steps: pedidos, pagamentos and audit_log. Each step has its own try/except, so if one fails the others still run. The pagamentos step works from saved state in the database, not from the IDs of the current run. It selects `pagamentos` with `pedidos!inner(anonymized_at)` where `pedidos.anonymized_at IS NOT NULL` and `detalhes->>email_pagador`/`ip_origem` is not null, in batches of 200. It removes only those two keys. The loop stops on a short batch, or on a batch where nothing was cleaned, so it cannot loop forever. Side effect: orders anonymized by account deletion (`auth.py`) now also get their payment PII cleaned. Before, they never did.

### WR-03: Out-of-order CI completion can deploy an older commit

**Files modified:** `.github/workflows/deploy-frontend.yml`
**Commit:** 3532551
**Applied fix:** New `gate` job that holds the event conditions. For `workflow_run`, it runs `gh api repos/$GITHUB_REPOSITORY/commits/main --jq .sha` (with `GH_TOKEN: github.token`) and compares the result with `workflow_run.head_sha`. If they differ, it outputs `deploy=false`. The `deploy` job has `needs: gate` and only runs when `deploy == 'true'`, so a stale commit is skipped and does not show as a failure. Also added `permissions: contents: read` at the top level.

### WR-04: `workflow_dispatch` deploys any branch; deploy secret not environment-scoped

**Files modified:** `.github/workflows/deploy-frontend.yml`, `docs/DEPLOY.md`
**Commit:** 59ac100
**Applied fix:** A manual dispatch is now accepted only when `github.ref == 'refs/heads/main'`. The deploy job has `environment: production`. The runbook (Fase 2, step 1) now says to create the Environment, add the branch rule, and move the secret. **Needs Fernando:** see the follow-ups below.

### WR-05: No `permissions:` block; checkout persists the token

**Files modified:** `.github/workflows/ci.yml`, `.github/workflows/deploy-frontend.yml`
**Commit:** 9816858
**Applied fix:** Top-level `permissions: contents: read` in `ci.yml`. `deploy-frontend.yml` got it in WR-03; this commit adds a comment to it. `persist-credentials: false` is set on all three `actions/checkout` steps.

### WR-06: Cloudflare Access bypass via Worker preview URLs

**Files modified:** `frontend/wrangler.jsonc`, `docs/DEPLOY.md`
**Commit:** 8e14026
**Applied fix:** `wrangler.jsonc` now sets `"workers_dev": true` and `"preview_urls": false` explicitly, with a comment. The DEPLOY.md Access section and the smoke checklist now include a manual check that "Preview URLs" shows **Disabled** in Domains & Routes. `scripts/smoke.sh` has no automated check, because a preview URL needs a version ID.

### WR-07: Baseline default privileges give anon/authenticated EXECUTE on future functions and TRUNCATE on tables

**Files modified:** `supabase/migrations/20261024000000_tighten_grants.sql` (new)
**Commit:** 941b502
**Status:** fixed: requires human verification (privileges; not run against any DB)
**Applied fix:** New forward migration. The baseline is not edited.
- Revokes the default privileges for tables, sequences and functions from anon and authenticated in public.
- Revokes the **global** default `EXECUTE ON FUNCTIONS FROM PUBLIC` for role postgres. A per-schema default can only add privileges, so it cannot remove PUBLIC's EXECUTE.
- Revokes all on existing tables, sequences and functions in public from anon/authenticated (and functions also from PUBLIC).
- Grants SELECT on `produtos` and `aromas` back to anon/authenticated. Their RLS policies still filter to `ativo = true`.
- Re-grants everything to service_role.

Safety check: the backend uses only `SUPABASE_KEY`, which is service_role, for both clients and for the integration tests. The frontend has no supabase-js; it only loads public Storage image URLs, which these grants do not affect. The only policies are the two public-read SELECT policies. The RPCs `ajustar_estoque`, `reservar_estoque_pedido` and `repor_estoque_pedido` are called through service_role, which keeps EXECUTE.

One thing to know: the global revoke from PUBLIC also covers functions that `postgres` creates later in *other* schemas. Supabase's own migrations run as `supabase_admin` and are not affected.

### WR-08: Storage buckets only exist in dev seed

**Files modified:** `supabase/migrations/20261024000001_storage_buckets.sql` (new), `supabase/seed.sql`
**Commit:** a5a584f
**Applied fix:** The `avatars` and `produtos` `INSERT INTO storage.buckets ... ON CONFLICT (id) DO NOTHING` statements moved into a migration. Both buckets stay public. `seed.sql` now has a comment pointing to the migration. On production the migration changes nothing, because the buckets already exist.

### WR-09: Orphan-avatar check always reports 0

**Files modified:** `scripts/sql/limpeza_dados_teste.sql`
**Commit:** b68f796
**Applied fix:** Orphan avatars are now found from the object name with `NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id::text = split_part(o.name, '.', 1))`, instead of from `owner`, which is NULL for service-role uploads. It now lists the orphan object names, so the operator knows what to delete, instead of giving only a count.

## Needs Fernando (production / GitHub settings, not done here)

1. **WR-04:** GitHub → Settings → Environments → create `production`. Set Deployment branches to Selected branches → `main`. Add the `CLOUDFLARE_API_TOKEN` secret there, then delete the repository-level secret. Until then, the repository secret still resolves, so deploys keep working. GitHub creates the environment automatically on the first run, but without the branch rule.
2. **WR-07 / WR-08:** Apply the two new migrations to production with `supabase db push`, without `--include-seed`, after review. Afterwards, check that the site still loads products and that the admin stock and order flows still work.
3. **WR-06:** In the Cloudflare dashboard, check that "Preview URLs" shows Disabled for `viapianastore` after the next deploy.
4. **WR-01 / WR-02 / CR-01 / WR-07:** Check the logic flagged "requires human verification" above.

---

_Fixed: 2026-10-24T23:30:39Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
