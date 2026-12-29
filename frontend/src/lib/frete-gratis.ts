import { formatarPreco } from "./precos";

// Só para o anúncio: quem decide o frete é o backend (mesmo valor de
// FRETE_GRATIS_MINIMO_CENTAVOS em backend/app/core/config.py).
export const FRETE_GRATIS_MINIMO_CENTAVOS = 30000;

type ItemComSubtotal = { subtotal_centavos: number | null };

// Mensagem de progresso do carrinho, ou null quando não há o que mostrar
// (carrinho vazio, desconhecido ou com item sem preço).
export function mensagemProgresso(itens: ItemComSubtotal[] | undefined): string | null {
  if (!itens?.length || itens.some((i) => i.subtotal_centavos === null)) return null;
  const subtotal = itens.reduce((soma, i) => soma + (i.subtotal_centavos ?? 0), 0);
  const falta = FRETE_GRATIS_MINIMO_CENTAVOS - subtotal;
  return falta > 0
    ? `Faltam ${formatarPreco(falta)} para o frete grátis`
    : "Você ganhou frete grátis";
}
