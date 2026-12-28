import { describe, expect, test } from "bun:test";
import { ehNovaVisita } from "./visitas";

const HOST = "carolinaviapiana.com.br";

describe("ehNovaVisita", () => {
  test("chegada direta ou de outro site conta", () => {
    expect(ehNovaVisita("navigate", "", HOST)).toBe(true);
    expect(ehNovaVisita("navigate", "https://www.instagram.com/", HOST)).toBe(true);
  });
  test("navegação interna, recarregar e voltar não contam", () => {
    expect(ehNovaVisita("navigate", `https://${HOST}/produtos`, HOST)).toBe(false);
    expect(ehNovaVisita("reload", "", HOST)).toBe(false);
    expect(ehNovaVisita("back_forward", "https://google.com/", HOST)).toBe(false);
  });
});
