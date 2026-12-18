# Phase 15: QA, SEO & Polish - Research

**Researched:** 2026-12-17
**Domain:** TanStack Start (SSR on Cloudflare Workers) SEO meta, image performance, a11y, responsive QA, Cloudflare Web Analytics
**Confidence:** MEDIUM-HIGH (codebase audit is HIGH; Cloudflare beacon specifics are ASSUMED, see log)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01 Analytics:** Cloudflare Web Analytics (free, cookieless, same Cloudflare account as the Worker). The beacon token comes from a build variable (e.g. `VITE_CF_ANALYTICS_TOKEN`, GitHub repository variable baked in `deploy-frontend.yml`). With no token, no beacon script is rendered. The CSP must allow the beacon (`static.cloudflareinsights.com` script, `cloudflareinsights.com` connect) only as needed. Creating the token in the Cloudflare dashboard is a human step and must not block the phase: it is the only non-autonomous item, and it is optional for phase completion of code work.
- **D-02 No credentials:** No plan may require Mercado Pago, Melhor Envio, Brevo, or the custom domain. URLs use the request origin or `VITE_SITE_URL` (already in place).
- **D-03 Already done (do not redo):** commit 97f9f96 added `/robots.txt`, `/sitemap.xml` (served by `frontend/src/server.ts` using the request origin), `og:image`, `og:locale`, `og:site_name`, `twitter:card` (`frontend/src/lib/seo.ts`). Commit 51ba480 shrank the logo and moved Google Fonts to `<link>` in the head (local Lighthouse mobile: perf ~90, LCP ~3.3 s, a11y/SEO/BP 100). Remaining work builds on these: per-page titles/descriptions/canonical, product-page meta, LCP < 2.5 s, responsive and a11y on every route.
- **D-04 Design system is the UI contract:** no UI-SPEC; keep black/white oklch palette, near-flat radius, Cormorant Garamond + Inter (CLAUDE.md). Do not modify `src/components/ui/` directly.
- **D-05 Private routes:** `admin`, `perfil`, `pedidos`, `checkout`, `pagamento.$pedidoId`, `carrinho`, auth pages should be `noindex` and stay out of the sitemap.

### Claude's Discretion
Everything not listed above (CONTEXT.md is short form; no explicit discretion list): meta helper design, image optimization approach, test tooling, how to verify.

### Deferred Ideas (OUT OF SCOPE)
- Re-run Lighthouse and update sitemap host checks on the custom domain after Phase 14.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| QA-01 | Responsive check of every route on phone/tablet/desktop | 360px audit list + Playwright overflow script (Validation) |
| QA-02 | robots.txt, sitemap.xml, og:image, per-page meta | Per-route meta gap table, `head()` helper, noindex, canonical |
| QA-03 | Accessibility pass (labels, contrast, keyboard) | A11y gap list; Lighthouse + axe |
| QA-04 | Performance pass (LCP priority, WebP/AVIF, srcset) | Image audit; hero LCP plan |
| QA-05 | Privacy-friendly analytics | CF Web Analytics beacon + CSP + deploy var |
</phase_requirements>

## Summary

The SEO foundation exists (robots, sitemap, og tags on the root route, `ROTAS_PUBLICAS` in `seo.ts`, bun tests in `seo.test.ts`). What is missing is mostly per-route polish. (1) No route sets `canonical`, `og:title/description/url` overrides, or `robots: noindex`; the private routes (D-05) are only blocked in robots.txt, which does not stop indexing of linked URLs and gives no `noindex` signal. (2) `produto.$slug` has a static title "Produto" and fetches data only on the client (`useQuery`), so SSR HTML for product pages carries no product-specific title, description or og:image. A loader that fetches the product list on the server (same pattern as `nomesDosProdutos()` in `server.ts`) is needed. (3) Images: the hero is already `<picture>` AVIF/WebP/JPEG with `fetchPriority="high"` but all three are 1066x1600 (136-148 KB jpeg, 84-93 KB avif/webp) with no `srcset`, so a 360px phone downloads a desktop-size image; this is the likely cause of LCP ~3.3 s. Bundled product JPEGs (`PRODUTO_IMAGENS`, 85-150 KB each) are plain JPEG with no srcset; only Supabase URLs get `supabaseSrcSet` (format=webp transform). (4) A11y: no skip link, no `<main>` on 13 of 20 routes, no explicit focus-visible style, burger menu has no `aria-expanded` / focus handling, low-contrast `text-background/60` on `bg-foreground`, `text-[10px]` micro-text. (5) Analytics: nothing exists; needs a conditional script in the root `head()` plus CSP additions in `server.ts`.

Tooling: tests are `bun test` (`bun:test`, files `src/lib/*.test.ts`, run in CI `ci.yml` before lint/build). No Playwright or Lighthouse dependency in `package.json`, but `bunx lighthouse` resolves (v13.9.0) [VERIFIED: ran `bunx --bun lighthouse --version`] and a Playwright Chromium (1248) is already in `~/.cache/ms-playwright` [VERIFIED: ls]. `sharp` 13.0.0 is not installed in node_modules (the `python PIL` 13.0.0 hit was Pillow; `ls node_modules | grep sharp` returned nothing). Image conversion should be a one-off script, results committed.

**Primary recommendation:** Add a pure `lib/seo.ts` meta builder (`paginaMeta({title, description, path, noindex})`) unit-tested with bun, apply to every route, add a server loader for product pages, ship responsive hero/product image variants (committed files, one-off conversion), add the conditional CF beacon + CSP, then verify with a Playwright script (overflow at 360px, axe) and `bunx lighthouse` run manually against a local `vite preview`/`wrangler dev` build.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Per-page meta / noindex / canonical | Frontend Server (SSR head) | — | Crawlers and link-preview bots read SSR HTML, not client-set tags |
| Product-page meta data | Frontend Server (route loader) | API / Backend | Loader fetches `/api/produtos` server-side |
| robots/sitemap | Frontend Server (worker `server.ts`) | — | Already done, uses request origin |
| CSP + analytics allowance | Frontend Server (worker headers) | — | CSP built in `server.ts` |
| Beacon injection | Frontend Server (head script) | Browser | Rendered by SSR only when token set |
| Image variants | CDN / Static (bundled assets) | Database/Storage (Supabase transform) | Static files via Vite; uploads via Supabase `?width=&format=webp` |
| Responsive layout / a11y | Browser / Client | — | Tailwind classes, ARIA, focus |

## Standard Stack

No new runtime dependencies are needed.

### Core (already present)
| Library | Version | Purpose |
|---------|---------|---------|
| @tanstack/react-router | ^1.170.18 | `head()` returns `meta`, `links`, `scripts` per route [VERIFIED: package.json] |
| @tanstack/react-start | ^1.168.32 | SSR on Workers; route `loader` runs on server for first load |
| bun test | bun runtime | Existing unit tests (`import { ... } from "bun:test"`) |

### Supporting (dev-only, run via bunx, not added to dependencies unless planner decides)
| Tool | Version | Purpose | When to Use |
|------|---------|---------|-------------|
| lighthouse | 13.9.0 via `bunx lighthouse` [VERIFIED: ran] | a11y/perf/SEO scores, LCP | Manual phase gate |
| playwright (+ cached Chromium 1248) | not in package.json [ASSUMED: version of `playwright` package that matches chromium-1248 must be checked] | 360px overflow check + axe | Verification script |
| @axe-core/playwright | ASSUMED | WCAG automated checks | Optional |
| sharp (or `cwebp`/`avifenc`/ImageMagick) | not installed | One-off image resizing | Wave for image variants |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| One-off converted files committed | Cloudflare Images / `vite-imagetools` | Extra paid service / new build plugin (vite.config rule: do not add plugins twice; plugin is new, risk); committed files are simplest |
| Playwright as devDependency | Standalone script run with `bunx playwright` | Dev dep changes lockfile; CI has `--frozen-lockfile`, so a devDep must update `bun.lock` |

**Package Legitimacy Audit:** slopcheck not run (no new packages are mandated). If the planner adds `playwright`, `@axe-core/playwright` or `sharp`, all are `[ASSUMED]` and must be gated behind `checkpoint:human-verify`. Packages recommended with `bunx` only: `lighthouse` (well known, Google-maintained; version confirmed via bunx).

## Architecture Patterns

### Data flow (SEO)
```
Crawler / link-preview bot --> Worker server.ts
   |-- /robots.txt, /sitemap.xml --> seo.ts (done)
   |-- other --> TanStack SSR
         route.loader (product page only: fetch API_ORIGIN/api/produtos)
         route.head({loaderData}) --> paginaMeta() --> <title>, description,
              og:*, twitter:*, canonical, robots noindex
         root head: base og tags, CF beacon script (only if VITE_CF_ANALYTICS_TOKEN)
   --> withSecurityHeaders (CSP incl. cloudflareinsights hosts)
```

### Pattern 1: Pure meta builder (testable with bun)
Put in `frontend/src/lib/seo.ts` (already the home of pure SEO code, already tested):
```ts
export function paginaMeta(o: { titulo: string; descricao?: string; caminho: string;
  imagem?: string; noindex?: boolean; origem: string }) { /* returns {meta, links} */ }
```
Rules: title ≤ ~60 chars, description 120-160 chars, `og:title`, `og:description`, `og:url`, `og:image` override for product (absolute URL), `<link rel="canonical">` only for public routes, `{ name: "robots", content: "noindex, nofollow" }` for private routes. Origin: `VITE_SITE_URL` (build var, defaults to workers.dev in deploy), same as `__root.tsx`. Child route `meta` overrides root entries with the same `name`/`property` in TanStack Router [ASSUMED: dedupe behaviour; confirm by rendering and grepping HTML; tag `title` and `description` already override today because index/produtos set them].

### Pattern 2: Product page loader
`produto.$slug.tsx` currently has `head: () => title "Produto"` and no loader. Add `loader: async ({ params }) => ...` that fetches the products list server-side. Beware: in `server.ts` `API_ORIGIN` comes from `VITE_API_URL`; `apiFetch` uses `API_BASE` the same way and works on server (relative `/api` only in dev). Wrap in try/catch returning null (backend on Render may be asleep, as `nomesDosProdutos` already handles with an 8 s timeout); on null, fall back to generic meta. Seed the query cache (`queryClient.setQueryData(["produtos"], ...)`) or use `ensureQueryData` so the component does not refetch. Unknown slug: consider real 404 status (`notFound()`), currently soft 404 "Produto não encontrado" with 200. [ASSUMED: planner decides; recommended.]
Meta image for products: first of `imagensDoProduto(p)`; bundled assets resolve to hashed relative URLs, so prefix origin; if empty, use `/og-image.jpg`.

### Pattern 3: Conditional analytics beacon
In `__root.tsx` `head()`:
```ts
const CF_TOKEN = import.meta.env.VITE_CF_ANALYTICS_TOKEN as string | undefined;
scripts: CF_TOKEN ? [{ src: "https://static.cloudflareinsights.com/beacon.min.js",
  defer: true, "data-cf-beacon": JSON.stringify({ token: CF_TOKEN }) }] : [],
```
[ASSUMED: this is the documented manual snippet `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "..."}'>`; verify on https://developers.cloudflare.com/web-analytics/get-started/ at execution.] `vite.config.ts` already defines all `VITE_*` vars at build via `define`, so a new var needs only: `deploy-frontend.yml` Build env `VITE_CF_ANALYTICS_TOKEN: ${{ vars.VITE_CF_ANALYTICS_TOKEN }}` and a docs line in `docs/DEPLOY.md`. The beacon's own collection of page views on SPA route changes depends on the History API hook [ASSUMED: CF beacon tracks History API pushState by default; confirm in docs, the dashboard has an SPA toggle for the site entry]. The beacon posts to `https://cloudflareinsights.com/cdn-cgi/rum`.
CSP changes in `server.ts`: add `https://static.cloudflareinsights.com` to `script-src` and `https://cloudflareinsights.com` to `connect-src`, ideally only when the token is set (build var), per D-01 "only as needed". Note: Workers sites (not proxied through a CF zone) cannot use the one-click auto-injection, so manual snippet is required [ASSUMED].
Add a bun test for CSP builder: extract CSP assembly to a pure function in `seo.ts` or a new `csp.ts` (importing `server.ts` in tests is not viable: `import.meta.env`, worker imports).
Dev/preview note: `withSecurityHeaders` only applies in PROD, so test CSP with a production build (`bun build` + `wrangler dev`/`vite preview`), not `bun dev`.

### Anti-Patterns to Avoid
- Setting meta client-side (`useEffect`): invisible to bots/link previews.
- Adding the `sitemap` entries for private routes: `ROTAS_PUBLICAS` is already correct; add a test asserting no private route appears.
- Editing `routeTree.gen.ts` or `src/components/ui/`.
- Adding Tailwind colors outside oklch tokens (CLAUDE.md).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Contrast / a11y scan | manual eyeballing only | Lighthouse a11y + axe-core | Catches label/contrast/ARIA misses |
| Overflow detection | visual check | Playwright `document.documentElement.scrollWidth > clientWidth` at 360 px for every route | Deterministic |
| Image resizing | hand-edited files | one-off sharp/cwebp/avifenc script | Reproducible |
| Product-image variants for uploads | custom resizer | existing `supabaseSrcSet` (Supabase transform, webp) | Already in use |
| Analytics | custom page-view endpoint | CF Web Analytics | Cookieless, free, D-01 |

## Gap Audit (concrete, per requirement)

### QA-02: Meta per route (current state vs needed)
| Route | Current head | Gap |
|-------|--------------|-----|
| `__root` | title, description, og:title/description/type/locale/site_name/image(+w/h/alt), twitter:card | No `og:url`, no canonical, `twitter:title/description/image` absent (twitter falls back to og, OK) |
| `index` | title + long description | no canonical, og:title/description stay the short root text |
| `produtos`, `sobre`, `atendimento` | title + description | no canonical/og overrides |
| `privacidade`, `termos`, `trocas-e-devolucoes` | head present (not inspected line by line; verify description present) | canonical |
| `produto.$slug` | static `"Produto — Carolina Viapiana"` | no loader, no product title/description/og:image/canonical, JSON-LD `Product` absent (optional, price from `precos`) |
| `carrinho`, `pedidos` | title only | `noindex` missing |
| `admin` | `title "Admin"` | `noindex` missing |
| `checkout`, `pagamento.$pedidoId`, `perfil`, `rastreio.$pedidoId`, `login`, `cadastro`, `esqueci-senha`, `redefinir-senha` | NO `head()` at all (inherit root title/description and are indexable) | add title + `noindex` |
| 404 (`notFoundComponent`) | root meta | Add `noindex`; ensure 404 HTTP status (TanStack returns 404 for unmatched routes; verify with curl) |
Also `ROTAS_BLOQUEADAS` has `/rastreio/` (matches `rastreio.$pedidoId`) fine. `og:image` is `${SITE_URL}/og-image.jpg` (1200x630, 88 KB, committed in `public/`). With `VITE_SITE_URL` empty in dev, relative; in prod the deploy defaults to workers.dev, which is acceptable per D-02.
Verification: `curl -s URL/route | grep -E '<title>|robots|canonical|og:'` against `wrangler dev` or deployed workers.dev (public since 2026-12-17).

### QA-04: Images and LCP
- Hero (`routes/index.tsx:49-59`): `<picture>` with AVIF/WebP/JPEG and `fetchPriority="high"`, `width 1280/height 1600` attributes but actual files are 1066x1600 (aspect mismatch: attrs say 0.8, file is 0.666; harmless with `object-cover` but fix attrs). No `srcset`/`sizes`, so mobile pulls the 1066x1600 file (AVIF 84 KB). Gap: add 480/768/1066 widths in AVIF/WebP/JPEG with `sizes="100vw"`; heavy `opacity-60` overlay means quality can drop (AVIF q~45) and a ~480w variant could be ~15-25 KB. Also add `<link rel="preload" as="image" imagesrcset=... imagesizes="100vw" fetchpriority="high">` in the index route `head().links` [ASSUMED: works with TanStack `links`; confirm it renders]. The hero `animate-fade-up` on the h1 (opacity animation) can itself be the LCP element on mobile; check Lighthouse "LCP element"; if h1 text is the LCP, remove the delayed fade (`animationDelay: 250ms`) from the h1 [ASSUMED].
- Font LCP risk: Google Fonts stylesheet is render-blocking, CSP requires it; mitigation options: `font-display: swap` is already in the URL; limiting weights (`Cormorant 300;400;500;600` + `Inter 300;400;500;600` = 8 weights) to what is actually used reduces CSS/font bytes.
- Product images (bundled): `lib/produto-imagens.ts` imports 15 JPEGs (85-150 KB each, sizes not inspected; likely ~1000px+). `produtos.tsx`, `produto.$slug.tsx`, `AtendimentoForm.tsx` render with `width/height`, `loading="lazy"` (except `produto.$slug` main image, which should be eager + `fetchPriority="high"` as it is the page LCP), `srcSet` only via `supabaseSrcSet` which returns `undefined` for non-Supabase URLs, so bundled images get no srcset. Fix options: (a) generate `-400/-800` WebP variants for each of the 15 JPEGs with a one-off script and a `fotoSrcSet()` helper, or (b) upload them to Supabase Storage and drop the bundled map (data change, out of scope). Recommend (a), modest scope: 15 files x 2 widths.
- `AtendimentoForm` main photo is `loading="lazy"` while rendered on `/atendimento` above the fold: switch to eager when it is the first view.
- Unused/oversized assets: `src/assets/diffuser.png` (136 KB) and `src/assets/ant/` (≈550 KB) appear unused (verify with grep for imports; `ant/` looks like an old archive); not shipped unless imported, so no runtime impact. `logo.png` 216x144 RGBA 6 KB, already shrunk.
- Admin `<img>` at `admin.lazy.tsx:1465` (not public, low priority).
- Supabase transform `format=webp` requires Supabase image transformations (Pro plan) [ASSUMED: if the project is on Free, the transform URLs return errors/originals]. Verify an actual `?width=400&format=webp` URL returns image/webp before relying on it.

### QA-03: Accessibility
Found by grep (not yet measured; Lighthouse a11y was 100 on home only):
1. No skip-to-content link; `<main>` exists in only 8 routes (index, produtos, sobre, atendimento, carrinho, pedidos + ...). Not in: login, cadastro, esqueci/redefinir-senha, produto.$slug, perfil, checkout, pagamento, rastreio, legal pages (verify `PoliticaLayout`). Give each a `<main id="conteudo">`.
2. Header burger: has `aria-label` but no `aria-expanded`/`aria-controls`; mobile menu overlay has no focus trap, no Escape handler, no `role="dialog"`/`aria-modal`; close button is a `×` text char. The menu overlay and `AuthLinks` are fine otherwise.
3. Focus visibility: `styles.css` has no `focus-visible` rule (grep for "focus" returned nothing); many custom `<Link>`/`<button>` elements use only hover styles; `admin.lazy.tsx` inputs use `outline-none` + `focus:border-foreground` (border change only). Add a global `:focus-visible { outline: 2px solid var(--ring) ... }` in `styles.css` using existing oklch tokens.
4. Contrast: light mode `--muted-foreground: oklch(0.45 0 0)` on `0.99` is ~7:1 OK. Risky: `text-background/60` and `/70` on `bg-foreground` (e.g. `sobre.tsx:27,49,55,61`, `index.tsx:64`), `text-foreground/20` on placeholder initials (decorative, fine), `placeholder:text-muted-foreground/40` in admin, `group-hover:text-background/50`. Dark-mode `.dark` block exists with a blue-tinted palette (`oklch(0.129 0.042 264)`), which breaks "strict black-and-white"; check whether `.dark` is ever toggled before spending time on it. Measure with Lighthouse/axe, then raise opacity where < 4.5:1 (60% white on near-black ≈ 6.5:1, probably passes; `text-[10px]` text sizing is the bigger issue).
5. Micro text: `text-[10px]` with wide tracking on public pages (`index.tsx:125`), consider `text-xs` min.
6. Forms: `login`, `cadastro`, `checkout`, `perfil` labels not audited line by line; the audit script (axe) will list unlabeled inputs; `Label`/`htmlFor` wiring should be asserted by axe `label` rule.
7. `Reveal` hides content (`opacity-0`) until intersection; users with `prefers-reduced-motion` still get transitions; add `motion-reduce:` variants / media query in `styles.css` (also `animate-fade-up`). Content hidden if JS fails (SSR HTML has `opacity-0`): acceptable but note.
8. Duplicate landmark/heading: 404 and error components use `<h1>` OK. Footer rendered on every non-admin route in root; ensure `<footer>` landmark and that logo `alt=""` decorative image in Footer is right (it is).
9. `html lang="pt-BR"` present (good). Page `<title>` unique per route needed (ties into QA-02).
10. Image alt: all content images have `alt`; thumbnails use `alt=""` inside labelled buttons (fine); crossfade second image `aria-hidden` (fine).

### QA-01: Responsive at 360px
Grep found no fixed `w-[NNNpx]` widths in public routes; only in admin (`w-[140px]`, `max-w-[220px]`, tables wrapped in `overflow-x-auto`, so scroll is contained). Likely overflow candidates to verify with the script (not confirmed): `checkout.tsx` (770 lines, address/shipping grids), `pagamento.$pedidoId` pix/boleto view (long PIX copy-paste codes need `break-all`), `carrinho` line items with `whitespace-nowrap`, `rastreio.$pedidoId` timeline, `perfil`, Header `px-6` with logo + "Carolina Viapiana" text + burger on 360px (fits: 40px logo + text + 40px burger), admin (`grid-cols-2 sm:grid-cols-4` fine). Footer. Use script rather than guessing: for each route (admin without auth shows login gate; auth-only pages `perfil`, `pedidos`, `checkout`, `carrinho` need a token in `localStorage`; check `lib/auth.ts` key name, or mock `/api/*` with Playwright `route.fulfill`), set viewport 360x740 (also 768 and 1280), `await page.goto`, wait for network idle, assert `scrollWidth <= clientWidth` and screenshot to the scratchpad. Backend is not available locally without credentials; mock API with `page.route("**/api/**", ...)` for `/produtos`, `/aromas`, `/cart`, `/auth/me`.

## Common Pitfalls

### Pitfall 1: noindex plus robots Disallow conflict
Disallowing a URL in robots.txt prevents crawlers from reading its `noindex`. For D-05 pages decide: keep the Disallow (already done, blocks crawling) AND add `noindex` (helps if linked externally). Acceptable combination; mention in plan so nobody removes Disallow expecting noindex to work, or vice versa. [CITED: Google Search Central robots/noindex guidance, general knowledge]

### Pitfall 2: Product page loader breaks on API failure
Render's free backend can be asleep (sitemap already uses an 8 s timeout). A throwing loader would show the error boundary for the whole page. Catch and fall back to client query.

### Pitfall 3: CSP blocks beacon silently
Without `script-src`/`connect-src` additions the beacon is blocked and the dashboard stays empty with no build error. Add a CSP unit test and verify in a PROD build (CSP is not applied in dev).

### Pitfall 4: Meta duplicates
Child `meta` entries with a key already in root may render duplicates rather than override [ASSUMED]. Verify by `curl | grep -c 'og:title'` equals 1 per page after implementation; if duplicates, move shared tags out of root or use the builder everywhere.

### Pitfall 5: Hashed asset URLs in og:image
Bundled product images import to `/assets/difusor_vidro1-HASH.jpeg`: need absolute URL (origin + path). Only use for the product og:image; fall back to `/og-image.jpg`.

### Pitfall 6: Lighthouse variance
Local mobile throttled runs vary ±5 points; run 3 times and use the median. LCP < 2.5 s must be measured on the production-like build served by the worker (workers.dev deployed, or `wrangler dev` after `bun build`), not `bun dev`.

### Pitfall 7: `frozen-lockfile` in CI
Adding devDependencies requires committing an updated `bun.lock`, else CI and deploy fail.

## Code Examples

### Overflow check (Playwright script, standalone, run from `frontend/`)
```ts
// scripts/qa-overflow.ts  (bunx playwright is not a dependency; see Open Questions)
const ROTAS = ["/", "/produtos", "/produto/difusor-de-vidro", "/sobre", "/atendimento",
  "/privacidade", "/termos", "/trocas-e-devolucoes", "/carrinho", "/checkout", "/pedidos",
  "/perfil", "/login", "/cadastro", "/esqueci-senha", "/redefinir-senha", "/admin",
  "/pagamento/x", "/rastreio/x", "/rota-inexistente"];
for (const w of [360, 768, 1280]) for (const r of ROTAS) {
  await page.setViewportSize({ width: w, height: 740 });
  await page.goto(BASE + r, { waitUntil: "networkidle" });
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (over > 0) console.error(`OVERFLOW ${w}px ${r}: +${over}`);
}
```
Slug of product names: `slugify("Difusor de Vidro")` (see `lib/utils.ts`) , confirm actual output before hardcoding.

### Lighthouse (no install)
```bash
bunx lighthouse http://localhost:8787/ --form-factor=mobile --only-categories=accessibility,performance,seo \
  --chrome-flags="--headless=new" --output=json --output-path=$SCRATCH/lh-home.json
```
Needs a Chrome binary: none on PATH; point `CHROME_PATH` at the cached Playwright chromium (`~/.cache/ms-playwright/chromium-1248/chrome-linux*/chrome`) [ASSUMED path layout; verify].

### Image conversion (one-off, sharp example, run from a scratch dir, not committed to deps)
```ts
await sharp(src).resize({ width: w }).avif({ quality: 45 }).toFile(`${name}-${w}.avif`);
await sharp(src).resize({ width: w }).webp({ quality: 70 }).toFile(`${name}-${w}.webp`);
```

## State of the Art

| Old | Current | Impact |
|-----|---------|--------|
| Client-set document title | SSR `head()` with loaderData | Bots/previews see per-product meta |
| Google Analytics cookies | Cloudflare Web Analytics, cookieless | No consent banner needed for this tool [ASSUMED: LGPD view; the privacy page (`privacidade.tsx`) should mention analytics, check with Phase 12 legal text; flag to user] |

## Runtime State Inventory
Not a rename/refactor phase: omitted. (Note: Cloudflare Web Analytics site/token lives in the Cloudflare dashboard, not git; repo variable `VITE_CF_ANALYTICS_TOKEN` is GitHub-side state.)

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | CF beacon manual snippet format and `data-cf-beacon` JSON token; endpoint hosts `static.cloudflareinsights.com` and `cloudflareinsights.com` | Pattern 3 | CSP incomplete; no data |
| A2 | Workers (no proxied zone) cannot use CF auto-injection | Pattern 3 | Wasted manual step (low) |
| A3 | Beacon tracks SPA navigations via History API | Pattern 3 | Only first page view counted; success criterion 4 ("page views recorded") still met |
| A4 | Child route meta overrides same-key root meta without duplicating | Pitfall 4 | Duplicate tags; need root refactor |
| A5 | Supabase `format=webp` transform available on the project's plan | QA-04 | `supabaseSrcSet` URLs fail; images break for admin uploads (existing behaviour, check) |
| A6 | `<link rel=preload imagesrcset>` renders via TanStack `links` | QA-04 | Skip preload (hero already has fetchpriority high) |
| A7 | Hero h1 `animate-fade-up` may be the LCP element | QA-04 | Wrong optimisation target; confirm with Lighthouse LCP element |
| A8 | Playwright package version compatible with cached chromium-1248; chrome path for Lighthouse | Validation | Needs `bunx playwright install` (network) |
| A9 | 404 returns HTTP 404 via TanStack | QA-02 | Soft 404 indexable |
| A10 | Analytics should be mentioned in privacy policy | State of the Art | Legal gap; user/Phase 12 decision |

## Open Questions (RESOLVED)

> Resolved by the planner (2026-12-17): no Playwright/axe deps (CDP script + bunx lighthouse); unknown slug -> notFound() when backend answered; privacy sentence only if POLITICAS_VERSAO unchanged, no bump; meta override verified in TanStack headContentUtils (deepest match wins).

1. **Add Playwright/axe as devDependencies or keep verification as a manual script?**
   - Known: CI runs `bun test`, lint, build only; chromium is cached locally; no e2e infra exists.
   - Recommendation: keep QA scripts out of CI (manual phase gate, `frontend/scripts/qa-*.ts`), do not add deps; use `bunx playwright` / `bunx lighthouse`. Pure-function logic stays in bun tests.
2. **Real 404 for unknown product slug?** Recommend yes via `notFound()` in the loader.
3. **Privacy policy mention of analytics (A10)** requires user/legal confirmation; propose a one-line addition flagged for review since `privacidade.tsx` content has a `POLITICAS_VERSAO` consent version (changing text may bump version and the deploy gate "Wait for backend to accept the policy version"; do NOT bump the version in this phase without the backend change).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| bun | tests/build | ✓ | (present, CI uses it) | — |
| bunx | lighthouse/playwright | ✓ /usr/bin/bunx | — | npx ✓ |
| lighthouse | QA-03/04 gate | ✓ via bunx | 13.9.0 | — |
| Chromium (Playwright cache) | Lighthouse, overflow script | ✓ chromium-1248 + headless_shell | 1248 | `bunx playwright install chromium` |
| Playwright package | overflow/axe | ✗ not in package.json | — | install into scratch dir |
| sharp / cwebp / avifenc | image variants | ✗ sharp not in node_modules (not checked: cwebp, avifenc, magick) | — | install sharp in a scratch dir |
| Python PIL | image variants fallback | ✓ Pillow 13.0.0 (WebP yes; AVIF support unverified) | — | — |
| Cloudflare dashboard token | QA-05 live data | ✗ (human step) | — | code works without token |
| Backend API locally | real data in routes | ✗/unknown (Supabase creds) | — | mock `/api/*` in Playwright |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `bun test` (bun:test), existing: `src/lib/seo.test.ts`, `src/lib/loja.test.ts` |
| Config file | none (bun defaults); CI step "Unit tests (bun test)" in `.github/workflows/ci.yml` |
| Quick run command | `cd frontend && bun test src/lib/seo.test.ts` |
| Full suite command | `cd frontend && bun test && bun run lint && bun run build` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| QA-02 | `paginaMeta` emits title/desc/canonical/og:url; `noindex` for private | unit | `bun test src/lib/seo.test.ts` | extend existing |
| QA-02 | Every public route in `ROTAS_PUBLICAS` sitemap; no private route in sitemap | unit | same | extend |
| QA-02 | SSR HTML has one `<title>`, canonical, robots noindex on private routes | smoke | `curl -s $BASE/carrinho | grep -c 'noindex'` against built worker | ❌ Wave 0 script |
| QA-05 | CSP includes beacon hosts only when token set; no `<script>` when unset | unit | `bun test src/lib/csp.test.ts` (new pure CSP builder) | ❌ Wave 0 |
| QA-01 | No horizontal overflow at 360/768/1280 on every route | e2e (manual gate) | `bun scripts/qa-overflow.ts` (Playwright, mocked API) | ❌ Wave 0 |
| QA-03 | Lighthouse a11y ≥ 90 on home + axe violations 0 on public routes | manual gate | `bunx lighthouse ...` | ❌ |
| QA-04 | Lighthouse mobile LCP < 2.5 s home | manual gate (median of 3) | `bunx lighthouse ...` | ❌ |
| QA-04 | Image variants exist and `srcset` helper returns widths | unit | `bun test src/lib/utils.test.ts` | ❌ Wave 0 |
| QA-05 | Page view visible in CF dashboard | manual-only (needs token, human) | n/a | n/a |

### Sampling Rate
- **Per task commit:** `bun test src/lib/seo.test.ts` (< 5 s)
- **Per wave merge:** `bun test && bun run lint && bun run build`
- **Phase gate:** full suite green, overflow script clean, Lighthouse a11y ≥ 90 / LCP < 2.5 s on production-like build

### Wave 0 Gaps
- [ ] `src/lib/csp.ts` + `csp.test.ts` (extract CSP builder from `server.ts`; keep behaviour identical)
- [ ] `src/lib/seo.ts` `paginaMeta` + tests
- [ ] `frontend/scripts/qa-overflow.ts` (Playwright, mocked API)
- [ ] Image variant generation script + `srcset` helper tests

## Security Domain

### Applicable ASVS Categories (level 1)
| Category | Applies | Standard Control |
|----------|---------|-----------------|
| V2/V3 Authentication/Session | no (no change) | — |
| V4 Access Control | no | `noindex` is not access control; private pages already gated by auth |
| V5 Input Validation | yes (product slug, loader) | slug used only for lookup via `slugify`; escape any value into meta: React escapes meta content; JSON-LD must use `JSON.stringify` and escape `<` |
| V14 Config / headers | yes | CSP widened minimally; keep `object-src 'none'`, no wildcard `*.cloudflare.com` |

### Known Threat Patterns
| Pattern | STRIDE | Mitigation |
|---------|--------|------------|
| CSP over-broadening for analytics | Tampering | allow exact hosts only, conditionally on token |
| Third-party script injection via beacon | Tampering | single known host; token is public by design (not a secret) |
| JSON-LD XSS from product names | Tampering | `JSON.stringify` + replace `<` with `\u003c` |
| Analytics privacy / LGPD | Information disclosure | cookieless tool; mention in privacy policy (A10) |
| Token is public (client-side) | — | OK; not a secret; do not confuse with `CLOUDFLARE_API_TOKEN` secret |

## Project Constraints (from CLAUDE.md)
- Package manager `bun`; commands from `frontend/`: `bun dev`, `bun build`, `bun lint`, `bun format`.
- Never edit `src/routeTree.gen.ts`; do not modify `src/components/ui/` (wrap instead).
- Do not add Tailwind/TanStack/React/Cloudflare plugins twice in `vite.config.ts`.
- Design: strict B/W oklch palette (new colors in `:root`, `.dark`, `@theme inline`), near-flat radius 0.125rem, Cormorant Garamond + Inter.
- No hardcoded products (API). WhatsApp only for questions, never orders.
- Memory: commits must NOT include Co-Authored-By trailers (user memory rule overrides default attribution); workers_dev is true in `wrangler.jsonc` (site is public).
- Orders 503 without MP + ME credentials (checkout is still reachable for layout testing).

## Sources

### Primary (HIGH, local verification)
- Repo files: `frontend/src/server.ts`, `lib/seo.ts`, `lib/seo.test.ts`, `routes/__root.tsx`, `routes/index.tsx`, `routes/produto.$slug.tsx`, `routes/produtos.tsx`, `components/Header.tsx`, `components/AtendimentoForm.tsx`, `lib/produto-imagens.ts`, `lib/utils.ts`, `.github/workflows/ci.yml`, `deploy-frontend.yml`, `docs/issues.md` (Issues 11-12), `wrangler.jsonc`, `vite.config.ts`
- `bunx --bun lighthouse --version` → 13.9.0; `~/.cache/ms-playwright` contents

### Secondary / Tertiary (LOW, not fetched this session)
- Cloudflare Web Analytics docs (beacon snippet, SPA, CSP hosts): training knowledge only, see A1-A3; verify at developers.cloudflare.com/web-analytics
- TanStack Router head/meta dedupe behaviour (A4)

## Metadata
**Confidence breakdown:**
- Standard stack / tooling: HIGH (local checks)
- Codebase gaps: MEDIUM-HIGH (greps and file reads; overflow/contrast not measured, only candidates)
- Analytics + CSP specifics: LOW-MEDIUM (unverified against live docs)
- Pitfalls: MEDIUM

**Research date:** 2026-12-17
**Valid until:** 2027-01-16
