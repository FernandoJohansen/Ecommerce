# Phase 12: Legal & Trust Pages - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-11-27
**Phase:** 12-legal-trust-pages
**Areas discussed:** Policy page content, Consent at signup/checkout, WhatsApp links

---

## Policy page content

| Question | Options | Selected |
|----------|---------|----------|
| Who writes the text | Claude drafts / Carolina provides / Template + adapt | Claude drafts ✓ |
| Page organization | 3 separate routes / Single /politicas page | 3 separate routes ✓ |
| Returns coverage | Legal minimum only / Ask Carolina later / Extra exchange window | Legal minimum only ✓ |
| Versioning | Date + version / Date only | Date + version ✓ |

---

## Consent at signup/checkout

| Question | Options | Selected |
|----------|---------|----------|
| Signup | Required checkbox / Passive line | Required checkbox ✓ |
| Checkout | Required checkbox / Passive line / Only at signup | Required checkbox ✓ |
| Store acceptance | Timestamp + version in backend / Frontend only | Timestamp + version ✓ |
| Policy version change | Nothing for now / Prompt on next login | Nothing for now ✓ |

---

## WhatsApp links

| Question | Options | Selected |
|----------|---------|----------|
| Placement | Mentions + footer / Also floating button / Footer only | Mentions + footer ✓ |
| Prefill | Contextual / Plain link | Contextual ✓ |
| Atendimento "Enviar" | Open wa.me with order text / Leave as is | Open wa.me with order text ✓ |
| Number location | Seller config module / Build variable | Seller config module ✓ |

---

## Claude's Discretion

- Seller data area not selected by the user: Claude decided on a single config module with marked placeholders (Carolina's data arrives later; user is coding before December 2026).
- Footer legal-block layout, policy page layout, plan split.

## Deferred Ideas

- Re-accept flow on policy version change
- Floating WhatsApp button
- Extra store exchange window
