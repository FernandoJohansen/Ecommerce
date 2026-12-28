import pGlass from "@/assets/products/difusor_vidro1.jpeg";
import pGlass2 from "@/assets/products/difusor_vidro2.jpeg";
import pGlass3 from "@/assets/products/difusor_vidro3.jpeg";
import pPet from "@/assets/products/difusor_pet.jpeg";
import pSpray from "@/assets/products/home_spray2.jpeg";
import pSpray2 from "@/assets/products/home_spray1.jpeg";
import pSpray3 from "@/assets/products/home_spray3.jpeg";
import pSpray4 from "@/assets/products/home_spray4.jpeg";
import pRefill from "@/assets/products/refil.jpeg";
import pKitLavabo from "@/assets/products/kit_lavabo1.jpeg";
import pKitLavabo2 from "@/assets/products/kit_lavabo.jpeg";
import pKitLavabo3 from "@/assets/products/kit_lavabo2.jpeg";
import pCarSpray from "@/assets/products/car_spray.jpeg";
import pCarDiffuser from "@/assets/products/difusor_carro_10ml2.jpeg";
import pCarDiffuser2 from "@/assets/products/difusor_carro_10ml1.jpeg";

import { fotoSrcSet, montarSrcSet } from "@/lib/utils";

// Variantes 480w/960w geradas por scripts/gerar-variantes-imagens.sh.
const URLS = import.meta.glob("@/assets/products/*.{jpeg,webp}", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

// Largura real de cada original (px), para o navegador poder escolhê-lo em telas grandes.
const LARGURA_ORIGINAL: Record<string, number> = {
  difusor_pet: 853,
  home_spray2: 853,
  home_spray3: 900,
  home_spray4: 900,
  kit_lavabo: 1280,
  kit_lavabo1: 1280,
  refil: 1280,
  kit_lavabo2: 1600,
};

const SRCSET_EMBUTIDO: Record<string, string> = {};
for (const [caminho, url] of Object.entries(URLS)) {
  if (!caminho.endsWith(".jpeg")) continue;
  const stem = caminho.slice(caminho.lastIndexOf("/") + 1, -".jpeg".length);
  const v480 = URLS[caminho.replace(`${stem}.jpeg`, `${stem}-480.webp`)];
  const v960 = URLS[caminho.replace(`${stem}.jpeg`, `${stem}-960.webp`)];
  if (!v480 || !v960) continue;
  SRCSET_EMBUTIDO[url] = montarSrcSet({
    480: v480,
    960: v960,
    [LARGURA_ORIGINAL[stem] ?? 1066]: url,
  });
}

// srcset para foto embutida ou upload do Supabase; undefined se desconhecida.
export function srcSetDaFoto(url: string, larguras?: number[]): string | undefined {
  return fotoSrcSet(url, SRCSET_EMBUTIDO, larguras);
}

// Chaves = coluna "nome" na tabela produtos. Produtos sem foto embutida ficam
// de fora. A primeira imagem é a principal.
export const PRODUTO_IMAGENS: Record<string, string[]> = {
  "Difusor de Varetas (Vidro)": [pGlass, pGlass2, pGlass3],
  "Difusor de Varetas (PET)": [pPet],
  "Home Spray": [pSpray, pSpray2, pSpray3, pSpray4],
  "Refil para Difusores": [pRefill],
  "Kit Lavabo": [pKitLavabo, pKitLavabo2, pKitLavabo3],
  "Car Spray": [pCarSpray],
  "Difusor de Carro": [pCarDiffuser, pCarDiffuser2],
  // Nomes antigos (renomeados em 2026-12-27)
  "Difusor de Vidro": [pGlass, pGlass2, pGlass3],
  "Difusor de Varetas": [pGlass, pGlass2, pGlass3],
  "Difusor PET": [pPet],
  Refil: [pRefill],
  CarSpray: [pCarSpray],
};

// Fotos enviadas pelo admin têm prioridade; sem elas, cai nas embutidas.
export function imagensDoProduto(produto: { nome: string; imagens?: string[] }): string[] {
  if (produto.imagens && produto.imagens.length > 0) return produto.imagens;
  return PRODUTO_IMAGENS[produto.nome] ?? [];
}
