# Phase 15: QA, SEO & Polish — Context

**Gathered:** 2026-12-17 (short form; discuss-phase skipped by user choice)

## Phase Boundary

QA-01..QA-05: responsive check of every route, SEO meta per page, accessibility pass, performance pass (images), privacy-friendly analytics. Run **before** Phase 14 (custom domain) because Phases 11/13/14 are blocked on credentials and a domain. Everything must work on `https://viapianastore.paradoxxnoob.workers.dev` now and on the custom domain later without code changes.

## Implementation Decisions

- **D-01 Analytics:** Cloudflare Web Analytics (free, cookieless, same Cloudflare account as the Worker). The beacon token comes from a build variable (e.g. `VITE_CF_ANALYTICS_TOKEN`, GitHub repository variable baked in `deploy-frontend.yml`). With no token, no beacon script is rendered. The CSP must allow the beacon (`static.cloudflareinsights.com` script, `cloudflareinsights.com` connect) only as needed. Creating the token in the Cloudflare dashboard is a human step and must not block the phase: it is the only non-autonomous item, and it is optional for phase completion of code work.
- **D-02 No credentials:** No plan may require Mercado Pago, Melhor Envio, Brevo, or the custom domain. URLs use the request origin or `VITE_SITE_URL` (already in place).
- **D-03 Already done (do not redo):** commit 97f9f96 added `/robots.txt`, `/sitemap.xml` (served by `frontend/src/server.ts` using the request origin), `og:image`, `og:locale`, `og:site_name`, `twitter:card` (`frontend/src/lib/seo.ts`). Commit 51ba480 shrank the logo and moved Google Fonts to `<link>` in the head (local Lighthouse mobile: perf ~90, LCP ~3.3 s, a11y/SEO/BP 100). Remaining work builds on these: per-page titles/descriptions/canonical, product-page meta, LCP < 2.5 s, responsive and a11y on every route.
- **D-04 Design system is the UI contract:** no UI-SPEC; keep black/white oklch palette, near-flat radius, Cormorant Garamond + Inter (CLAUDE.md). Do not modify `src/components/ui/` directly.
- **D-05 Private routes:** `admin`, `perfil`, `pedidos`, `checkout`, `pagamento.$pedidoId`, `carrinho`, auth pages should be `noindex` and stay out of the sitemap.

## Canonical References

- `CLAUDE.md` (design system, routing, vite plugin rule)
- `frontend/src/lib/seo.ts`, `frontend/src/server.ts`, `frontend/src/routes/__root.tsx`
- `.github/workflows/deploy-frontend.yml`
- `.planning/REQUIREMENTS.md` QA-01..QA-05

## Deferred Ideas

- Re-run Lighthouse and update sitemap host checks on the custom domain after Phase 14.
