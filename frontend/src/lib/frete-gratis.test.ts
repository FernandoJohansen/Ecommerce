import { describe, expect, test } from "bun:test";
import { mensagemProgresso } from "./frete-gratis";

const itens = (...valores: (number | null)[]) => valores.map((v) => ({ subtotal_centavos: v }));

describe("mensagemProgresso", () => {
  test("sem carrinho utilizável, fica o anúncio fixo", () => {
    expect(mensagemProgresso(undefined)).toBeNull();
    expect(mensagemProgresso([])).toBeNull();
    expect(mensagemProgresso(itens(10000, null))).toBeNull();
  });
  test("abaixo do mínimo mostra quanto falta", () => {
    expect(mensagemProgresso(itens(12000, 10000))).toMatch(/^Faltam R\$\s80,00 para/);
    expect(mensagemProgresso(itens(29999))).toMatch(/R\$\s0,01/);
  });
  test("a partir de R$ 300 exatos o frete é grátis", () => {
    expect(mensagemProgresso(itens(30000))).toBe("Você ganhou frete grátis");
  });
});
