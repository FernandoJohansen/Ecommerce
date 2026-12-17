import { describe, expect, test } from "bun:test";
import {
  LOJA,
  PLACEHOLDER,
  campoPendente,
  mensagemPedido,
  possuiPlaceholders,
  temWhatsapp,
  whatsappLink,
} from "./loja";

const numero = LOJA.whatsapp.replace(/\D/g, "");

describe("whatsappLink", () => {
  test("sem mensagem retorna apenas a base", () => {
    expect(whatsappLink()).toBe(`https://wa.me/${numero}`);
  });

  test("codifica a mensagem com encodeURIComponent", () => {
    const msg = "Olá! Pedido #AB12 & mais";
    expect(whatsappLink(msg)).toBe(`https://wa.me/${numero}?text=${encodeURIComponent(msg)}`);
    expect(whatsappLink(msg)).toContain("%20");
    expect(whatsappLink(msg)).toContain("%26");
    expect(whatsappLink(msg)).toContain("%23");
  });

  test("mensagem com URL ou barra permanece dentro da query", () => {
    const url = whatsappLink("https://evil.example/x");
    expect(url.startsWith("https://wa.me/")).toBe(true);
    expect(url.split("?")[0]).toBe(`https://wa.me/${numero}`);
    expect(url).not.toContain("?text=https://");
  });

  test("numero contem apenas digitos", () => {
    expect(numero).toMatch(/^\d*$/);
    expect(whatsappLink()).toMatch(/^https:\/\/wa\.me\/\d*$/);
  });
});

describe("mensagemPedido", () => {
  test("contem apenas o codigo curto do pedido", () => {
    const m = mensagemPedido("abcdef12-3456-7890-abcd-ef1234567890");
    expect(m).toContain("Olá! Sobre o pedido #ABCDEF12");
    expect(m).not.toContain("3456");
  });
});

describe("campoPendente", () => {
  test("placeholder e vazio sao pendentes", () => {
    expect(campoPendente(PLACEHOLDER)).toBe(true);
    expect(campoPendente("  ")).toBe(true);
    expect(campoPendente("contato@exemplo.com")).toBe(false);
  });
});

describe("temWhatsapp", () => {
  test("so e true com 12 ou 13 digitos em LOJA.whatsapp", () => {
    expect(temWhatsapp()).toBe(/^\d{12,13}$/.test(numero));
  });
});

describe("possuiPlaceholders", () => {
  test("reflete a presenca de PLACEHOLDER em LOJA", () => {
    const tem = JSON.stringify(LOJA).includes(PLACEHOLDER);
    expect(possuiPlaceholders()).toBe(tem);
  });
});
