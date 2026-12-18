// robots.txt e sitemap.xml gerados pelo worker (src/server.ts) com a origem
// da própria requisição: funcionam no workers.dev e no domínio próprio sem
// configuração. Funções puras para testar com bun test.
import { slugify } from "@/lib/utils";

export const MARCA = "Carolina Viapiana";

// Origem pública do site, sem barra final; vazia em dev e no bun test.
export const SITE_URL = (
  ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_SITE_URL as
    string | undefined) ?? ""
).replace(/\/+$/, "");

// Páginas públicas e indexáveis (sem conta, carrinho ou pedido).
export const ROTAS_PUBLICAS = [
  "/",
  "/produtos",
  "/sobre",
  "/atendimento",
  "/privacidade",
  "/termos",
  "/trocas-e-devolucoes",
] as const;

// Páginas privadas ou de fluxo de compra: fora dos buscadores.
// Mantêm Disallow no robots.txt e também noindex na própria página.
export const ROTAS_BLOQUEADAS = [
  "/admin",
  "/carrinho",
  "/checkout",
  "/pagamento/",
  "/pedidos",
  "/rastreio/",
  "/perfil",
  "/login",
  "/cadastro",
  "/esqueci-senha",
  "/redefinir-senha",
];

export function robotsTxt(origem: string): string {
  return [
    "User-agent: *",
    "Allow: /",
    ...ROTAS_BLOQUEADAS.map((rota) => `Disallow: ${rota}`),
    "",
    `Sitemap: ${origem}/sitemap.xml`,
    "",
  ].join("\n");
}

function escaparXml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function sitemapXml(origem: string, nomesProdutos: string[]): string {
  const caminhos = [
    ...ROTAS_PUBLICAS,
    ...[...new Set(nomesProdutos.map(slugify).filter(Boolean))].map((s) => `/produto/${s}`),
  ];
  const urls = caminhos
    .map((caminho) => `  <url><loc>${escaparXml(origem + caminho)}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export type OpcoesMeta = {
  titulo: string;
  descricao?: string;
  caminho: string;
  imagem?: string;
  imagemAlt?: string;
  noindex?: boolean;
};

type MetaTag =
  { title: string } | { name: string; content: string } | { property: string; content: string };
type LinkTag = { rel: string; href: string };

export function paginaMeta(
  o: OpcoesMeta,
  origem: string = SITE_URL,
): { meta: MetaTag[]; links: LinkTag[] } {
  const titulo = o.titulo.includes(MARCA) ? o.titulo : `${o.titulo} — ${MARCA}`;
  const meta: MetaTag[] = [{ title: titulo }];
  if (o.descricao) meta.push({ name: "description", content: o.descricao });
  meta.push({ property: "og:title", content: titulo });
  if (o.descricao) meta.push({ property: "og:description", content: o.descricao });

  if (o.imagem) {
    const src = /^https?:\/\//.test(o.imagem) ? o.imagem : `${origem}${o.imagem}`;
    meta.push(
      { property: "og:image", content: src },
      { property: "og:image:alt", content: o.imagemAlt ?? o.titulo },
    );
  } else {
    meta.push(
      { property: "og:image", content: `${origem}/og-image.jpg` },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Difusor de varetas Carolina Viapiana" },
    );
  }

  const links: LinkTag[] = [];
  if (o.noindex) {
    meta.push({ name: "robots", content: "noindex, nofollow" });
  } else if (origem) {
    const url = `${origem}${o.caminho}`;
    meta.push({ property: "og:url", content: url });
    links.push({ rel: "canonical", href: url });
  }
  return { meta, links };
}

export function resumirTexto(texto: string, max = 155): string {
  const limpo = texto.replace(/\s+/g, " ").trim();
  if (limpo.length <= max) return limpo;
  const corte = limpo.slice(0, max - 1);
  const espaco = corte.lastIndexOf(" ");
  return `${(espaco > 0 ? corte.slice(0, espaco) : corte).trimEnd()}…`;
}
