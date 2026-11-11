# Phase 11: Payments Go-Live - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md. This log preserves the alternatives considered.

**Date:** 2026-11-10
**Phase:** 11-Payments Go-Live
**Areas discussed:** MP account & credentials, Payment rules

---

## MP account & credentials

| Option | Description | Selected |
|--------|-------------|----------|
| Carolina's account | Money goes straight to the owner; exception to D-06 | ✓ |
| Fernando's account for now | Faster, but needs a credential/webhook swap later | |
| New business account (CNPJ) | Dedicated MP account under the CNPJ | |

| Option | Description | Selected |
|--------|-------------|----------|
| Straight to production | Low-value real purchases validate it; matches D-09 | ✓ |
| Test credentials first | Extra round of config + redeploy | |

| Option | Description | Selected |
|--------|-------------|----------|
| Fernando, with her login | Fernando operates Carolina's MP panel | ✓ |
| Carolina, guided | She follows the runbook and sends the credentials | |
| Collaborator access | Add Fernando as collaborator | |

| Option | Description | Selected |
|--------|-------------|----------|
| Render URL now | Update in Phase 14; secret unchanged | ✓ |
| Wait for the domain | Pull api subdomain DNS forward | |

---

## Payment rules

| Option | Description | Selected |
|--------|-------------|----------|
| 24h | Matches roadmap/DEPLOY.md | |
| 1h (current code) | Frees stock fast; pending PIX/boleto still skip expiry | ✓ |
| Other window | | |

| Option | Description | Selected |
|--------|-------------|----------|
| Up to 3x | | |
| 12x (current) | | ✓ |
| You decide | | |

| Option | Description | Selected |
|--------|-------------|----------|
| Customer (MP default) | Buyer pays interest | ✓ |
| Store absorbs | Interest-free installments | |

**Methods at launch:** question asked twice, came back empty both times; set to PIX + card + boleto per PAY-03.

**Roadmap/DEPLOY.md "24h" text:** user chose to correct it to 1h.

---

## Claude's Discretion

- How the test purchases reach the frontend while the site is offline (workers.dev off until Phase 14). Not discussed.
- Test purchase details (which purchases, refunds, test-order cleanup). Not discussed.
- How to verify webhook signature rejection/idempotency in production.

## Deferred Ideas

- Webhook URL to the api subdomain (Phase 14); WhatsApp fallback removal (Phase 12); prod test-order cleanup (Phase 16).
