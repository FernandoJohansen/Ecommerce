---
phase: 12-legal-trust-pages
plan: 09
subsystem: database
tags: [supabase, migration, production, consent, lgpd]
requires: [12-02, 12-03]
provides: [production schema for policy consent]
affects: [backend deploy order]
key-files:
  created: []
  modified: []
key-decisions:
  - "Pushed 3 pending migrations, not 1: Phase 10 review fixes WR-07 (tighten_grants) and WR-08 (storage_buckets) had never been applied in production; db push applies in order, so they went with the consent migration after user approval"
requirements-completed: [LEGAL-05]
duration: ~25min (incl. project restore)
completed: 2026-12-17
---

# Phase 12 Plan 09: Production consent migration Summary

**Consent schema (pedidos.politicas_* + service-role-only consentimentos) is live in production, together with the two pending Phase 10 hardening migrations.**

## Performance

- **Tasks:** 3/3 (pre-flight, human checkpoint, push + verify)
- **Files modified:** none (database-only plan)

## Accomplishments

- Pre-flight: Supabase CLI login by the user; production project was **paused (INACTIVE)** and production `/health/db` returned 503. User restored the project in the dashboard; status went COMING_UP → RESTORING → ACTIVE_HEALTHY and `/health/db` returned 200.
- Dry run listed 3 pending migrations: `20261024000000_tighten_grants`, `20261024000001_storage_buckets`, `20261217000000_consentimento_politicas`. Presented to the user with risk notes; user replied "push".
- `supabase db push` applied all three. `migration list`: Local == Remote for 20261010000000, 20261024000000, 20261024000001, 20261217000000.
- Production checks (`supabase db query --linked`):
  - `pedidos` has `politicas_aceitas_em` and `politicas_versao` → cols = 2
  - `consentimentos` RLS → true
  - anon/authenticated SELECT on `consentimentos` → false; service_role INSERT → true
  - anon SELECT on `produtos` → true (storefront read kept); anon SELECT on `pedidos` → false (tighten_grants applied)
- Production API after push: `/health/db` 200, `/api/produtos` 200 with catalog.

## Deviations from Plan

**1. [Rule 4 - scope, user-approved] Two extra migrations pushed**
- **Found during:** Task 1 dry run
- **Issue:** Plan expected exactly one pending migration; WR-07/WR-08 migrations from the Phase 10 review fix were never pushed to production.
- **Resolution:** `db push` cannot skip earlier migrations (marking them applied via `migration repair` would be wrong). Presented all three to the user at the checkpoint; user approved "push".

**2. Production Supabase project was paused**
- Free-tier pause despite the UptimeRobot `/health/db` monitor. Production DB was down until the user restored it. Follow-up for Phase 16 (OPS-03): confirm the monitor actually alerts and keeps the project active.

## Next

- Phase-12 backend commits may now be pushed to origin (Render deploys after CI). The frontend (12-06) sends the consent fields the backend now requires, so frontend and backend should go out together.
