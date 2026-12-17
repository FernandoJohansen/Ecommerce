# Phase 12: Legal & Trust Pages - Research

**Researched:** 2026-12-17
**Domain:** Brazilian e-commerce disclosure (Decreto 7.962/2013, LGPD, CDC), static policy pages, consent recording (FastAPI + Supabase), wa.me links
**Confidence:** HIGH on codebase findings, MEDIUM on legal wording (draft text needs human review per D-03)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- D-01: All seller identity data (legal name, CNPJ/CPF, email, phone, WhatsApp number in international digits format, address) lives in ONE frontend config module (e.g. `frontend/src/lib/loja.ts`). Unsupplied values are clearly marked placeholders (e.g. `TODO_CAROLINA` + comment). Footer, policy pages and WhatsApp links all read from it. No value hardcoded elsewhere.
- D-02: Launch-blocker note in `docs/DEPLOY.md` listing fields to fill. CI/build guard against placeholders in production is optional (planner's discretion).
- D-03: Claude drafts all policy text in pt-BR, based on what the system actually does (LGPD rights implemented in `auth.py`, anonymization sweep in `main.py`, masking in `core/lgpd.py`; processors Supabase, Mercado Pago, Melhor Envio, Brevo, Cloudflare/Render; order expiry; payment methods). Carolina/lawyer reviews before launch; mark as launch-blocker note.
- D-04: Three routes: `/privacidade`, `/termos`, `/trocas-e-devolucoes`. Linked from footer; signup/checkout link directly.
- D-05: Returns policy = legal minimum only: 7 days from receipt (CDC art. 49) with full refund incl. shipping; defective products CDC art. 26 (30 days, non-durable goods). No extra store window.
- D-06: Each page shows "Última atualização: dd/mm/aaaa" and a version constant in code (e.g. `POLITICAS_VERSAO`) that consent records refer to.
- D-07: Signup: required checkbox "Li e aceito os Termos de uso e a Política de privacidade", links open in new tab; submit disabled until checked.
- D-08: Checkout: required checkbox for Termos + Política de trocas e devoluções (privacidade may be included) next to finalize button; MUST cover guest (`direto`) checkout.
- D-09: Acceptance stored in backend (timestamp + policy version) for the user at signup and for the order at checkout. API REJECTS signup and order creation without acceptance. Schema change via new migration in `supabase/migrations/`. Where to store user consent (table, profile columns, or auth user_metadata) = planner's choice.
- D-10: No re-accept flow on version change.
- D-11: Every text promising WhatsApp becomes a `wa.me` link (`rastreio.$pedidoId.tsx`, `pedidos.tsx`, `pagamento.$pedidoId.tsx`, `components/pagamento/pix-view.tsx`, `components/pagamento/comum.tsx`, `checkout.tsx`, `atendimento.tsx`) plus a WhatsApp entry in the footer "Contato" column. No floating button.
- D-12: Contextual pre-filled messages ("Olá! Sobre o pedido #XXXX..."); ONE shared helper (e.g. `whatsappLink(mensagem?)`) that URL-encodes.
- D-13: `atendimento.tsx` must actually deliver on "enviado direto para o WhatsApp da loja": add action opening `wa.me` with selected product/size/scent pre-filled; existing buy buttons stay.
- D-14: WhatsApp number lives in the seller config module, not a build variable.

### Claude's Discretion
- Layout of legal block in footer; layout/typography of policy pages (follow `sobre.tsx`); how to split into plans.

### Deferred Ideas (OUT OF SCOPE)
- Re-accept flow on version change; floating WhatsApp button; extra exchange window beyond legal minimum; LGPD retention decision (OPS-05).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| LEGAL-01 | Footer shows legal name, CNPJ/CPF, email, phone | `loja.ts` config; Footer must be on ALL pages (currently only 7 of 18 routes, see Pitfall 1); Decreto art. 2 |
| LEGAL-02 | Privacy page | Draft from real behavior: 5-year anonymization sweep, art. 18 erasure endpoint, processor list |
| LEGAL-03 | Terms page | Static route per `sobre.tsx` pattern |
| LEGAL-04 | Exchanges/returns incl. 7-day withdrawal | CDC art. 49, Decreto art. 5; art. 26 for defects |
| LEGAL-05 | Signup and checkout link/ask acceptance | Backend-enforced consent on 3 write paths (signup, POST /pedidos, POST /carrinho/finalizar) |
| LEGAL-06 | Working wa.me link | Shared `whatsappLink()` helper in `loja.ts`; 8 call sites |
</phase_requirements>

## Summary

Phase 12 is mostly frontend static content plus one small backend change. No new libraries are needed. The existing stack covers everything: TanStack Router file routes for the three pages, shadcn `Checkbox` (already exists) for consent, Pydantic validation for rejection, and a new Supabase migration for storage.

Three codebase facts change how the plan should be shaped. (1) CONTEXT says "Footer on every page", but `Footer` is NOT in `__root.tsx`: each route imports it individually, and 11 routes have none (login, cadastro, checkout, pagamento, rastreio, perfil, produto.$slug, esqueci-senha, redefinir-senha, admin, root). The success criterion needs a structural fix. (2) Order creation has TWO backend entry points that both end in `order_service.criar_pedido`: `POST /pedidos` (guest or logged in, `PedidoCreate`) and `POST /carrinho/finalizar` (logged in, `CartCheckoutRequest`). Both subclass `DadosCliente`, so adding the consent field once on `DadosCliente` covers both. (3) Migrations live in `supabase/migrations/` (CONTEXT is right; there is no `backend/migrations`). Baseline `20261010000000`, then `20261024000000_tighten_grants`, `20261024000001_storage_buckets`. Default privileges now revoke anon/authenticated on new tables, so a new table is service_role only by default; still enable RLS.

**Primary recommendation:** Add `aceite_politicas: bool` + `politicas_versao: str` to `DadosCliente` and `SignupRequest` (reject unless `aceite is True` and version equals server-known current version), store `politicas_aceitas_em`/`politicas_versao` columns on `pedidos`, store signup consent in a new `consentimentos` table written by the backend with service_role; build one `loja.ts` module (seller data, `POLITICAS_VERSAO`, `whatsappLink`); move `<Footer/>` into `__root.tsx` (excluding `/admin`).

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Seller identity + WhatsApp number (config) | Frontend Server (SSR) / client bundle | — | D-01/D-14: frontend module; SSR-rendered so it is in the HTML |
| Policy pages | Frontend Server (SSR) | CDN | Static content routes |
| Footer on all pages | Frontend (root layout) | — | Single place in `__root.tsx` |
| Consent checkbox UI | Browser | — | UX only, not a security control |
| Consent enforcement + recording | API / Backend | Database | Pydantic validation rejects; timestamp set server-side |
| Policy version authority | API / Backend | Frontend | Backend holds the accepted-version constant; frontend sends the version it displayed |
| wa.me link building | Browser/SSR | — | Pure string building with encodeURIComponent |

## Standard Stack

No new dependencies. Use what exists: `@tanstack/react-router`, `@/components/ui/checkbox` (shadcn, do not modify), `Label`, `apiFetch`/`ApiError` from `@/lib/api`, Pydantic v2 (`field_validator`), supabase-py via `app.core.database.supabase`, pytest 8.4.1 + `fastapi.testclient`. [VERIFIED: codebase grep]

**Package Legitimacy Audit:** No external packages installed in this phase. Nothing to audit.

## Architecture Patterns

### Data flow

```
loja.ts (seller data, POLITICAS_VERSAO, whatsappLink())
   |-> Footer (identity block, policy links, WhatsApp)   <- rendered in __root (all routes except /admin)
   |-> /privacidade /termos /trocas-e-devolucoes (read seller data + version + "Última atualização")
   |-> 7 WhatsApp call sites + atendimento.tsx action

cadastro.tsx --checkbox--> POST /auth/signup {.., aceite_politicas, politicas_versao}
      -> SignupRequest validator (reject) -> supabase_auth.sign_up -> insert consentimentos(user_id, versao, aceito_em)

checkout.tsx --checkbox--> POST /pedidos            (guest or logged in) \
                       \-> POST /carrinho/finalizar (logged in)           > DadosCliente validator (reject)
                                                                          -> order_service.criar_pedido(..., politicas_versao)
                                                                          -> pedidos.politicas_aceitas_em / politicas_versao
```

### Recommended structure
```
frontend/src/lib/loja.ts              # LOJA const, POLITICAS_VERSAO, whatsappLink(), placeholder helper
frontend/src/components/Footer.tsx    # extended
frontend/src/components/PoliticaLayout.tsx  # shared page shell (Header + main + Footer-less since root) 
frontend/src/routes/privacidade.tsx, termos.tsx, trocas-e-devolucoes.tsx
backend/app/core/politicas.py         # POLITICAS_VERSAO_ATUAL + validator helper
supabase/migrations/<ts>_consentimento_politicas.sql
backend/tests/test_consentimento.py
```

### Pattern: single shared validator (backend)
```python
# backend/app/core/politicas.py
POLITICAS_VERSOES_ACEITAS = {"2026-12-01"}  # keep in sync with frontend POLITICAS_VERSAO

def exigir_aceite(aceite: bool, versao: str) -> str:
    if aceite is not True:
        raise ValueError("É necessário aceitar os termos e as políticas")
    if versao not in POLITICAS_VERSOES_ACEITAS:
        raise ValueError("Versão das políticas inválida")
    return versao
```
Use as `@model_validator(mode="after")` or `field_validator` on `DadosCliente` (order.py) and `SignupRequest` (auth.py schemas). Pydantic errors yield 422, matching existing validation behavior. Do NOT default `aceite_politicas` to True or make it optional.

Accepting a set of versions (rather than only the latest) avoids rejecting users with a cached frontend during a deploy where the version bumped. [ASSUMED design choice]

### Where to store consent (recommendation; D-09 leaves it to the planner)
- **Orders:** columns `politicas_aceitas_em timestamptz`, `politicas_versao text` on `pedidos` (nullable for old rows). They are not in `CAMPOS_ANONIMIZAR_PEDIDOS`, so they survive anonymization/erasure as proof of acceptance. Add them to `insert_pedido` payload in `criar_pedido`; `criar_pedido` takes a new `politicas_versao` param, and sets timestamp server-side (`datetime.now(timezone.utc)`), never from the client. `cart_service.checkout_cart` must pass it too (second call site). `PedidoResponse` need not expose them.
- **Signup:** new table `public.consentimentos (id uuid pk, user_id uuid not null, tipo text, politicas_versao text, aceito_em timestamptz default now())`, RLS enabled, no policies. Do NOT use `user_metadata`: users can overwrite their own metadata via `PATCH /auth/me` (`_update_user_metadata` uses the user's JWT and `PUT /auth/v1/user`), so it is not trustworthy proof. [VERIFIED: auth.py lines 38-52]. FK to `auth.users ON DELETE CASCADE` is consistent with erasure (deleting the account via `/auth/meus-dados` removes it); the order-level record remains. Insert after `sign_up` succeeds using `response.user.id`; if the insert fails, log and do not fail signup? Recommend: log a warning and continue (the account exists; failing leaves an orphan unconfirmed account and enumerates nothing), but ALSO persist version in `options.data` as a convenience copy. Note the existing-email case returns a user without identities (see comment in `signup`), so insert only when `response.user.identities` is non-empty to avoid writing consent for another person's account.
- Migration is forward-only (DEPLOY.md line 312). Flow: `bunx supabase@2.120.0 migration new consentimento_politicas`, edit, `supabase db reset`, run tests, push. Also add the table/columns to `backend/schema.sql` only if that file is still maintained (verify; baseline is the source of truth now). [CITED: docs/DEPLOY.md lines 312-335]

### Footer on every page
Put `<Footer />` once in `RootComponent` in `__root.tsx`, hide it for `/admin` via `useRouterState({ select: s => s.location.pathname })`, then delete the per-route `<Footer />` imports (atendimento, pedidos, index, carrinho, produtos, sobre). Otherwise duplicates appear. Alternative with less blast radius: add `<Footer/>` to the 11 missing routes, but a root-level fix prevents future drift. Verify layout (min-height / sticky) on short pages such as login and checkout.

### wa.me helper
```ts
// loja.ts
export function whatsappLink(mensagem?: string): string {
  const numero = LOJA.whatsapp.replace(/\D/g, ""); // digits only: 55DDDNNNNNNNNN
  const base = `https://wa.me/${numero}`;
  return mensagem ? `${base}?text=${encodeURIComponent(mensagem)}` : base;
}
```
wa.me format: international number, digits only, no `+`, no leading zeros, no spaces/dashes; `?text=` must be URL-encoded. [CITED: faq.whatsapp.com/5913398998672934 (Click to Chat)] [ASSUMED: not re-fetched this session]. Brazil format `55` + DDD + 8/9 digit number (e.g. `5542999999999`). Anchor attributes: `target="_blank" rel="noopener noreferrer"`. With a placeholder number, the link must not render a broken chat: have `whatsappLink` return a clearly invalid marker in dev and have a unit test/guard fail the build in production when placeholders remain (optional per D-02).

atendimento (D-13): `CompraProduto` owns selection state; check whether it exposes selected product/size/scent via props/callback before building the action. If not, add a render-prop/callback (do not modify `components/ui/`). Message example: `Olá! Quero pedir: {produto} ({tamanho}), aroma {aroma}, qtd {n}.`

### Anti-Patterns
- Frontend-only consent (checkbox disabled button) with no API validation: violates D-09.
- Taking the consent timestamp from the client.
- Hardcoding the number/CNPJ in pages or message strings.
- Inventing a retention period in the privacy text: the code anonymizes orders/payments/audit log after 5 years (`timedelta(days=5*365)` in `main._anonimizar_pedidos_antigos`, daily loop); say exactly that and nothing about OPS-05 decisions.
- Editing `routeTree.gen.ts` or `components/ui/*`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Consent checkbox | custom input | `@/components/ui/checkbox` + `Label` | exists, accessible |
| Validation/rejection | manual `if` in handlers | Pydantic validators (422) | consistent with `DadosCliente` style |
| URL encoding of WhatsApp text | string concatenation | `encodeURIComponent` inside one helper | injection/format bugs |
| Policy markup | MDX/CMS | plain TSX pages | 3 static pages, no new deps |

## Runtime State Inventory
Not a rename/refactor phase, but data-shape change: existing `pedidos` rows have no consent (nullable columns, no backfill; D-10 says no re-accept). Existing users have no `consentimentos` row: acceptable. Nothing else cached/registered.

## Common Pitfalls

### Pitfall 1: Footer not on every page
Footer is imported per route; 11 routes lack it (verified via grep -L). Success criterion 1 fails unless moved to root. Avoid double footers.

### Pitfall 2: Two order-creation paths + cart_service
Adding the field to `PedidoCreate` only misses `/carrinho/finalizar`. `checkout_cart` builds the `criar_pedido` call by hand: it must forward the consent. Put the field on `DadosCliente`. Also frontend `dadosCliente()` in `checkout.tsx` is shared by both mutations, so one edit adds it to both payloads. Pitfall: existing backend tests/integration tests (`tests/integration/test_orders.py`) that post orders without consent will start failing; update fixtures.

### Pitfall 3: Signup for an already-registered email
`sign_up` returns a user without identities for existing confirmed emails; do not record consent against that id.

### Pitfall 4: user_metadata is user-writable
See above; use a table.

### Pitfall 5: Placeholder shipped to production
`TODO_CAROLINA` in the footer and a broken `wa.me/TODO...` link. Mitigate with D-02 note in `docs/DEPLOY.md` and, optionally, a vitest/CI check or a build-time check failing when `import.meta.env.PROD` and any placeholder is present. Mind the deploy gate/CI so it does not block the dev/staging flow: gate only on the production deploy workflow.

### Pitfall 6: Policy text contradicting system behavior
Check: orders expire (expiracao_service, 15-minute loop; verify exact expiry window before writing), erasure via `DELETE /auth/meus-dados` anonymizes orders (fiscal record kept) and deletes the auth account, CPF/CNPJ never returned unmasked, processors listed in D-03. Note erasure retains anonymized order rows; say so.

### Pitfall 7: CSP
`server.ts` CSP `connect-src`/`frame-src` do not affect plain `<a href="https://wa.me">` navigation; no CSP change needed. A `form-action`/`navigate-to` restriction would matter; verify none exists. [VERIFIED: CSP lines 24-43 read partially; confirm no `form-action`]

### Pitfall 8: Withdrawal period wording
CDC art. 49: 7 days from signing the contract or from receipt of the product, for purchases outside the commercial establishment (e-commerce); refund of any amounts paid, "monetariamente atualizados", including freight. Decreto 7.962 art. 5 requires the site to state clearly and prominently the means to exercise withdrawal and art. 4 requires answers within 5 days. The page must give a concrete channel (email/WhatsApp from `loja.ts`) and mention card-issuer reversal (art. 5 §3). Personalized/perishable goods exceptions: don't invent; artisanal scented products are not exempt by default; flag to lawyer. [CITED: planalto.gov.br Decreto 7.962 (art. 2, 4, 5 fetched)] [ASSUMED: CDC art. 49 and 26 wording from training; planalto CDC page not fetched]

## Code Examples

### Signup request (frontend, cadastro.tsx)
```tsx
const [aceite, setAceite] = useState(false);
// body: { ..., aceite_politicas: aceite, politicas_versao: POLITICAS_VERSAO }
<Checkbox id="aceite" checked={aceite} onCheckedChange={(v) => setAceite(v === true)} />
<Label htmlFor="aceite">Li e aceito os <a href="/termos" target="_blank" rel="noopener noreferrer">Termos de uso</a> e a <a href="/privacidade" ...>Política de privacidade</a></Label>
<Button disabled={loading || !aceite}>
```
Use `<a target="_blank">` (or `Link` with `target="_blank"`) so form state survives.

### Backend model
```python
class DadosCliente(BaseModel):
    ...
    aceite_politicas: bool
    politicas_versao: str = Field(max_length=20)

    @model_validator(mode="after")
    def valida_aceite(self):
        exigir_aceite(self.aceite_politicas, self.politicas_versao)
        return self
```

### Migration
```sql
ALTER TABLE public.pedidos
  ADD COLUMN politicas_aceitas_em timestamptz,
  ADD COLUMN politicas_versao text;

CREATE TABLE public.consentimentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tipo text NOT NULL DEFAULT 'cadastro',
  politicas_versao text NOT NULL,
  aceito_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.consentimentos ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.consentimentos TO service_role;  -- default privileges already revoke anon/authenticated
```
Confirm service_role privileges after `supabase db reset` (default privileges for service_role in the baseline).

## State of the Art
Nothing version-sensitive. LGPD (Lei 13.709/2018) art. 8 requires consent to be demonstrable (so recording timestamp+version is the right shape); strictly, contract execution (art. 7, V) is the lawful basis for order data, with the checkbox serving as documented acknowledgment of terms. [ASSUMED: training knowledge; flag for legal review]

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | wa.me format rules (digits only, `?text=` encoded) | wa.me helper | broken links |
| A2 | CDC art. 49 / art. 26 text as summarized | Pitfall 8 | wrong policy copy; mitigated by D-03 review |
| A3 | LGPD art. 7/8 lawful-basis framing | State of the Art | privacy text wording; legal review |
| A4 | Accepting a set of versions server-side is acceptable vs. only latest | Patterns | stricter rejection during deploys |
| A5 | Failing the consent insert after signup should log, not fail signup | Where to store | missing proof for a user; alternative is fail-closed |
| A6 | Order expiry window (15-min loop interval is verified; the expiry age itself was not read) | Pitfall 6 | wrong claim in terms; read `expiracao_service.py` before drafting |

## Open Questions (RESOLVED)
1. Should `/trocas-e-devolucoes` mention that Carolina may issue the return shipping label? Unknown; ask her or keep generic ("combinamos pelo canal de contato"). RESOLVED: 12-04 keeps the wording generic (return shipping arranged through the contact channel, at no cost to the customer).
2. Is `backend/schema.sql` still maintained alongside migrations? Check before editing. RESOLVED: 12-02 treats the baseline migration as the source of truth and leaves `schema.sql` alone unless a post-baseline migration updated it.
3. Does `CompraProduto` expose its selection? Read it in the plan's first task. RESOLVED: it does not; 12-08 Task 1 adds an optional `renderAcoesExtras(item, podeComprar)` prop and exports `ItemAtual`.

## Environment Availability
All work is code-only on existing toolchain (bun, uv, pytest, Supabase CLI via `bunx supabase@2.120.0`). The Supabase CLI local `db reset` needs Docker; not probed. If Docker is unavailable, migration verification falls back to applying the SQL review manually / on a throwaway Supabase project. Phase 11 credentials work is deferred and unrelated.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Backend | pytest 8.4.1 (+ pytest-asyncio 0.24.0), `fastapi.testclient.TestClient`; root `tests/conftest.py` sets mock Supabase env |
| Frontend | NONE (no vitest/jest, no `tests/` dir); CI runs `bun run lint` and `bun run build` only |
| Config | `backend/ruff.toml`; `.github/workflows/ci.yml` runs `ruff check app` and `pytest tests/ -q` |
| Quick run | `cd backend && uv run pytest tests/test_consentimento.py -q` |
| Full suite | `cd backend && uv run pytest tests/ -q && uv run ruff check app`; `cd frontend && bun run lint && bun run build` |

Integration tests (`tests/integration/`) need real `backend/.env` and skip in CI.

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| LEGAL-05 | `POST /pedidos` and `/carrinho/finalizar` without aceite or with bad version return 422 | unit (TestClient, mock service) | `uv run pytest tests/test_consentimento.py -q` | ❌ Wave 0 |
| LEGAL-05 | `POST /auth/signup` without aceite returns 422 and never calls `supabase_auth` | unit (patch `supabase_auth`) | same | ❌ Wave 0 |
| LEGAL-05 | `criar_pedido` writes `politicas_aceitas_em`/`politicas_versao` to insert payload (server timestamp) | unit (patch `insert_pedido`, `reservar_estoque_pedido`, mapa_produtos) | same | ❌ Wave 0 |
| LEGAL-05 | Signup writes `consentimentos` only when identities non-empty | unit | same | ❌ Wave 0 |
| LEGAL-01/02/03/04 | Routes exist, footer renders in root, links present | build + lint | `cd frontend && bun run lint && bun run build` (route tree regenerates; type errors on missing links) | ✅ existing CI |
| LEGAL-01..04, 06 | Placeholder-free in production; footer shows seller data | grep guard script / optional build check | `grep -rn TODO_CAROLINA frontend/src` must only match `loja.ts` | ❌ Wave 0 (optional) |
| LEGAL-06 | `whatsappLink` output (digits only, encoded text) | manual-only unless a frontend test runner is added; alternative: a tiny `bun test` file (Bun has a built-in runner, no new dependency) | `cd frontend && bun test src/lib/loja.test.ts` | ❌ Wave 0 |
| LEGAL-06 | all 7 call sites use helper, no plain "WhatsApp" text left unlinked | grep check | `grep -rn "pelo WhatsApp" frontend/src` reviewed manually | manual |
| All | Visual: footer on login/checkout, checkbox gating, atendimento prefill | manual smoke | per DEPLOY.md smoke checklist | manual-only (no e2e infra) |

### Sampling Rate
- Per task commit: quick run + `bun run lint` for frontend tasks
- Per wave merge: full suite incl. `bun run build`
- Phase gate: full suite green plus manual smoke before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `backend/tests/test_consentimento.py` — LEGAL-05
- [ ] `frontend/src/lib/loja.test.ts` — LEGAL-06 (use `bun test`; verify Bun's runner works with the `@/` path alias, else make the helper dependency-free)
- [ ] Update `tests/integration/test_orders.py` payloads with consent fields

## Security Domain

### Applicable ASVS (Level 1)

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no change (signup flow only gains a field) | existing Supabase auth |
| V4 Access Control | yes | `consentimentos` RLS on, no anon/authenticated grants; responses do not expose consent of others |
| V5 Input Validation | yes | Pydantic: `aceite_politicas` strict bool (`is True`), version allowlist, `max_length`; strict bool avoids `"true"`/`1` coercion surprises (consider `StrictBool`) |
| V6 Cryptography | no | n/a |
| V8/V14 config | yes | placeholder guard for production |

### Threat Patterns

| Pattern | STRIDE | Mitigation |
|---------|--------|------------|
| Skipping checkbox by calling API directly | Tampering/Repudiation | server-side validator on all three paths; tests |
| Forged timestamp/version in consent record | Tampering | timestamp server-side; version allowlist |
| User rewriting consent via metadata | Tampering | table not user_metadata |
| Consent row attached to someone else's account (existing-email signup) | Spoofing/Info disclosure | skip insert when identities empty; keep identical response (no enumeration) |
| wa.me link injection / open redirect | Tampering | number from constant, digits-only sanitize, `encodeURIComponent` on all text (order id, product names), fixed host `https://wa.me`; never accept a URL or number from query params/API data |
| Reverse tabnabbing on `target=_blank` | Tampering | `rel="noopener noreferrer"` |
| PII in prefilled message | Info disclosure | prefill only order id and product choices, no CPF/address/email |
| Placeholder or wrong CNPJ shown publicly | Repudiation/trust | launch-blocker note + guard |

## Sources

### Primary
- Codebase (read this session): `backend/app/api/v1/auth.py`, `orders.py`, `cart.py`, `schemas/order.py`, `schemas/auth.py`, `services/order_service.py`, `services/cart_service.py`, `repositories/order_repository.py`, `core/lgpd.py`, `main.py`, `supabase/migrations/*`, `frontend/src/components/Footer.tsx`, `routes/__root.tsx`, `routes/checkout.tsx`, `routes/cadastro.tsx`, `.github/workflows/ci.yml`, `docs/DEPLOY.md`
- https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm: arts. 2, 4, 5 (fetched)

### Tertiary (LOW, training knowledge, flagged ASSUMED)
- CDC arts. 26/49 wording, LGPD arts. 7/8, WhatsApp click-to-chat format

## Metadata
**Confidence:** codebase integration HIGH; legal text MEDIUM; wa.me format MEDIUM
**Research date:** 2026-12-17; **Valid until:** 2027-01-17

## Project Constraints (from CLAUDE.md)
- Design system: oklch black/white, `.serif` headings, near-flat radius 0.125rem; new colors only via tokens in `styles.css`.
- Do not modify `components/ui/` (wrap instead); never edit `routeTree.gen.ts`; do not duplicate Vite plugins.
- Frontend uses `bun`; backend uses `uv`, deps in `requiriments.txt` (typo intentional).
- Memory: no Co-Authored-By trailer in commits (overrides default attribution); keep `"workers_dev": false` and curl the site after any frontend deploy; Phase 11 credential work deferred, so keep this phase code-only.
