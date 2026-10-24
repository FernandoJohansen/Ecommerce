---
phase: CV-10-production-deploy
reviewed: 2026-10-24T23:15:05Z
depth: standard
files_reviewed: 14
files_reviewed_list:
  - backend/app/main.py
  - backend/.env.example
  - backend/tests/test_health.py
  - docs/DEPLOY.md
  - frontend/wrangler.jsonc
  - .github/workflows/deploy-frontend.yml
  - scripts/smoke.sh
  - scripts/sql/limpeza_dados_teste.sql
  - supabase/config.toml
  - supabase/.gitignore
  - supabase/legacy-migrations/README.md
  - supabase/migrations/20261010000000_baseline.sql
  - supabase/seed.sql
  - backend/schema.sql
findings:
  critical: 1
  warning: 9
  info: 6
  total: 16
status: issues_found
---

# Phase 10: Code Review Report

**Reviewed:** 2026-10-24T23:15:05Z
**Depth:** standard
**Files Reviewed:** 14
**Status:** issues_found

## Narrative Findings (AI reviewer)

## Summary

I reviewed the production-deploy surface: the FastAPI app factory and health endpoints, the CI-gated frontend deploy workflow, the smoke test, the production test-data cleanup script, and the Supabase CLI baseline/seed/config. `ci.yml` was also read for context.

The `workflow_run` gate is correct. `github.event.workflow_run.event == 'push'` together with `conclusion == 'success'` means pull-request CI runs, including runs from forks, can never trigger a deploy. Because `workflow_run` always runs the workflow file from the default branch, a PR cannot change the gate either. So there is no privilege escalation from PR runs. The remaining workflow problems are about ordering, manual dispatch and token scope.

The most serious defect is in the LGPD anonymization job in `main.py`. The audit-log scrub filters on a column that does not exist, and its logic could never match anyway, so personal data in `audit_log` is kept forever. The baseline migration has no RLS gaps: every table has RLS on, and only `produtos`/`aromas` have SELECT policies. It does keep the very broad Supabase default grants, including default EXECUTE on all future functions for `anon`, which is a real risk for the next migration.

## Critical Issues

### CR-01: LGPD audit-log anonymization targets a non-existent column and can never match deleted orders

**File:** `backend/app/main.py:117-121`
**Issue:** There are two independent bugs here:
1. The filter is `.in_("recurso_id", ids_anonimizados)`. `audit_log` has no `recurso_id` column; the baseline (`supabase/migrations/20261010000000_baseline.sql:125-134`) has `alvo_tipo`/`alvo_id`, and `audit_service.registrar_auditoria` writes `alvo_id`. PostgREST returns 42703 and raises `APIError`. `_anonimizar_dados_loop` swallows and logs it. This happens *after* `pedidos` have been stamped with `anonymized_at`, so those orders are never selected again and the step is never retried.
2. Even with the right column, the logic is wrong. `pedido.excluir` entries (which store `nome_cliente`, see `orders.py:72-81`) exist only for orders that were **deleted**. Deleted orders are no longer in `pedidos`, so they can never be in `ids_anonimizados`, which comes from an UPDATE on `pedidos`.

Result: customer names in deletion audit records are kept forever. This breaks the 5-year LGPD retention promise the job exists to enforce.
**Fix:** Anonymize audit records by their own age, not through surviving orders:
```python
supabase.table("audit_log").update({"detalhes": None}) \
    .eq("acao", "pedido.excluir") \
    .lt("created_at", cutoff) \
    .not_.is_("detalhes", "null") \
    .execute()
```
Run this step on every pass, independent of `ids_anonimizados`. Add a unit test that asserts the column names against the audit service.

## Warnings

### WR-01: The global `Exception` handler's 503 has no CORS/security headers, and client errors are mislabelled as outages

**File:** `backend/app/main.py:172-179`
**Issue:** Starlette installs an `Exception` handler in `ServerErrorMiddleware`, which sits *outside* `SecurityHeadersMiddleware` and `CORSMiddleware`. The 503 it returns has no `Access-Control-Allow-Origin`, so the browser blocks the response and the frontend sees an opaque network error instead of the message. Starlette also re-raises the exception after sending the response, so every hit still logs a full traceback. Three more problems:
- Every PostgREST error maps to 503 "service unavailable". That includes malformed UUIDs (22P02) and constraint violations (23505/23514), which are client errors. The status is misleading for clients and any retry logic.
- `type(exc).__name__ == "APIError"` matches any class with that name from any library.
**Fix:** Register the handler for the concrete class, so it goes through `ExceptionMiddleware` (inside CORS), and map by code:
```python
from postgrest.exceptions import APIError

@app.exception_handler(APIError)
async def _supabase_api_error_handler(request: Request, exc: APIError) -> JSONResponse:
    if exc.code in ("22P02",):
        return JSONResponse(status_code=404, content={"detail": "Não encontrado"})
    logger.warning(...)
    return JSONResponse(status_code=503, content={"detail": "Serviço temporariamente indisponível"})
```

### WR-02: The anonymization job is not idempotent; a partial failure leaves payment PII behind

**File:** `backend/app/main.py:88-115`
**Issue:** The `pedidos` UPDATE sets `anonymized_at` first. Cleaning `pagamentos.detalhes` relies on the `ids_anonimizados` list from that same run. If anything after the UPDATE fails, those orders are never reprocessed: a transient PostgREST error, a URL-length failure on a large `.in_()` list on the first run, or CR-01's guaranteed error. `email_pagador`/`ip_origem` then stay in `pagamentos` forever.
**Fix:** Derive the payment cleanup from persistent state, not from the run's IDs. For example, select pagamentos joined to pedidos where `anonymized_at IS NOT NULL` and `detalhes ? 'email_pagador' OR detalhes ? 'ip_origem'` (an RPC or a filtered select), in batches. Or do the whole thing in one SQL function inside a transaction.

### WR-03: Out-of-order CI completion can deploy an older commit over a newer one

**File:** `.github/workflows/deploy-frontend.yml:13-15, 27`
**Issue:** `workflow_run` fires when each CI run *completes*, not in push order. Suppose commits A then B are pushed and CI for B finishes first. B deploys, then A deploys over it, and production silently rolls back. `cancel-in-progress: false` does not help, and GitHub keeps only the latest *pending* run per group, which can make this worse.
**Fix:** Before building, skip if the tested SHA is no longer the tip of `main`:
```yaml
      - name: Skip stale commit
        if: github.event_name == 'workflow_run'
        run: |
          git fetch --depth=1 origin main
          if [ "$(git rev-parse FETCH_HEAD)" != "${{ github.event.workflow_run.head_sha }}" ]; then
            echo "Newer commit on main; skipping"; exit 1
          fi
```
(or set `cancel-in-progress: true` and add the tip check).

### WR-04: `workflow_dispatch` deploys any branch to production; the deploy secret is not scoped to an environment

**File:** `.github/workflows/deploy-frontend.yml:6-7, 18, 27, 51`
**Issue:** The job condition accepts any `workflow_dispatch`. Without `workflow_run`, `ref` falls back to `github.sha`, which is the head of whatever branch was picked in the "Run workflow" dropdown. Untested, unreviewed branch code can be pushed to production, and CI is skipped. `CLOUDFLARE_API_TOKEN` is also a plain repository secret. Any push-triggered workflow on any branch, written by any collaborator, can reference it. No PR run can, but this is a wider blast radius than needed.
**Fix:** Add `github.ref == 'refs/heads/main'` to the dispatch branch of the `if:`. Move the token into a GitHub Environment `production` with a deployment-branch rule of `main` only, and set `environment: production` on the job.

### WR-05: No `permissions:` block, so the GITHUB_TOKEN gets the repository default (possibly write-all) next to third-party install scripts

**File:** `.github/workflows/deploy-frontend.yml` (whole file; also `.github/workflows/ci.yml`)
**Issue:** `actions/checkout` persists the GITHUB_TOKEN in `.git/config`, and `bun install` runs dependency lifecycle scripts. The workflow needs only read access.
**Fix:** Add `permissions: { contents: read }` at the top level of both workflows. Set `persist-credentials: false` on checkout.

### WR-06: The Cloudflare Access gate can be bypassed through Worker preview URLs

**File:** `frontend/wrangler.jsonc:1-8`, `docs/DEPLOY.md:143-150`
**Issue:** The site is meant to stay private (D-10/D-16) because the checkout still ends in the WhatsApp fallback, which "nunca pode chegar a clientes". Access is enabled only on the `workers.dev` route. Workers also serve per-version/alias **preview URLs**, which have a separate Access toggle. The config does not set `preview_urls`, and the runbook does not mention it. If preview URLs are on, the app is publicly reachable without the gate.
**Fix:** Set `"preview_urls": false` (and `"workers_dev": true`) explicitly in `wrangler.jsonc`. Add a runbook and smoke step that confirms that preview URLs are disabled or Access-protected.

### WR-07: The baseline keeps default privileges that give `anon`/`authenticated` EXECUTE on every future function, plus TRUNCATE on every table

**File:** `supabase/migrations/20261010000000_baseline.sql:482-563`
**Issue:** RLS is enabled on all tables, so row access is denied today. Two grants still matter:
- `ALTER DEFAULT PRIVILEGES ... GRANT ALL ON FUNCTIONS TO "anon"/"authenticated"` (550-553). Postgres also grants EXECUTE to PUBLIC by default. Any function created by a future `supabase migration new` is callable by anyone through `/rest/v1/rpc/<fn>` with the anon key, unless the author remembers a REVOKE. The three stock functions needed exactly such a manual revoke (467-478, 576-578). If one is forgotten on a `SECURITY DEFINER` function, RLS is fully bypassed.
- `anon` holds `TRUNCATE` (and `TRIGGER`/`REFERENCES`) on all tables, including `pedidos`, `pagamentos`, `user_roles` and `audit_log`. TRUNCATE is not subject to RLS. PostgREST cannot reach it today, but nothing here should be granted to `anon`.
**Fix:** In a new forward migration (the baseline stays unedited):
```sql
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
GRANT SELECT ON public.produtos, public.aromas TO anon, authenticated;
```
Apply it to production with `db push`.

### WR-08: Storage buckets exist only in the dev seed, so migrations alone cannot rebuild the schema

**File:** `supabase/seed.sql:5-15`, `supabase/migrations/20261010000000_baseline.sql`
**Issue:** The `avatars` and `produtos` buckets are created only in `seed.sql`, which must never run in production. A new or restored project built from `supabase/migrations/` (the documented source of truth and DR path) gets no buckets, and avatar/product image uploads fail at runtime.
**Fix:** Move the two `INSERT INTO storage.buckets ... ON CONFLICT DO NOTHING` statements into a migration, or declare them under `[storage.buckets.avatars]`/`[storage.buckets.produtos]` in `config.toml` for local use plus a migration for remote.

### WR-09: The orphan-avatar check in the cleanup script always reports 0, so avatar PII is silently left behind

**File:** `scripts/sql/limpeza_dados_teste.sql:103-106`
**Issue:** Avatars are uploaded by the backend with the service-role client (`backend/app/api/v1/auth.py:183-186`), so `storage.objects.owner` is NULL. `NULL NOT IN (...)` evaluates to NULL, so no row is ever counted. The operator sees `avatares_orfaos = 0` and skips the LGPD cleanup of deleted test users' photos. The object path is `{user_id}.{ext}`.
**Fix:**
```sql
SELECT count(*) AS avatares_orfaos
FROM storage.objects o
WHERE o.bucket_id = 'avatars'
  AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id::text = split_part(o.name, '.', 1));
```

## Info

### IN-01: Stock functions have a mutable `search_path`

**File:** `supabase/migrations/20261010000000_baseline.sql:31-106`
**Issue:** `ajustar_estoque`, `repor_estoque_pedido` and `reservar_estoque_pedido` refer to `produtos` unqualified and set no `search_path`. The Supabase linter flags this (`function_search_path_mutable`). The risk is low because they are SECURITY INVOKER and service-role-only.
**Fix:** In a new migration, `ALTER FUNCTION public.ajustar_estoque(text, integer) SET search_path = public;` (same for the other two).

### IN-02: Smoke test: the negative CORS check passes when the request fails, and the origin regex is unescaped

**File:** `scripts/smoke.sh:88-93, 99-104`
**Issue:** If the HEAD request fails or times out, `headers` returns empty and check 5 prints `OK: CORS nega origem desconhecida`. Also, `$ORIGIN` is used as a regex in `grep`, so its `.` characters match any character. Both are minor, because check 1 would already fail if the API were down.
**Fix:** Before asserting the absence of ACAO, require a non-empty status line. Compare the origin with `grep -qiF "access-control-allow-origin: $ORIGIN"` plus an exact-line check.

### IN-03: The Cloudflare Access service-token secret is passed on the curl command line

**File:** `scripts/smoke.sh:109-111`
**Issue:** `-H "CF-Access-Client-Secret: ..."` shows up in `ps` and `/proc/*/cmdline` for other local users while the script runs.
**Fix:** Pass the headers through a file or stdin: `curl -H @<(printf 'CF-Access-Client-Secret: %s\n' "$CF_ACCESS_CLIENT_SECRET")`.

### IN-04: `backend/schema.sql` still tells readers to run it in the SQL Editor

**File:** `backend/schema.sql:1-2`
**Issue:** Line 1 marks the file as historical, but line 2 still says "Run this in the Supabase SQL Editor to set up the schema." Its constraints and grants differ from production; for example, `pagamentos_identificador_psp` at lines 106-108 differs from baseline line 187. Running it would create drift.
**Fix:** Delete line 2, or remove the file and point to `supabase/migrations/`.

### IN-05: Docs disagree on the webhook-signature posture

**File:** `backend/.env.example:48-50`, `docs/DEPLOY.md:167-169`
**Issue:** `.env.example` calls `MERCADO_PAGO_WEBHOOK_SECRET` "Opcional", while also saying that production is fail-closed with a default of `true`. DEPLOY.md step 4 says "sem o secret configurado deixe `false`", which reads as telling the operator to turn signature checks off in production.
**Fix:** State a single rule: in production the secret is required and `WEBHOOK_REQUIRE_SIGNATURE` stays `true`; `false` is for sandbox only.

### IN-06: Actions pinned by tag, and wrangler resolved only as a transitive dependency

**File:** `.github/workflows/deploy-frontend.yml:22, 26, 49`
**Issue:** `actions/checkout@v4` and `oven-sh/setup-bun@v2` (third-party) are mutable tags in a job that holds the Cloudflare token. `bunx wrangler deploy` depends on wrangler being pulled in transitively by `@cloudflare/vite-plugin`, and it is not a direct devDependency. If the plugin stops depending on it, `bunx` fetches the latest wrangler from npm at deploy time.
**Fix:** Pin actions to commit SHAs, and add `wrangler` as an exact-version devDependency.

---

_Reviewed: 2026-10-24T23:15:05Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
