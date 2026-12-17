// robots.txt e sitemap.xml gerados pelo worker (src/server.ts) com a origem
// da própria requisição: funcionam no workers.dev e no domínio próprio sem
// configuração. Funções puras para testar com bun test.
import { slugify } from "@/lib/utils";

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
const ROTAS_BLOQUEADAS = [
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
