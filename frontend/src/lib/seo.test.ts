import { describe, expect, test } from "bun:test";
import { ROTAS_PUBLICAS, robotsTxt, sitemapXml } from "./seo";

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
