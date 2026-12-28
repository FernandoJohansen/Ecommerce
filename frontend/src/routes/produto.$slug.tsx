import { Link, createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import logo from "@/assets/logo.png";
import { apiFetch } from "@/lib/api";
import { formatarPreco, menorPreco, type ProdutoApi } from "@/lib/precos";
import { imagensDoProduto, srcSetDaFoto } from "@/lib/produto-imagens";
import { slugify } from "@/lib/utils";
import { paginaMeta, resumirTexto } from "@/lib/seo";
import { CompraProduto, type Aroma } from "@/components/CompraProduto";
import { Avaliacoes } from "@/components/Avaliacoes";

// Links antigos de produtos renomeados (slug antigo → slug atual)
const SLUGS_RENOMEADOS: Record<string, string> = {
  "difusor-de-vidro": "difusor-de-varetas-vidro",
  "difusor-de-varetas": "difusor-de-varetas-vidro",
  "difusor-pet": "difusor-de-varetas-pet",
  refil: "refil-para-difusores",
  carspray: "car-spray",
  varetas: "varetas-de-reposicao",
};

export const Route = createFileRoute("/produto/$slug")({
  component: ProdutoPage,
  // Busca o catálogo no servidor para o HTML já sair com o meta do produto.
  // Backend fora do ar (ou dormindo no Render): renderiza sem meta próprio e
  // o componente busca no cliente.
  loader: async ({ params, context }) => {
    let produtos: ProdutoApi[];
    try {
      produtos = await context.queryClient.ensureQueryData({
        queryKey: ["produtos"],
        queryFn: () => apiFetch<ProdutoApi[]>("/produtos", { signal: AbortSignal.timeout(8000) }),
      });
    } catch {
      return { produto: null };
    }
    const produto = produtos.find((p) => slugify(p.nome) === params.slug);
    if (!produto) {
      const novoSlug = SLUGS_RENOMEADOS[params.slug];
      if (novoSlug && produtos.some((p) => slugify(p.nome) === novoSlug)) {
        throw redirect({ to: "/produto/$slug", params: { slug: novoSlug }, statusCode: 301 });
      }
      throw notFound();
    }
    return {
      produto: {
        nome: produto.nome,
        descricao: produto.descricao ?? null,
        imagem: imagensDoProduto(produto)[0] ?? null,
      },
    };
  },
  head: ({ loaderData, params }) => {
    const produto = loaderData?.produto;
    if (!produto) return paginaMeta({ titulo: "Produto", caminho: `/produto/${params.slug}` });
    return paginaMeta({
      titulo: produto.nome,
      descricao:
        resumirTexto(produto.descricao ?? "") ||
        `${produto.nome} artesanal da Carolina Viapiana, feito em Ponta Grossa-PR.`,
      caminho: `/produto/${params.slug}`,
      imagem: produto.imagem ?? undefined,
      imagemAlt: produto.nome,
    });
  },
});

function ProdutoPage() {
  const { slug } = Route.useParams();
  const [fotoIdx, setFotoIdx] = useState(0);

  const {
    data: produtos = [],
    isLoading,
    error,
  } = useQuery<ProdutoApi[]>({
    queryKey: ["produtos"],
    queryFn: () => apiFetch("/produtos"),
  });

  const { data: aromas = [] } = useQuery<Aroma[]>({
    queryKey: ["aromas"],
    queryFn: () => apiFetch("/aromas"),
  });

  const produto = produtos.find((p) => slugify(p.nome) === slug);
  const fotos = produto ? imagensDoProduto(produto) : [];
  const fotoAtual = fotos[fotoIdx] ?? fotos[0];
  const precoInicial = produto ? menorPreco(produto.precos) : null;

  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-5xl">
        <div className="mb-12 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <img src={logo} alt="Carolina Viapiana" width={40} height={40} />
            <span className="serif text-xl">Carolina Viapiana</span>
          </Link>
          <Button
            asChild
            variant="outline"
            className="rounded-none border-foreground text-xs uppercase tracking-[0.2em]"
          >
            <Link to="/">Voltar à loja</Link>
          </Button>
        </div>

        <main id="conteudo">
          {isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}

          {error != null && (
            <p className="text-sm text-destructive">Não foi possível carregar o produto.</p>
          )}

          {!isLoading && error == null && !produto && (
            <div className="py-20 text-center">
              <h1 className="serif text-4xl">Produto não encontrado</h1>
              <p className="mt-4 text-muted-foreground">
                Este produto não existe ou não está mais disponível.
              </p>
              <Button
                asChild
                className="mt-8 rounded-none bg-foreground px-8 py-6 text-xs uppercase tracking-[0.3em] text-background"
              >
                <Link to="/" hash="produtos">
                  Ver todos os produtos
                </Link>
              </Button>
            </div>
          )}

          {produto && (
            <>
              <div className="grid gap-12 md:grid-cols-2">
                <div className="space-y-3">
                  {fotoAtual ? (
                    <div className="overflow-hidden bg-secondary">
                      <img
                        key={fotoAtual}
                        src={fotoAtual}
                        srcSet={srcSetDaFoto(fotoAtual)}
                        sizes="(max-width: 768px) 100vw, 50vw"
                        alt={produto.nome}
                        width={800}
                        height={1000}
                        loading="eager"
                        fetchPriority="high"
                        className="animate-fade-up h-[28rem] w-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="flex h-[28rem] items-center justify-center bg-secondary">
                      <span className="serif text-6xl text-foreground/20">
                        {produto.nome.charAt(0)}
                      </span>
                    </div>
                  )}
                  {fotos.length > 1 && (
                    <div className="flex flex-wrap gap-2">
                      {fotos.map((foto, i) => (
                        <button
                          key={foto}
                          type="button"
                          onClick={() => setFotoIdx(i)}
                          aria-label={`Foto ${i + 1} de ${produto.nome}`}
                          className={`h-16 w-16 overflow-hidden border transition-all duration-300 ${
                            i === fotoIdx
                              ? "border-foreground"
                              : "border-border opacity-60 hover:opacity-100"
                          }`}
                        >
                          <img
                            src={foto}
                            srcSet={srcSetDaFoto(foto, [128, 256])}
                            sizes="128px"
                            alt=""
                            width={128}
                            height={128}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  {produto.tag && (
                    <span className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
                      {produto.tag}
                    </span>
                  )}
                  <h1 className="serif mt-2 text-4xl md:text-5xl">{produto.nome}</h1>
                  {precoInicial !== null && (
                    <p className="mt-3 text-sm">
                      <span className="text-muted-foreground">a partir de </span>
                      {formatarPreco(precoInicial)}
                    </p>
                  )}
                  {produto.descricao && (
                    <p className="mt-5 whitespace-pre-line text-muted-foreground">
                      {produto.descricao}
                    </p>
                  )}
                  {produto.estoque === 0 && (
                    <p className="mt-4 text-xs uppercase tracking-[0.2em] text-destructive">
                      Esgotado
                    </p>
                  )}

                  <div className="mt-8 border-t border-border pt-8">
                    <CompraProduto produto={produto} produtos={produtos} aromas={aromas} />
                  </div>
                </div>
              </div>

              <Avaliacoes produtoId={produto.id} />
            </>
          )}
        </main>
      </div>
    </div>
  );
}
