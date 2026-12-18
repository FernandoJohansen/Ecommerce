import { describe, expect, test } from "bun:test";
import { fotoSrcSet, montarSrcSet, supabaseSrcSet } from "./utils";

const SUPA = "https://x.supabase.co/storage/v1/object/public/p/f.jpg";

describe("montarSrcSet", () => {
  test("ordena por largura crescente", () => {
    expect(montarSrcSet({ 960: "/b.webp", 480: "/a.webp" })).toBe("/a.webp 480w, /b.webp 960w");
  });
  test("vazio devolve string vazia", () => {
    expect(montarSrcSet({})).toBe("");
  });
});

describe("fotoSrcSet", () => {
  test("URL do Supabase usa a API de transformacao", () => {
    expect(fotoSrcSet(SUPA, {})).toBe(supabaseSrcSet(SUPA));
    expect(fotoSrcSet(SUPA, {})).toContain("?width=400&format=webp 400w");
  });
  test("repassa larguras customizadas", () => {
    expect(fotoSrcSet(SUPA, {}, [96, 192])).toBe(supabaseSrcSet(SUPA, [96, 192]));
    expect(fotoSrcSet(SUPA, {}, [96, 192])).toContain("96w");
  });
  test("foto embutida usa o mapa", () => {
    expect(fotoSrcSet("/assets/a.jpeg", { "/assets/a.jpeg": "/a.webp 480w" })).toBe("/a.webp 480w");
  });
  test("URL desconhecida devolve undefined", () => {
    expect(fotoSrcSet("/assets/desconhecida.jpeg", {})).toBeUndefined();
  });
});
