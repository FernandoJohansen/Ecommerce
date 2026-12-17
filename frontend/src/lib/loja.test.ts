import { describe, expect, test } from "bun:test";
import {
  LOJA,
  PLACEHOLDER,
  campoPendente,
  dadosLojaCompletos,
  lojaCompleta,
  mensagemPedido,
  possuiPlaceholders,
  temWhatsapp,
  whatsappLink,
  whatsappValido,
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

describe("whatsappValido", () => {
  test("aceita 55 + DDD + numero, com ou sem mascara", () => {
    expect(whatsappValido("5542999999999")).toBe(true);
    expect(whatsappValido("554232220000")).toBe(true);
    expect(whatsappValido("+55 (42) 99999-9999")).toBe(true);
  });

  test("rejeita numero sem 55, vazio e placeholder", () => {
    expect(whatsappValido("42999999999")).toBe(false);
    expect(whatsappValido("")).toBe(false);
    expect(whatsappValido(PLACEHOLDER)).toBe(false);
  });
});

describe("dadosLojaCompletos", () => {
  const completa = {
    razaoSocial: "Loja Exemplo LTDA",
    documento: "00.000.000/0001-00",
    email: "contato@exemplo.com",
    telefone: "(42) 99999-9999",
    whatsapp: "5542999999999",
    endereco: { logradouro: "Rua A, 1", cidade: "Ponta Grossa", uf: "PR", cep: "84000-000" },
  };

  test("true com todos os campos preenchidos e WhatsApp valido", () => {
    expect(dadosLojaCompletos(completa)).toBe(true);
  });

  test("false com WhatsApp sem o 55 (guard e runtime usam a mesma regra)", () => {
    expect(dadosLojaCompletos({ ...completa, whatsapp: "42999999999" })).toBe(false);
  });

  test("false com campo vazio ou placeholder", () => {
    expect(dadosLojaCompletos({ ...completa, email: "" })).toBe(false);
    expect(dadosLojaCompletos({ ...completa, documento: "  " })).toBe(false);
    expect(dadosLojaCompletos({ ...completa, razaoSocial: PLACEHOLDER })).toBe(false);
    expect(dadosLojaCompletos({ ...completa, endereco: { ...completa.endereco, cep: "" } })).toBe(
      false,
    );
  });

  test("lojaCompleta e mais estrita que possuiPlaceholders", () => {
    if (possuiPlaceholders()) expect(lojaCompleta()).toBe(false);
    if (lojaCompleta()) expect(temWhatsapp()).toBe(true);
  });
});
