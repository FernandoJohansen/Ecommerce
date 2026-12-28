import { describe, expect, test } from "bun:test";
import { montarCsp } from "./csp";

const ATUAL = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://*.mercadopago.com https://*.mlstatic.com https://*.mercadolibre.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: https://*.supabase.co https://*.mercadopago.com https://*.mlstatic.com",
  "connect-src 'self' https://viacep.com.br https://*.mercadopago.com https://*.mercadolibre.com https://*.mlstatic.com",
  "frame-src https://*.mercadopago.com https://*.mercadolibre.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

describe("montarCsp", () => {
  test("sem API e sem analytics é a CSP base", () => {
    expect(montarCsp({ apiOrigin: null, analytics: false })).toBe(ATUAL);
  });

  test("inclui a origem da API em connect-src", () => {
    expect(montarCsp({ apiOrigin: "https://api.example", analytics: false })).toContain(
      "connect-src 'self' https://api.example ",
    );
  });

  test("analytics abre só os dois hosts da Cloudflare", () => {
    const on = montarCsp({ apiOrigin: null, analytics: true });
    expect(on).toContain("https://static.cloudflareinsights.com");
    expect(on).toContain("https://cloudflareinsights.com");
    const script = on.split("; ").find((d) => d.startsWith("script-src"))!;
    const connect = on.split("; ").find((d) => d.startsWith("connect-src"))!;
    expect(script).toContain("https://static.cloudflareinsights.com");
    expect(connect).toContain("https://cloudflareinsights.com");
    expect(montarCsp({ apiOrigin: null, analytics: false })).not.toContain("cloudflareinsights");
  });

  test("mantém object-src e frame-ancestors fechados, sem curingas", () => {
    for (const analytics of [false, true]) {
      const csp = montarCsp({ apiOrigin: "https://api.example", analytics });
      expect(csp).toContain("object-src 'none'");
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).not.toContain("*.cloudflare");
      expect(csp).not.toMatch(/ \* /);
    }
  });
});
