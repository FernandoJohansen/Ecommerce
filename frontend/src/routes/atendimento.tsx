import { createFileRoute } from "@tanstack/react-router";
import { AtendimentoForm } from "@/components/AtendimentoForm";
import { Reveal } from "@/components/Reveal";
import { Header } from "@/components/Header";
import { paginaMeta } from "@/lib/seo";

export const Route = createFileRoute("/atendimento")({
  component: AtendimentoPage,
  head: () =>
    paginaMeta({
      titulo: "Atendimento",
      descricao:
        "Monte seu pedido: escolha o produto, o tamanho e o aroma e finalize a compra no site.",
      caminho: "/atendimento",
    }),
});

function AtendimentoPage() {
  return (
    <>
      <Header />
      <main id="conteudo" className="pt-24">
        <section className="bg-background py-20">
          <div className="mx-auto max-w-7xl px-6 md:px-12">
            <Reveal className="mb-16">
              <span className="text-xs uppercase tracking-[0.4em] text-muted-foreground">
                Atendimento
              </span>
              <h1 className="serif mt-3 text-5xl md:text-6xl">Monte seu pedido</h1>
              <p className="mt-4 max-w-xl text-muted-foreground">
                Escolha o produto, o tamanho e o aroma e finalize a compra aqui mesmo no site. Nós
                cuidamos do resto.
              </p>
            </Reveal>
            <Reveal delay={150}>
              <AtendimentoForm />
            </Reveal>
          </div>
        </section>
      </main>
    </>
  );
}
