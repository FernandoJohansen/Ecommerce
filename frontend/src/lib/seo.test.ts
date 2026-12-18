import { describe, expect, test } from "bun:test";
import {
  MARCA,
  ROTAS_BLOQUEADAS,
  ROTAS_PUBLICAS,
  paginaMeta,
  resumirTexto,
  robotsTxt,
  sitemapXml,
} from "./seo";

const ORIGEM = "https://loja.example";

describe("robotsTxt", () => {
  test("aponta o sitemap na mesma origem", () => {
    expect(robotsTxt(ORIGEM)).toContain(`Sitemap: ${ORIGEM}/sitemap.xml`);
  });

  test("bloqueia admin, checkout e pagamento", () => {
    const txt = robotsTxt(ORIGEM);
    expect(txt).toContain("Disallow: /admin");
    expect(txt).toContain("Disallow: /checkout");
    expect(txt).toContain("Disallow: /pagamento/");
  });

  test("não bloqueia páginas públicas", () => {
    const txt = robotsTxt(ORIGEM);
    for (const rota of ROTAS_PUBLICAS.filter((r) => r !== "/")) {
      expect(txt).not.toContain(`Disallow: ${rota}\n`);
    }
  });
});

describe("sitemapXml", () => {
  test("lista páginas públicas e produtos com URL absoluta", () => {
    const xml = sitemapXml(ORIGEM, ["Difusor de Vidro", "Home Spray"]);
    expect(xml).toContain(`<loc>${ORIGEM}/</loc>`);
    expect(xml).toContain(`<loc>${ORIGEM}/privacidade</loc>`);
    expect(xml).toContain(`<loc>${ORIGEM}/produto/difusor-de-vidro</loc>`);
    expect(xml).toContain(`<loc>${ORIGEM}/produto/home-spray</loc>`);
    expect(xml).not.toContain("/checkout");
  });

  test("remove produtos repetidos e escapa XML", () => {
    const xml = sitemapXml("https://a.example/?x=1&y=2", ["Varetas", "Varetas"]);
    expect(xml.match(/produto\/varetas/g)?.length).toBe(1);
    expect(xml).toContain("&amp;");
    expect(xml).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;)/);
  });

  test("sem produtos ainda lista as páginas públicas", () => {
    const xml = sitemapXml(ORIGEM, []);
    expect(xml.match(/<url>/g)?.length).toBe(ROTAS_PUBLICAS.length);
  });
});

describe("sitemapXml e rotas privadas", () => {
  test("nunca lista rota privada", () => {
    const xml = sitemapXml(ORIGEM, ["Difusor"]);
    for (const rota of ROTAS_BLOQUEADAS) {
      expect(xml).not.toContain(`${ORIGEM}${rota}`);
    }
  });
});

type Meta = Record<string, string>;
const achar = (meta: Meta[], chave: "name" | "property", valor: string) =>
  meta.find((m) => m[chave] === valor);

describe("paginaMeta", () => {
  test("página pública: título, descrição, og e canonical", () => {
    const r = paginaMeta({ titulo: "Produtos", descricao: "D", caminho: "/produtos" }, ORIGEM);
    const meta = r.meta as Meta[];
    expect(meta).toContainEqual({ title: `Produtos — ${MARCA}` });
    expect(achar(meta, "name", "description")?.content).toBe("D");
    expect(achar(meta, "property", "og:title")?.content).toBe(`Produtos — ${MARCA}`);
    expect(achar(meta, "property", "og:description")?.content).toBe("D");
    expect(achar(meta, "property", "og:url")?.content).toBe(`${ORIGEM}/produtos`);
    expect(r.links).toEqual([{ rel: "canonical", href: `${ORIGEM}/produtos` }]);
  });

  test("não duplica a marca no título", () => {
    const r = paginaMeta({ titulo: `Sobre | ${MARCA}`, caminho: "/sobre" }, ORIGEM);
    expect(r.meta).toContainEqual({ title: `Sobre | ${MARCA}` });
  });

  test("noindex: robots, sem og:url nem canonical", () => {
    const r = paginaMeta({ titulo: "Login", caminho: "/login", noindex: true }, ORIGEM);
    const meta = r.meta as Meta[];
    expect(achar(meta, "name", "robots")?.content).toBe("noindex, nofollow");
    expect(achar(meta, "property", "og:url")).toBeUndefined();
    expect(r.links).toEqual([]);
  });

  test("origem vazia (dev): sem og:url nem canonical", () => {
    const r = paginaMeta({ titulo: "Sobre", descricao: "D", caminho: "/sobre" }, "");
    expect(achar(r.meta as Meta[], "property", "og:url")).toBeUndefined();
    expect(r.links).toEqual([]);
    expect(achar(r.meta as Meta[], "name", "description")).toBeDefined();
  });

  test("imagem própria: URL absoluta, alt e sem dimensões", () => {
    const r = paginaMeta(
      { titulo: "Difusor", caminho: "/produto/x", imagem: "/assets/x.jpeg" },
      ORIGEM,
    );
    const meta = r.meta as Meta[];
    expect(achar(meta, "property", "og:image")?.content).toBe(`${ORIGEM}/assets/x.jpeg`);
    expect(achar(meta, "property", "og:image:alt")?.content).toBe("Difusor");
    expect(achar(meta, "property", "og:image:width")).toBeUndefined();
    expect(achar(meta, "property", "og:image:height")).toBeUndefined();
    const abs = paginaMeta(
      { titulo: "D", caminho: "/", imagem: "https://cdn.example/a.jpg" },
      ORIGEM,
    );
    expect(achar(abs.meta as Meta[], "property", "og:image")?.content).toBe(
      "https://cdn.example/a.jpg",
    );
  });

  test("sem imagem: padrão 1200x630", () => {
    const meta = paginaMeta({ titulo: "Sobre", caminho: "/sobre" }, ORIGEM).meta as Meta[];
    expect(achar(meta, "property", "og:image")?.content).toBe(`${ORIGEM}/og-image.jpg`);
    expect(achar(meta, "property", "og:image:width")?.content).toBe("1200");
    expect(achar(meta, "property", "og:image:height")?.content).toBe("630");
    expect(achar(meta, "property", "og:image:alt")?.content).toBe(
      "Difusor de varetas Carolina Viapiana",
    );
  });

  test("sem descrição: não emite description", () => {
    const meta = paginaMeta({ titulo: "Sobre", caminho: "/sobre" }, ORIGEM).meta as Meta[];
    expect(achar(meta, "name", "description")).toBeUndefined();
    expect(achar(meta, "property", "og:description")).toBeUndefined();
  });
});

describe("resumirTexto", () => {
  test("colapsa espaços e mantém texto curto", () => {
    expect(resumirTexto("a   b\n c")).toBe("a b c");
  });
  test("corta no último espaço e adiciona reticências", () => {
    const r = resumirTexto("palavra ".repeat(40), 50);
    expect(r.length).toBeLessThanOrEqual(50);
    expect(r.endsWith("…")).toBe(true);
    expect(r).not.toContain("palavr…");
  });
});
