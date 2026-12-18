import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { cfBeaconScripts } from "./lib/analytics";
import { montarCsp } from "./lib/csp";
import { robotsTxt, sitemapXml } from "./lib/seo";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

// Origem do backend em produção (ex.: https://api.exemplo.com); em dev o /api
// é proxy do Vite na mesma origem e a variável fica vazia.
const API_ORIGIN = (() => {
  const url = import.meta.env.VITE_API_URL as string | undefined;
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
})();

const CSP = montarCsp({
  apiOrigin: API_ORIGIN,
  analytics:
    cfBeaconScripts(import.meta.env.VITE_CF_ANALYTICS_TOKEN as string | undefined).length > 0,
});

const SECURITY_HEADERS: Record<string, string> = {
  "Content-Security-Policy": CSP,
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
};

function withSecurityHeaders(response: Response): Response {
  // Só em produção: em dev o HMR do Vite usa websocket/inline que a CSP quebraria
  if (!import.meta.env.PROD) return response;
  const headers = new Headers(response.headers);
  for (const [nome, valor] of Object.entries(SECURITY_HEADERS)) {
    headers.set(nome, valor);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m as { default?: ServerEntry }).default ?? (m as unknown as ServerEntry),
    );
  }
  return serverEntryPromise;
}

function brandedErrorResponse(): Response {
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isCatastrophicSsrErrorBody(body: string, responseStatus: number): boolean {
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return false;
  }

  if (!payload || Array.isArray(payload) || typeof payload !== "object") {
    return false;
  }

  const fields = payload as Record<string, unknown>;
  const expectedKeys = new Set(["message", "status", "unhandled"]);
  if (!Object.keys(fields).every((key) => expectedKeys.has(key))) {
    return false;
  }

  return (
    fields.unhandled === true &&
    fields.message === "HTTPError" &&
    (fields.status === undefined || fields.status === responseStatus)
  );
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isCatastrophicSsrErrorBody(body, response.status)) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return brandedErrorResponse();
}

// Nomes dos produtos ativos para o sitemap; falha do backend (ex.: Render
// acordando) não derruba o sitemap, só deixa de fora as páginas de produto.
async function nomesDosProdutos(): Promise<string[]> {
  if (!API_ORIGIN) return [];
  try {
    const res = await fetch(`${API_ORIGIN}/api/produtos`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return [];
    const produtos = (await res.json()) as { nome?: unknown }[];
    return produtos.map((p) => p.nome).filter((n): n is string => typeof n === "string");
  } catch {
    return [];
  }
}

// robots.txt e sitemap.xml com a origem da requisição (workers.dev hoje,
// domínio próprio na Fase 14) — null para qualquer outra rota.
async function rotaSeo(request: Request): Promise<Response | null> {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const url = new URL(request.url);
  if (url.pathname === "/robots.txt") {
    return new Response(robotsTxt(url.origin), {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "public, max-age=3600",
      },
    });
  }
  if (url.pathname === "/sitemap.xml") {
    return new Response(sitemapXml(url.origin, await nomesDosProdutos()), {
      headers: {
        "content-type": "application/xml; charset=utf-8",
        "cache-control": "public, max-age=3600",
      },
    });
  }
  return null;
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const seo = await rotaSeo(request);
      if (seo) return withSecurityHeaders(seo);
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return withSecurityHeaders(await normalizeCatastrophicSsrResponse(response));
    } catch (error) {
      console.error(error);
      return withSecurityHeaders(brandedErrorResponse());
    }
  },
};
