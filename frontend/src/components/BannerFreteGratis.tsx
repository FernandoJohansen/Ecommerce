import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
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

// Anúncio do frete grátis: faixa vertical na lateral direita e, no celular,
// barra no rodapé da tela.
export function BannerFreteGratis() {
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

  if (!visivel) return null;

  const progresso = token && !foraDoCarrinho ? mensagemProgresso(itens) : null;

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
      {/* Espaço para a barra do celular não cobrir o fim do rodapé */}
      <div aria-hidden="true" className="h-11 bg-foreground md:hidden" />
      <aside
        aria-label="Frete grátis"
        className="fixed inset-x-0 bottom-0 z-20 flex h-11 items-center justify-between border-t border-background/20 bg-foreground pl-4 text-background md:inset-x-auto md:bottom-auto md:right-0 md:top-1/2 md:h-auto md:w-9 md:-translate-y-1/2 md:flex-col-reverse md:border md:border-r-0 md:pb-4 md:pl-0"
      >
        <p className="text-xs md:rotate-180 md:whitespace-nowrap md:text-[10px] md:uppercase md:tracking-[0.2em] md:[writing-mode:vertical-rl]">
          {progresso ?? (
            <>
              Frete grátis <span className="hidden md:inline">para todo o Brasil </span>a partir de
              R$&nbsp;300 em produtos
            </>
          )}
        </p>
        <button
          type="button"
          onClick={fechar}
          aria-label="Fechar aviso de frete grátis"
          className="flex h-11 w-11 shrink-0 items-center justify-center text-lg leading-none text-background/70 transition-colors hover:text-background md:h-9 md:w-9"
        >
          <span aria-hidden="true">×</span>
        </button>
      </aside>
    </>
  );
}
