---
phase: 15
slug: qa-seo-polish
status: complete
nyquist_compliant: true
wave_0_complete: true
created: 2026-12-17
---

# Phase 15 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | bun test (bun:test) |
| **Config file** | none (bun defaults); CI step in `.github/workflows/ci.yml` |
| **Quick run command** | `cd frontend && bun test src/lib` |
| **Full suite command** | `cd frontend && bun test && bun run lint && bun run build` |
| **Estimated runtime** | ~90 seconds (build dominates) |

---

## Sampling Rate

- **After every task commit:** Run `cd frontend && bun test src/lib`
- **After every plan wave:** Run `cd frontend && bun test && bun run lint && bun run build`
- **Before `/gsd:verify-work`:** Full suite green, overflow script clean, Lighthouse a11y ≥ 90 and LCP < 2.5 s on a production-like build
- **Max feedback latency:** 10 seconds (unit), 120 seconds (full)

---

## Per-Task Verification Map

Filled by the planner/executor per task (see each PLAN.md `<verify>` blocks).

| Requirement | Behavior | Test Type | Automated Command | File Exists |
|-------------|----------|-----------|-------------------|-------------|
| QA-02 | `paginaMeta` emits title/desc/canonical/og:url; `noindex` for private | unit | `bun test src/lib/seo.test.ts` | ✅ green |
| QA-02 | Sitemap lists public routes only | unit | `bun test src/lib/seo.test.ts` | ✅ green |
| QA-02 | SSR HTML has noindex on private routes | smoke | curl against built worker (20 routes, 15-08) | ✅ green |
| QA-05 | CSP includes beacon hosts only when token set | unit | `bun test src/lib/csp.test.ts` | ✅ green |
| QA-01 | No horizontal overflow at 360/768/1280 on every route | e2e gate | `bun run qa:overflow` (80/80 OK at 360/412/768/1280) | ✅ green |
| QA-03 | Lighthouse a11y ≥ 90 home | gate | `bun run qa:lighthouse` | ✅ green |
| QA-04 | Lighthouse mobile LCP < 2.5 s home | gate | `bun run qa:lighthouse` | ✅ green |
| QA-04 | srcset helper returns widths | unit | `bun test src/lib` | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `src/lib/csp.ts` + `csp.test.ts`
- [x] `paginaMeta` in `src/lib/seo.ts` + tests
- [x] `frontend/scripts/qa-overflow.ts`
- [x] Image variant generation + srcset helper tests

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Page view visible in Cloudflare Web Analytics | QA-05 | Needs dashboard token created by a human | Create site in CF Web Analytics, set GitHub variable `VITE_CF_ANALYTICS_TOKEN`, deploy, visit site, check dashboard |
| Shared link shows preview | QA-02 | External crawler | Paste URL in WhatsApp / opengraph.xyz |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 120s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending


Results 15-08: a11y 100 on all 10 measured routes; home median LCP 1789 ms (3 runs, was 3082 ms); overflow clean; SEO smoke green on 20 routes. Manual rows (CF analytics dashboard, link preview) remain pending.
