---
phase: CV-12-legal-trust-pages
verified: 2026-12-17T00:00:00Z
status: gaps_found
score: 4/4 roadmap criteria verified in code (1 and 4 fully observable only after real seller data); D-02 guard failing
gaps:
  - truth: "Placeholder guard (D-02) can actually enforce real seller data before launch"
    status: failed
    reason: "CR-01: deploy-frontend.yml strips only full-line // comments then greps TODO_CAROLINA; loja.ts line 5 `export const PLACEHOLDER = \"TODO_CAROLINA\"` is code, so the guard fails forever once LOJA_DADOS_OBRIGATORIOS=true, even after data is filled."
    artifacts:
      - path: ".github/workflows/deploy-frontend.yml"
        issue: "Lines 105-108 grep matches the PLACEHOLDER constant definition"
      - path: "frontend/src/lib/loja.ts"
        issue: "Line 5 contains the literal token in code"
    missing:
      - "Build the sentinel without the literal (e.g. 'TODO_' + 'CAROLINA'), or grep for the quoted value only in LOJA fields, or run possuiPlaceholders() in CI"
human_verification:
  - test: "Fill LOJA in frontend/src/lib/loja.ts with real data, deploy, open any page"
    expected: "Footer shows legal name, CNPJ/CPF, email, phone; no TODO_CAROLINA text anywhere"
    why_human: "Real data not yet supplied by Carolina"
  - test: "Click every WhatsApp link (footer, product order, pagamento, pedidos, rastreio, policies, checkout)"
    expected: "Opens wa.me/55... chat with the store with prefilled message"
    why_human: "Needs real number and a browser"
  - test: "Signup and checkout in a browser: submit without ticking consent, then with"
    expected: "Blocked with message without; with consent, account/order created and consent row recorded"
    why_human: "Browser/UI flow, not browser-tested"
  - test: "Visual review of /privacidade, /termos, /trocas-e-devolucoes and footer layout; legal review of text"
    expected: "Readable, accurate (CDC art. 49 7-day withdrawal, LGPD)"
    why_human: "Content/legal quality and visuals"
---

# Phase 12: Legal & Trust Pages Verification Report

**Phase Goal:** The store meets Brazilian e-commerce disclosure rules and customers can reach the seller
**Status:** gaps_found (one tooling gap, CR-01; otherwise code is complete, pending real seller data)
**Re-verification:** No

## Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Footer on every page shows legal name, CNPJ/CPF, email, phone | VERIFIED in code (data pending) | `Footer.tsx` rendered in `__root.tsx:125` on all routes except `/admin`. It renders address, `LOJA.email`, `LOJA.telefone`, WhatsApp, Instagram. Footer.tsx:96 renders `LOJA.razaoSocial`, CNPJ/CPF, email and phone. All values are `TODO_CAROLINA` placeholders, so the footer shows placeholder text until data is supplied (documented launch blocker, D-01/D-02) |
| 2 | Privacy, terms, exchanges pages exist and are linked from footer | VERIFIED | `routes/privacidade.tsx`, `termos.tsx`, `trocas-e-devolucoes.tsx` exist; Footer links to all three |
| 3 | Signup and checkout reference policies before submission | VERIFIED | `cadastro.tsx` (checkbox `aceite-politicas`, links /termos /privacidade, blocks submit, sends `aceite_politicas`+`politicas_versao`); `checkout.tsx` (checkbox, links to termos/trocas/privacidade, validation at L329). Backend `core/politicas.py` validates; `auth.py:125` records consent. 36 backend consent tests pass; migration applied in production (12-09-SUMMARY) |
| 4 | "WhatsApp" mentions open a working wa.me chat | VERIFIED in code / not observable | `WhatsAppLink` + `whatsappLink()` build `https://wa.me/<digits>`; used in footer, payment views, pedidos, rastreio, checkout, policy pages, AtendimentoForm. Remaining plain-text mentions (atendimento.tsx copy, checkout phone label) are not link promises. With placeholder, `whatsapp` digits are empty, so links go to `https://wa.me/` (dead) until real number is set |
| 5 | D-02 placeholder guard works | FAILED | CR-01 confirmed by reading `deploy-frontend.yml:105` and `loja.ts:5` |

`loja.test.ts` 6/6 pass (bun). Backend consent tests 36 pass.

## Requirements Coverage

| Requirement | Plans | Status | Evidence |
|-------------|-------|--------|----------|
| LEGAL-01 | 12-01, 12-05 | SATISFIED in code, data pending | Footer + loja.ts; placeholders |
| LEGAL-02 | 12-04, 12-05 | SATISFIED | privacidade.tsx, footer link |
| LEGAL-03 | 12-04, 12-05 | SATISFIED | termos.tsx, footer link |
| LEGAL-04 | 12-04, 12-05 | SATISFIED | trocas-e-devolucoes.tsx, footer link |
| LEGAL-05 | 12-02, 12-03, 12-06, 12-09 | SATISFIED | signup/checkout consent + backend + migration |
| LEGAL-06 | 12-01, 12-05, 12-06, 12-07, 12-08 | SATISFIED in code, number pending | WhatsAppLink wiring |

All six IDs appear in PLAN frontmatter and REQUIREMENTS.md; none orphaned. REQUIREMENTS.md checkboxes/traceability still show Pending and need updating by the orchestrator.

## Anti-Patterns

| File | Pattern | Severity |
|------|---------|----------|
| `frontend/src/lib/loja.ts` | `TODO_CAROLINA` placeholders (intentional, documented in docs/DEPLOY.md) | Warning (launch blocker, not code gap) |
| `.github/workflows/deploy-frontend.yml:105` | Guard always fails when enabled (CR-01) | Blocker for D-02 |

Other review findings (WR-01..04, e.g. swallowed consent-write failure at `auth.py:125-128`, cascade delete of consent records, manual version sync) remain open per 12-REVIEW.md; not re-evaluated as phase-goal blockers.

## Gaps Summary

Code delivers all four roadmap criteria structurally. Criteria 1 and 4 are only truly met once Carolina's real data replaces the placeholders; until then the live footer and WhatsApp links are placeholders/dead. The one actionable code gap is CR-01: fix the guard so it can pass after data is filled, otherwise enabling it blocks every deploy.

_Verifier: Claude (gsd-verifier)_
