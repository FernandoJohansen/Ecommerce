---
phase: CV-10-production-deploy
verified: 2026-10-24T23:30:00Z
status: human_needed
score: 3/4 roadmap success criteria verified (SC2 unverifiable live; deferred)
overrides_applied: 0
gaps: []
deferred:
  - truth: "SC2: workers.dev site loads catalog, login works, checkout ends in WhatsApp message"
    addressed_in: "Phase 14 (Cloudflare Access + UI pass)"
    evidence: "10-08 Task 3 deferred by user; workers.dev disabled on purpose (Zero Trust payment method declined)"
  - truth: "Backup restore test + prod test-data cleanup (10-06 Task 3)"
    addressed_in: "Phase 16"
    evidence: "Deferred by user; old backups unreadable (passphrase lost)"
human_verification:
  - test: "Open the frontend URL (workers.dev or its replacement), load the catalog, log in, run checkout through to the WhatsApp message"
    expected: "Catalog renders from prod API; login succeeds; checkout opens the WhatsApp fallback with the order text"
    why_human: "workers.dev URL is disabled on purpose, so this cannot be checked live. Roadmap SC2 and the user-visible half of DEPLOY-02 depend on it."
  - test: "Restore a current prod backup into a scratch DB and run the test-data cleanup (scripts/sql/limpeza_dados_teste.sql)"
    expected: "Restore succeeds; prod has no test data"
    why_human: "Needs credentials and a decision; deferred to Phase 16"
---

# Phase 10: Production Deploy Verification Report

**Phase Goal:** Backend and frontend run in production on their default URLs with the WhatsApp fallback flow working.
**Status:** human_needed. No code gap was found, but the second half of the goal (frontend and WhatsApp flow) has not been seen working live.
**Re-verification:** No (initial)

## Success Criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | Backend `/` returns ok; `/api/produtos` returns catalog | VERIFIED | I ran `scripts/smoke.sh https://ecommerce-vdmm.onrender.com`. Output: GET / ok, /health/db ok, /api/produtos non-empty, security headers present, CORS denies unknown origin, `smoke OK`. |
| 2 | workers.dev loads catalog, login works, checkout ends in WhatsApp | UNCERTAIN (human_needed) | The workers.dev URL is disabled on purpose, so I could not test it. The Deploy Frontend run succeeded (so the Worker was published), but no live UI or WhatsApp checkout has been observed. Not marked passed. |
| 3 | CI green on main; frontend auto-deploys on push | VERIFIED | `gh run list`: CI 40141291699 push success; Deploy Frontend 40141321402 `workflow_run` success. `.github/workflows/deploy-frontend.yml` has the `workflow_run` trigger on CI for branch main, gated on conclusion success and event push, with `workflow_dispatch` kept. |
| 4 | Prod DB has all migrations applied | VERIFIED (by SUMMARY evidence plus repo state) | `backend/migrations/` is gone. `supabase/migrations/20261010000000_baseline.sql` exists and `supabase/legacy-migrations/` holds the archive. The baseline applied on prod is claimed in the 10-04/10-05 SUMMARYs. I could not query prod and did not read backend/.env. The `/health/db` smoke check passes. |

## Requirements Coverage

All five IDs (DEPLOY-01 to DEPLOY-05) appear in plan frontmatter and in REQUIREMENTS.md. None are orphaned. REQUIREMENTS.md still shows them as Pending, so the checkboxes need updating.

| ID | Status | Evidence |
|----|--------|----------|
| DEPLOY-01 | SATISFIED | Smoke test passes against the Render HTTPS URL. |
| DEPLOY-02 | PARTIAL | The workflow deploys to Cloudflare Workers and runs succeed. A working site is unobserved (SC2). |
| DEPLOY-03 | SATISFIED, with drift | Smoke shows CORS and security headers behaving. The 10-09 SUMMARY reports the real RATE_LIMIT_TRUSTED_PROXY_HOPS value is 3, not the 1 in the requirement text, and says rate limiting was silently off until it was fixed. REQUIREMENTS.md text should be updated. ENVIRONMENT and PAYMENT_TOKEN_SECRET are not directly observable from outside. |
| DEPLOY-04 | SATISFIED, indirect | The requirement text names `2026-09-13_mp_pix_constraint.sql`. That file is now folded into the Supabase baseline, and the legacy files are archived. Per the SUMMARYs the baseline is applied on prod. This has not been confirmed by querying prod. |
| DEPLOY-05 | SATISFIED | CI is green and auto-deploy works. It was enabled with the user's waiver of the UI-pass precondition. The requirement says "after first validated deploy", and that validation (SC2) did not happen. This is a process deviation the user accepted knowingly. |

## Anti-Patterns and Review Findings

- **10-REVIEW.md critical:** `backend/app/main.py:120` anonymizes `audit_log` using the column `recurso_id`. I found that string in the code, and the review says the column does not exist. This is a LGPD (Brazilian data-protection law) correctness bug in a backend path. It does not affect any of the four success criteria. It is a WARNING for the phase and should be fixed before real user data accumulates, either in this phase or the next.
- The review also lists 9 warnings, which I did not triage.

## Deferred Items (not counted as passed)

- 10-08 Task 3 (Cloudflare Access plus UI pass) is deferred to Phase 14. This is why SC2 is open.
- 10-06 Task 3 (backup restore test plus prod test-data cleanup) is deferred to Phase 16. The old backups are unreadable.

## Gaps Summary

There is no code-level gap blocking the backend. The status is `human_needed` rather than `passed` because SC2 (the frontend and WhatsApp checkout in production) has not been verified live, and two plan tasks were deliberately deferred. If the user does not intend a live check before the workers.dev URL is re-enabled, SC2 should be formally re-scoped in ROADMAP.md or recorded as an override.

Suggested follow-ups:
1. Update REQUIREMENTS.md statuses and the DEPLOY-03 and DEPLOY-04 wording.
2. Fix the `recurso_id` LGPD bug.

_Verified: 2026-10-24_
_Verifier: Claude (gsd-verifier)_
