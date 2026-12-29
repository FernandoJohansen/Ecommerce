import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import banner from "@/assets/banner-frete-gratis.webp";
import { apiFetch } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { mensagemProgresso } from "@/lib/frete-gratis";

// sessionStorage: fechado, só volta em uma nova visita
const FECHADO_KEY = "cv_banner_frete_fechado";

function jaFechado(): boolean {
  try {
    return sessionStorage.getItem(FECHADO_KEY) === "1";
  } catch {
    return false;
  }
}

// Arte do frete grátis, logo acima do rodapé. No celular, corta para o lado do
// texto: inteira, a frase do frete ficaria ilegível.
export function BannerFreteGratis() {
  return (
    <section aria-label="Frete grátis" className="bg-background md:px-12 md:py-16">
      <img
        src={banner}
        alt="Carolina Viapiana — Perfumando ambientes, criando memórias. Compras a partir de R$ 300 ganham frete grátis!"
        width={2172}
        height={724}
        loading="lazy"
        className="mx-auto aspect-[1440/724] w-full max-w-7xl object-cover object-left md:aspect-[3/1]"
      />
    </section>
  );
}

// Barra fina fixa embaixo da tela, só para quem tem itens no carrinho: mostra
// quanto falta para o frete grátis.
export function BarraFreteGratis() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const compraDireta = useRouterState({
    select: (s) => (s.location.search as { direto?: boolean }).direto === true,
  });
  // Começa oculto: o servidor não sabe se a pessoa já fechou o banner
  const [visivel, setVisivel] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => setVisivel(!jaFechado()), []);
  // Login e logout sempre trocam de página
  useEffect(() => setToken(getToken()), [pathname]);

  // Nestas telas o pedido em andamento não é o carrinho
  const foraDoCarrinho = compraDireta || pathname.startsWith("/pagamento/");

  // Começa com "carrinho" para ser renovada junto com ele; o token separa contas
  // diferentes no mesmo navegador
  const { data: itens } = useQuery<{ subtotal_centavos: number | null }[]>({
    queryKey: ["carrinho", "banner", token],
    queryFn: () => apiFetch("/carrinho", undefined, { redirecionar401: false }),
    enabled: visivel && !!token && !foraDoCarrinho,
    retry: false,
  });

  const progresso = token && !foraDoCarrinho ? mensagemProgresso(itens) : null;
  if (!visivel || !progresso) return null;

  const fechar = () => {
    setVisivel(false);
    try {
      sessionStorage.setItem(FECHADO_KEY, "1");
    } catch {
      // sem armazenamento, fica fechado só até recarregar
    }
  };

  return (
    <>
      {/* Espaço para a barra não cobrir o fim do rodapé */}
      <div aria-hidden="true" className="h-11 bg-foreground" />
      <aside
        aria-label="Progresso do frete grátis"
        className="fixed inset-x-0 bottom-0 z-20 flex h-11 items-center justify-center border-t border-background/20 bg-foreground px-12 text-background"
      >
        <p className="text-xs md:text-sm">{progresso}</p>
        <button
          type="button"
          onClick={fechar}
          aria-label="Fechar aviso de frete grátis"
          className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-lg leading-none text-background/70 transition-colors hover:text-background"
        >
          <span aria-hidden="true">×</span>
        </button>
      </aside>
    </>
  );
}
