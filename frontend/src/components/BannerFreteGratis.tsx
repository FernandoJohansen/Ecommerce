import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import banner from "@/assets/banner-frete-gratis.webp";
import { apiFetch } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { mensagemProgresso } from "@/lib/frete-gratis";

// sessionStorage: fechado, só volta em uma nova visita
function useFechavel(chave: string, atrasoMs = 0) {
  // Começa oculto: o servidor não sabe se a pessoa já fechou o aviso
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(chave) === "1") return;
    } catch {
      // sem armazenamento, mostra normalmente
    }
    const t = setTimeout(() => setVisivel(true), atrasoMs);
    return () => clearTimeout(t);
  }, [chave, atrasoMs]);

  const fechar = () => {
    setVisivel(false);
    try {
      sessionStorage.setItem(chave, "1");
    } catch {
      // sem armazenamento, fica fechado só até recarregar
    }
  };

  return { visivel, fechar };
}

// Pop-up pequeno com a arte do frete grátis, no canto de baixo da tela. Não
// bloqueia a página. No celular, a arte é cortada para o lado do texto: inteira,
// a frase do frete ficaria ilegível.
function PopupFreteGratis({ acimaDaBarra }: { acimaDaBarra: boolean }) {
  const { visivel, fechar } = useFechavel("cv_popup_frete_fechado", 1200);
  if (!visivel) return null;

  return (
    <aside
      aria-label="Frete grátis"
      className={`animate-fade-up fixed inset-x-4 z-20 mx-auto max-w-80 border border-foreground bg-background shadow-2xl md:left-auto md:mx-0 md:w-[30rem] md:max-w-none ${
        acimaDaBarra ? "bottom-15" : "bottom-4"
      }`}
    >
      <img
        src={banner}
        alt="Carolina Viapiana — Perfumando ambientes, criando memórias. Compras a partir de R$ 300 ganham frete grátis!"
        width={2172}
        height={724}
        className="aspect-[1440/724] w-full object-cover object-left md:aspect-[3/1]"
      />
      <button
        type="button"
        onClick={fechar}
        aria-label="Fechar anúncio de frete grátis"
        className="absolute right-0 top-0 flex h-10 w-10 items-center justify-center bg-foreground text-lg leading-none text-background transition-colors hover:bg-foreground/80"
      >
        <span aria-hidden="true">×</span>
      </button>
    </aside>
  );
}

// Avisos de frete grátis: o pop-up com a arte e, para quem tem itens no
// carrinho, uma barra fina embaixo da tela com quanto falta.
export function BannerFreteGratis() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const compraDireta = useRouterState({
    select: (s) => (s.location.search as { direto?: boolean }).direto === true,
  });
  const { visivel, fechar } = useFechavel("cv_banner_frete_fechado");
  const [token, setToken] = useState<string | null>(null);

  // Login e logout sempre trocam de página
  useEffect(() => setToken(getToken()), [pathname]);

  // Nestas telas o pedido em andamento não é o carrinho
  const foraDoCarrinho = compraDireta || pathname.startsWith("/pagamento/");

  // Sem pop-up por cima de quem já está fechando a compra
  const finalizando = pathname.startsWith("/checkout") || pathname.startsWith("/pagamento/");

  // Começa com "carrinho" para ser renovada junto com ele; o token separa contas
  // diferentes no mesmo navegador
  const { data: itens } = useQuery<{ subtotal_centavos: number | null }[]>({
    queryKey: ["carrinho", "banner", token],
    queryFn: () => apiFetch("/carrinho", undefined, { redirecionar401: false }),
    enabled: visivel && !!token && !foraDoCarrinho,
    retry: false,
  });

  const progresso = token && !foraDoCarrinho ? mensagemProgresso(itens) : null;
  const mostrarBarra = visivel && progresso !== null;

  return (
    <>
      {!finalizando && <PopupFreteGratis acimaDaBarra={mostrarBarra} />}
      {mostrarBarra && (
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
      )}
    </>
  );
}
