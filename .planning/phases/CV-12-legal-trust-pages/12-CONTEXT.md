# Phase 12: Legal & Trust Pages - Context

**Gathered:** 2026-11-27
**Status:** Ready for planning

<domain>
## Phase Boundary

Make the store compliant with Brazilian e-commerce disclosure rules (Decreto 7.962/2013, LGPD, CDC art. 49) and make it possible to reach the seller. This phase delivers:
- the seller's identity in the footer of every page (legal name, CNPJ/CPF, email, phone): LEGAL-01
- three policy pages linked from the footer (privacy, terms, exchanges/returns): LEGAL-02, LEGAL-03, LEGAL-04
- required consent at signup and checkout, recorded in the backend: LEGAL-05
- working `wa.me` links wherever the site promises WhatsApp: LEGAL-06

Context: the user is doing all the code before December 2026. Carolina's real data (legal name, CNPJ, email, phone, WhatsApp number) is **not available yet**, so the phase ships with marked placeholders in one place (see D-01).

</domain>

<decisions>
## Implementation Decisions

### Seller data (Claude's discretion; the user did not pick this area)
- **D-01:** All seller identity data (legal name, CNPJ/CPF, email, phone, WhatsApp number in international digits format, address) lives in **one frontend config module** (e.g. `frontend/src/lib/loja.ts`). Values Carolina hasn't supplied are **clearly marked placeholders** (e.g. a `TODO_CAROLINA` value plus a comment). Footer, policy pages and WhatsApp links all read from this module. No value is hardcoded anywhere else.
- **D-02:** The placeholders must be easy to find before launch: add a launch-blocker note to `docs/DEPLOY.md` (or the checklist the project uses) listing the fields to fill in. A CI/build guard that fails on placeholders in production is optional, at the planner's discretion.

### Policy page content
- **D-03:** **Claude drafts all policy text** in pt-BR, based on what the system **actually does** (see code_context): the LGPD rights the backend implements (anonymization/erasure via `auth.py`, the periodic anonymization sweep in `main.py`, CPF/CNPJ masking in `core/lgpd.py`), the data processors (Supabase, Mercado Pago, Melhor Envio, Brevo, Cloudflare/Render hosting), order expiry, payment methods. Carolina (or a lawyer) reviews the text before launch; mark this as a launch-blocker note.
- **D-04:** **Three separate routes:** `/privacidade`, `/termos`, `/trocas-e-devolucoes`. All three are linked from the footer, and signup/checkout link to them directly.
- **D-05:** The returns policy covers the **legal minimum only**: the 7-day right of withdrawal from receipt (CDC art. 49) with a full refund including shipping, and defective products (CDC art. 26: 30 days for non-durable goods). No extra store exchange window.
- **D-06:** Each policy page shows **"Última atualização: dd/mm/aaaa"** and has a **version constant in code** (e.g. `POLITICAS_VERSAO = "2026-12-01"` or a semver) that consent records refer to (D-09).

### Consent at signup/checkout
- **D-07:** **Signup (`/cadastro`)**: a **required checkbox** "Li e aceito os Termos de uso e a Política de privacidade", whose links open the pages (in a new tab, so form state isn't lost). The submit button stays disabled until it is checked.
- **D-08:** **Checkout**: a **required checkbox** for Termos de uso + Política de trocas e devoluções (Política de privacidade may be included too) next to the finalize button. This must cover **guest checkout** too (the `direto` mode in `checkout.tsx` works without login).
- **D-09:** **Acceptance is stored in the backend**: the timestamp and the accepted policy version are saved for the user at signup and for the order at checkout. The API **rejects** signup and order-creation requests without acceptance (validation error), so the checkbox can't be skipped by calling the API directly. Schema changes go through a new migration in `supabase/migrations/`. Where to store user consent (a new table, profile columns, or Supabase auth user_metadata) is the planner's choice.
- **D-10:** **No re-accept flow** when the policy version changes. Existing users aren't prompted. The next checkout records the current version.

### WhatsApp links
- **D-11:** **Placement**: every existing text that promises WhatsApp becomes a `wa.me` link (`rastreio.$pedidoId.tsx`, `pedidos.tsx`, `pagamento.$pedidoId.tsx`, `components/pagamento/pix-view.tsx`, `components/pagamento/comum.tsx`, `checkout.tsx`, `atendimento.tsx`), **plus a WhatsApp entry in the footer's "Contato" column**. **No floating button.**
- **D-12:** **Contextual pre-filled messages**: order pages pre-fill something like "Olá! Sobre o pedido #XXXX..." (with the order id/number), and general links use a short greeting. Build links with one shared helper (e.g. `whatsappLink(mensagem?)`) that URL-encodes the text.
- **D-13:** **Atendimento page**: the page says the order is "enviado direto para o WhatsApp da loja", but today it only shows the shared `CompraProduto` buy controls (checkout/cart). Add an action that **opens `wa.me` with the selected product, size and scent pre-filled** so the page keeps its promise. The existing buy buttons stay.
- **D-14:** The **WhatsApp number lives in the seller config module** (D-01), not a build variable.

### Claude's Discretion
- Layout of the legal block in the footer (e.g. a bottom line "Razão social · CNPJ · email · telefone" vs. a column), within the existing black/white, near-flat design system.
- Page layout and typography of the policy pages (reuse the site's serif headings and the `sobre.tsx` page structure).
- How the planner splits the work into plans (e.g. config + footer + pages / consent backend + frontend / WhatsApp).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope and requirements
- `.planning/ROADMAP.md` § Phase 12: goal, success criteria, "Needs from Carolina"
- `.planning/REQUIREMENTS.md` § Legal & Trust: LEGAL-01..06 (also OPS-05, the LGPD retention policy, which belongs to a later phase; the privacy text must not invent a retention period that contradicts the code)

### LGPD behavior to describe accurately
- `backend/app/core/lgpd.py`: masking and the list of anonymized fields
- `backend/app/api/v1/auth.py` (~line 222): LGPD Art. 18 erasure endpoint
- `backend/app/main.py`: periodic anonymization sweep

### Project conventions
- `CLAUDE.md`: design system (oklch black/white, `.serif`, 0.125rem radius), don't modify `components/ui/`, never edit `routeTree.gen.ts`
- `docs/DEPLOY.md`: where launch-blocker notes for the placeholders go (D-02, D-03)

No external legal specs in the repo. The legal bases are Decreto 7.962/2013, LGPD (Lei 13.709/2018) and CDC (Lei 8.078/1990) art. 26 and art. 49; the researcher should confirm current requirements.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `frontend/src/components/Footer.tsx`: three-column footer (brand / Navegação / Contato) plus a bottom bar. Add the policy links, the legal identity block and the WhatsApp entry here.
- `frontend/src/routes/sobre.tsx`: a static content page to use as the pattern for the three policy routes.
- `frontend/src/components/ui/checkbox.tsx` (shadcn, exists): use it as is for the consent checkboxes.
- `frontend/src/components/CompraProduto.tsx`: shared product/size/scent selection; the atendimento WhatsApp action (D-13) can read the same selection.

### Established Patterns
- File-based TanStack routes; new routes appear in `routeTree.gen.ts` automatically.
- Backend: pydantic schemas in `backend/app/schemas/`, raw Supabase queries in `repositories/`, migrations in `supabase/migrations/` (timestamped `YYYYMMDDHHMMSS_name.sql`).
- Users are Supabase auth users (`supabase_auth` in `auth.py`).

### Integration Points
- `frontend/src/routes/cadastro.tsx` `handleSubmit` → backend signup in `backend/app/api/v1/auth.py`: add the consent field and its validation.
- `frontend/src/routes/checkout.tsx` order creation (both logged-in and `direto`/guest paths) → `backend/app/services/order_service.py` / order schema in `backend/app/schemas/order.py`: add consent to the request and store it on `pedidos`.
- WhatsApp mentions currently exist as plain text only. There is **no** `wa.me` link and no number configured anywhere in the codebase.

</code_context>

<specifics>
## Specific Ideas

- Checkbox wording: "Li e aceito os Termos de uso e a Política de privacidade" (signup).
- Order-page WhatsApp prefill: "Olá! Sobre o pedido #XXXX..."
- Stale copy on `atendimento.tsx` ("enviado direto para o WhatsApp da loja") must become true (D-13), not be rewritten away.

</specifics>

<deferred>
## Deferred Ideas

- Re-accept flow when the policy version changes (prompt on next login): not now (D-10).
- Floating WhatsApp button on every page: rejected for now (D-11).
- Extra store exchange window beyond the legal minimum: rejected for now (D-05).
- The LGPD data-retention policy decision (OPS-05) stays in its own requirement/phase.

</deferred>

---

*Phase: 12-legal-trust-pages*
*Context gathered: 2026-11-27*
