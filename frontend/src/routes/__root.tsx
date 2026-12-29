import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";

import { BannerFreteGratis, BarraFreteGratis } from "@/components/BannerFreteGratis";
import { Footer } from "@/components/Footer";
import { cfBeaconScripts } from "@/lib/analytics";
import { SITE_URL } from "@/lib/seo";
import { contarPagina } from "@/lib/visitas";
import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <main
      id="conteudo"
      className="flex min-h-screen items-center justify-center bg-background px-4"
    >
      <div className="max-w-md text-center">
        <span className="text-xs uppercase tracking-[0.4em] text-muted-foreground">Erro 404</span>
        <h1 className="serif mt-4 text-6xl">Página não encontrada</h1>
        <p className="mt-4 text-sm text-muted-foreground">
          A página que você procura não existe ou foi movida.
        </p>
        <div className="mt-10">
          <Link
            to="/"
            className="inline-flex items-center justify-center border border-foreground bg-foreground px-8 py-4 text-xs uppercase tracking-[0.3em] text-background transition-colors hover:bg-transparent hover:text-foreground"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    </main>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <span className="text-xs uppercase tracking-[0.4em] text-muted-foreground">Erro</span>
        <h1 className="serif mt-4 text-4xl">Algo deu errado</h1>
        <p className="mt-4 text-sm text-muted-foreground">
          Tivemos um problema ao carregar esta página. Tente novamente ou volte ao início.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center border border-foreground bg-foreground px-8 py-4 text-xs uppercase tracking-[0.3em] text-background transition-colors hover:bg-transparent hover:text-foreground"
          >
            Tentar novamente
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center border border-foreground px-8 py-4 text-xs uppercase tracking-[0.3em] text-foreground transition-colors hover:bg-foreground hover:text-background"
          >
            Voltar ao início
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Carolina Viapiana — Perfumando Ambientes" },
      {
        name: "description",
        content:
          "Difusores artesanais, home sprays e refis. Aromas exclusivos para perfumar seu ambiente. Ponta Grossa-PR.",
      },
      { property: "og:title", content: "Carolina Viapiana" },
      {
        property: "og:description",
        content:
          "Difusores artesanais, home sprays e refis. Aromas exclusivos para perfumar seu ambiente.",
      },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "pt_BR" },
      { property: "og:site_name", content: "Carolina Viapiana" },
      // Prévia ao compartilhar no WhatsApp/Instagram/Facebook: a imagem
      // precisa de URL absoluta (VITE_SITE_URL, definida no deploy)
      { property: "og:image", content: `${SITE_URL}/og-image.jpg` },
      { property: "og:image:alt", content: "Difusor de varetas Carolina Viapiana" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    // Beacon do Cloudflare Web Analytics só com VITE_CF_ANALYTICS_TOKEN no build.
    scripts: cfBeaconScripts(import.meta.env.VITE_CF_ANALYTICS_TOKEN as string | undefined),
    links: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      // Fontes direto no <head> (não por @import no CSS): baixam em paralelo
      // com o CSS do app em vez de depois dele, adiantando o primeiro paint.
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400;500;600&family=Inter:wght@300;400;500;600&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:bg-foreground focus:px-4 focus:py-2 focus:text-background"
        >
          Pular para o conteúdo
        </a>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => contarPagina(pathname), [pathname]);

  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
      {!(pathname === "/admin" || pathname.startsWith("/admin/")) && (
        <>
          <BannerFreteGratis />
          <Footer />
          <BarraFreteGratis />
        </>
      )}
    </QueryClientProvider>
  );
}
