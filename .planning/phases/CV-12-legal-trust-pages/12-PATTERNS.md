# Phase 12: Legal & Trust Pages - Pattern Map

**Mapped:** 2026-12-17
**Files analyzed:** 22 (new + modified)
**Analogs found:** 21 / 22

## Resolved open questions

1. **Order expiry window:** `PEDIDO_EXPIRA_HORAS` defaults to **1 hour** (`backend/app/core/config.py:64`, env-overridable). `expiracao_service.expirar_pedidos_nao_pagos` (line 32-33) expires only `novo` orders older than that cutoff. It skips orders with a live PIX (24h validity), a boleto before its due date (3 days), or a card in review (docstring of `backend/tests/test_expiracao_skip.py`). `em_andamento` (WhatsApp negotiation) never expires. The terms text must say "pedido não pago expira em cerca de 1 hora; PIX vigente 24h, boleto 3 dias de vencimento" and not promise a fixed number that the env var can change. Safest wording: "pedidos não pagos são cancelados automaticamente após o prazo de pagamento".
2. **`CompraProduto` selection exposure:** it does NOT expose selection. Props are only `{ produto, produtos, aromas }` (`CompraProduto.tsx:28-36`). State (`tamanho`, `aroma`, `refil`, `quantidade`) is internal; `itemAtual()` (lines 79-85) builds `{produto_nome, tamanho, aroma, refil, quantidade}` but is private. It is used by `AtendimentoForm.tsx:156` and `produto.$slug.tsx:160`. Add an optional prop, e.g. `renderAcoesExtras?: (item: ItemAtual, podeComprar: boolean) => ReactNode`, rendered after the "Adicionar ao carrinho" button (buttons at ~lines 186-201). The WhatsApp action lives in `AtendimentoForm` (or `atendimento.tsx`) and calls `whatsappLink(...)`. Optional and additive, so `produto.$slug.tsx` is unaffected. Also export an `ItemAtual` type.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `frontend/src/lib/loja.ts` (new) | config/utility | transform | `frontend/src/lib/precos.ts` / `lib/checkout.ts` | role-match |
| `frontend/src/lib/loja.test.ts` (new, optional) | test | transform | none in frontend | no analog |
| `frontend/src/components/Footer.tsx` (mod) | component | static | itself | exact |
| `frontend/src/routes/__root.tsx` (mod: Footer in root, hide on /admin) | layout | request-response | itself | exact |
| `frontend/src/routes/{atendimento,pedidos,index,carrinho,produtos,sobre}.tsx` (mod: remove per-route Footer) | route | static | `sobre.tsx` | exact |
| `frontend/src/components/PoliticaLayout.tsx` (new) | component | static | `routes/sobre.tsx` body | role-match |
| `frontend/src/routes/privacidade.tsx`, `termos.tsx`, `trocas-e-devolucoes.tsx` (new) | route/page | static | `frontend/src/routes/sobre.tsx` | exact |
| `frontend/src/routes/cadastro.tsx` (mod) | route/form | request-response | itself + `checkout.tsx` | exact |
| `frontend/src/routes/checkout.tsx` (mod) | route/form | request-response | itself | exact |
| `frontend/src/components/CompraProduto.tsx` (mod: extra-actions prop) | component | event-driven | itself | exact |
| `frontend/src/components/AtendimentoForm.tsx` / `routes/atendimento.tsx` (mod) | component | event-driven | itself | exact |
| WhatsApp call sites: `rastreio.$pedidoId.tsx`, `pedidos.tsx`, `pagamento.$pedidoId.tsx`, `pagamento/pix-view.tsx`, `pagamento/comum.tsx`, `checkout.tsx` | component | static | Footer instagram `<a>` | role-match |
| `backend/app/core/politicas.py` (new) | utility | transform | `backend/app/core/lgpd.py` | role-match |
| `backend/app/schemas/order.py` (mod `DadosCliente`) | schema | request-response | itself | exact |
| `backend/app/schemas/auth.py` (mod `SignupRequest`) | schema | request-response | itself | exact |
| `backend/app/api/v1/auth.py` (mod `signup`) | controller | request-response | itself | exact |
| `backend/app/services/order_service.py` (mod `criar_pedido`, `create_pedido`) | service | CRUD | itself | exact |
| `backend/app/services/cart_service.py` (mod `checkout_cart`) | service | CRUD | itself | exact |
| `backend/app/repositories/` consent insert (new fn, e.g. `consent_repository.py`) | repository | CRUD | `repositories/order_repository.py` | role-match |
| `supabase/migrations/<ts>_consentimento_politicas.sql` (new) | migration | CRUD | `supabase/migrations/20261024000001_storage_buckets.sql` / `20261024000000_tighten_grants.sql` | role-match |
| `backend/tests/test_consentimento.py` (new) | test | request-response | `backend/tests/test_expiracao_skip.py`, `test_lgpd.py` | role-match |
| `docs/DEPLOY.md` (mod, launch-blocker note) | docs | - | existing sections | role-match |

## Pattern Assignments

### Static policy routes (`privacidade.tsx`, `termos.tsx`, `trocas-e-devolucoes.tsx`)

**Analog:** `frontend/src/routes/sobre.tsx` (lines 1-80)

**Imports + route + head** (sobre.tsx:1-19):
```tsx
import { createFileRoute } from "@tanstack/react-router";
import { Reveal } from "@/components/Reveal";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";

export const Route = createFileRoute("/sobre")({
  component: SobrePage,
  head: () => ({
    meta: [
      { title: "Sobre — Carolina Viapiana" },
      { name: "description", content: "..." },
    ],
  }),
});
```
**Page shell** (sobre.tsx:21-30, 76-79): `<main><Header /><div className="pt-24"><section className="bg-background py-20"><div className="mx-auto max-w-7xl px-6 md:px-12">` then eyebrow `<span className="text-xs uppercase tracking-[0.4em] text-muted-foreground">` + `<h1 className="serif mt-3 text-5xl md:text-6xl">`. Use the light `bg-background` variant (as in `atendimento.tsx`), narrower `max-w-3xl` for prose. Drop `<Footer />` from the new pages once it is in root (otherwise duplicated). Show "Última atualização" from `POLITICAS_ATUALIZADA_EM` in `loja.ts`.

### `frontend/src/routes/__root.tsx` (Footer in root)

Current (lines 116-124):
```tsx
function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
    </QueryClientProvider>
  );
}
```
Add `<Footer />` after `<Outlet />`, guarded by `useRouterState({ select: s => s.location.pathname })` not starting with `/admin`. Remove `<Footer />` + import from each per-route file (sobre.tsx:4,78 and atendimento.tsx:5,45 shown; grep for the rest). Note pages are wrapped in `<main>`; footer then lands outside `<main>` (acceptable, better semantics).

### `frontend/src/components/Footer.tsx`

Existing structure to extend: 3-col grid `md:grid-cols-[2fr_1fr_1fr]` (line 8); nav links use `<Link to="/sobre" className="w-fit transition-colors hover:text-background">` (lines 24-26); Contato column holds address `<p>` and external anchor (lines 40-54):
```tsx
<a href="https://instagram.com/carolinaviapiana" target="_blank" rel="noreferrer"
   className="w-fit transition-colors hover:text-background">@carolinaviapiana</a>
```
Copy this anchor for the WhatsApp entry (`href={whatsappLink("Olá!...")}`, `rel="noopener noreferrer"`), and the Link style for `/privacidade`, `/termos`, `/trocas-e-devolucoes` (add a "Legal" group or extend Navegação). Legal identity line goes in the bottom bar (lines 56-59, `text-xs text-background/50`): replace hardcoded address (lines 41-44) and name with `LOJA.*` values. Note the address is currently hardcoded in the footer: D-01 says move it into `loja.ts`.

### `frontend/src/lib/loja.ts`

**Analog:** `frontend/src/lib/precos.ts` (plain module with exported consts and helper functions, imported via `@/lib/...`). Content per RESEARCH: `LOJA` const (razaoSocial, documento, email, telefone, whatsapp, endereco; unsupplied = `"TODO_CAROLINA"`), `POLITICAS_VERSAO`, `POLITICAS_ATUALIZADA_EM`, `whatsappLink(mensagem?)` (RESEARCH lines 129-134), and a helper `mensagemPedido(id)`. Keep it dependency-free so `bun test` works without the `@/` alias.

### WhatsApp call sites (8)

Plain-text mentions to convert (verified lines):
- `components/pagamento/comum.tsx:29`
- `components/pagamento/pix-view.tsx:80`
- `routes/pedidos.tsx:179` (inside `<p>`, sentence ends "fale pelo WhatsApp.")
- `routes/checkout.tsx:581` (and label at 429 "Telefone / WhatsApp" is a field label, leave it)
- `routes/pagamento.$pedidoId.tsx:145`
- `routes/rastreio.$pedidoId.tsx:176,178,180,250`: these are a map of plain strings (`STATUS_MENSAGEM`-style object); they must become ReactNode or be split into text + a link component. Suggest a tiny `WhatsAppLink` component (children + optional `mensagem`) in `components/` to avoid repeating `target/rel`.
- `routes/atendimento.tsx:15` (meta description: leave text), `:35` (copy stays true via D-13 action).

Link pattern to copy: Footer.tsx:46-53 anchor (above), plus `className="underline underline-offset-4 text-foreground"` as used in `cadastro.tsx` ("Já tem conta?" `Link`, line ~168). Pre-fill with order id only (no PII).

### `frontend/src/routes/cadastro.tsx` (consent checkbox)

**Imports** (lines 1-8) lack Checkbox; add `import { Checkbox } from "@/components/ui/checkbox";` and `import { POLITICAS_VERSAO } from "@/lib/loja";`.
**State/submit** (lines 26-45):
```tsx
const [loading, setLoading] = useState(false);
...
const data = await apiFetch<SignupResponse>("/auth/signup", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: nome.trim(), phone: celular.trim(), email: email.trim(), password: senha }),
});
```
Add `const [aceite, setAceite] = useState(false)`; body gains `aceite_politicas: aceite, politicas_versao: POLITICAS_VERSAO`. Submit button (line 159-166) `disabled={loading}` becomes `disabled={loading || !aceite}`. Place the checkbox block above `{error && ...}` (line 157). Error display via `ApiError.detail` already handled (lines 51-58).

### `frontend/src/routes/checkout.tsx` (consent checkbox)

`dadosCliente()` (lines 328-345) is shared by both mutations (guest `/pedidos` at ~362 spreading `...dadosCliente()`, logged-in `/carrinho/finalizar` at 365-368). Add two fields at the end of the returned object: `aceite_politicas: aceite, politicas_versao: POLITICAS_VERSAO`. Confirm button (lines 679-687):
```tsx
<Button onClick={submeter}
  disabled={enviar.isPending || carregandoPrecos || temItemSemPreco || aguardandoFrete}
```
append `|| !aceite`; put checkbox + links (target `_blank`) just above it, after the error `<p className="mt-4 text-sm text-destructive">` block (line ~672). Also check `submeter`/validation function (~line 300-326) for a client-side check to mirror.

### `frontend/src/components/CompraProduto.tsx`

See resolved question 2. Add optional prop after `aromas`; export `ItemAtual`. `itemAtual()` already returns the needed shape (lines 79-85); `podeComprar` (line 77) gates the extra action. Do not change `components/ui/`.

### Backend: `backend/app/core/politicas.py` (new)

**Analog:** `backend/app/core/lgpd.py` (pure module, no I/O, unit-tested in `tests/test_lgpd.py`). Content: RESEARCH lines 105-112 (`POLITICAS_VERSOES_ACEITAS`, `exigir_aceite`). Raise `ValueError` so Pydantic yields 422.

### `backend/app/schemas/order.py` (`DadosCliente`)

**Imports already present** (line 3): `from pydantic import BaseModel, Field, field_validator, model_validator`.
**Field + validator style** (lines 75-90, 110-120):
```python
class DadosCliente(BaseModel):
    nome_cliente: str = Field(min_length=2, max_length=120)
    ...
    frete: FreteEscolhido | None = None

    @field_validator("telefone")
    @classmethod
    def valida_telefone(cls, v: str) -> str:
        ...
        raise ValueError("Telefone deve ter DDD + número (10 ou 11 dígitos)")
```
Add after `frete` (no default, required): `aceite_politicas: StrictBool`, `politicas_versao: str = Field(max_length=20)`, plus a `@model_validator(mode="after")` calling `exigir_aceite`. `PedidoCreate(DadosCliente)` (line ~124) and `CartCheckoutRequest` inherit (verify `schemas/cart.py` subclasses `DadosCliente`).

### `backend/app/schemas/auth.py` (`SignupRequest`, lines 20-26)

Same `Annotated[str, StringConstraints(...)]` style; add `aceite_politicas: StrictBool`, `politicas_versao: Annotated[str, StringConstraints(max_length=20)]`, and a `model_validator`. Need `from pydantic import model_validator, StrictBool`.

### `backend/app/api/v1/auth.py` `signup` (lines 89-127)

Insert the consent write after the `if not response.user:` check (line 111-115) and before the session return (line 120). Existing-email case: `response.user.identities` is empty, so guard on it:
```python
if response.user.identities:
    try:
        registrar_consentimento(response.user.id, body.politicas_versao, tipo="cadastro")
    except Exception:
        logger.warning("Falha ao registrar consentimento de %s", response.user.id, exc_info=True)
```
Logging style: `logger.warning("Signup failed: %s", e)` (line 106). Response must stay identical for new vs existing emails (comment lines 116-119).

### `backend/app/services/order_service.py` + `cart_service.py`

`criar_pedido` signature (lines 67-77) ends with `email_cliente: str | None = None,`: add `politicas_versao: str | None = None`. Insert payload (lines 128-142): add
```python
"politicas_aceitas_em": datetime.now(timezone.utc).isoformat() if politicas_versao else None,
"politicas_versao": politicas_versao,
```
(server timestamp). Callers to update: `create_pedido` (lines 39-50, add `politicas_versao=pedido.politicas_versao`) and `cart_service.checkout_cart` (lines 78-97, add `politicas_versao=dados.politicas_versao`).

### Repository for consent insert

**Analog:** `backend/app/repositories/order_repository.py` (`insert_pedido`, raw supabase table insert via `app.core.database.supabase`). Copy the insert style from `insert_pedido` (read it before writing; not excerpted here). New function `registrar_consentimento(user_id, versao, tipo)` inserting into `consentimentos`.

### Migration

**Analogs:** `supabase/migrations/20261024000000_tighten_grants.sql` and `..._storage_buckets.sql` (read first for grant/RLS style). SQL body per RESEARCH lines 211-224. Filename `YYYYMMDDHHMMSS_consentimento_politicas.sql`, timestamp after `20261024000001`. Check `backend/schema.sql` maintenance before editing (open question 2).

### `backend/tests/test_consentimento.py`

**Analog:** `backend/tests/test_expiracao_skip.py` (env setup + patch style):
```python
import os
os.environ.setdefault("SUPABASE_URL", "https://test-project.supabase.co")
os.environ.setdefault("SUPABASE_KEY", "test-service-role-key-for-unit-tests-only")
os.environ.setdefault("ENVIRONMENT", "development")
from unittest.mock import patch
```
Imports inside test functions after `@patch("app.services....")`. Pure validators (`exigir_aceite`, schema 422) follow `tests/test_lgpd.py` class style. Use `fastapi.testclient.TestClient` with `app.main.app` for 422 checks; patch `supabase_auth` (as imported in `app.api.v1.auth`) to assert it is never called when `aceite_politicas` is missing.

## Shared Patterns

### Seller data + WhatsApp via `loja.ts` only
**Apply to:** Footer, 3 policy pages, all WhatsApp sites, checkbox labels (version).
No hardcoded number/CNPJ elsewhere (D-01). Footer's current hardcoded address (Footer.tsx:41-44) moves into `LOJA`.

### External anchor attributes
**Source:** `Footer.tsx:46-52`. Use `target="_blank" rel="noopener noreferrer"` (Footer uses `noreferrer`, which also implies noopener; either is fine).

### API errors in forms
**Source:** `cadastro.tsx:51-58`
```tsx
err instanceof ApiError && err.detail ? err.detail : "Não foi possível criar a conta. ..."
```
Apply to checkout and signup consent failures (422 detail may be a list; check how `ApiError.detail` is built in `lib/api.ts` before relying on it).

### Pydantic validation style
**Source:** `schemas/order.py:75-120`: field constraints with `Field(...)`, `@field_validator` + `@classmethod`, Portuguese error messages raised as `ValueError`.

### Design system
Black/white tokens, `.serif`, eyebrow `text-xs uppercase tracking-[0.4em] text-muted-foreground`, buttons `rounded-none ... tracking-[0.3em]`; no new colors; do not edit `components/ui/` or `routeTree.gen.ts`.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `frontend/src/lib/loja.test.ts` | test | transform | No frontend test runner or tests exist; use `bun test` (built in) or skip |

## Notes for the planner

- Existing tests that post orders/signups without consent: `backend/tests/integration/test_orders.py` (CI-skipped) need payload updates.
- Privacy text facts to cite accurately: 5-year anonymization sweep (`main._anonimizar_pedidos_antigos`), erasure endpoint around `auth.py:222` (`DELETE /auth/meus-dados`), CPF/CNPJ masking in `core/lgpd.py`, order expiry per resolved question 1.
- `user_metadata` is user-writable (`PATCH /auth/me`), so keep consent in the table, per RESEARCH.

## Metadata

**Analog search scope:** `frontend/src/{routes,components,lib}`, `backend/app/{api,schemas,services,core}`, `backend/tests`, `supabase/migrations`
**Files scanned:** ~25
**Pattern extraction date:** 2026-12-17
