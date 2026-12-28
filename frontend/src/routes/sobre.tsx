import { createFileRoute } from "@tanstack/react-router";
import { paginaMeta } from "@/lib/seo";
import { Reveal } from "@/components/Reveal";
import { Header } from "@/components/Header";

export const Route = createFileRoute("/sobre")({
  component: SobrePage,
  head: () =>
    paginaMeta({
      titulo: "Sobre",
      descricao:
        "Há mais de 6 anos, transformamos aromas em experiências. Conheça a Carolina Viapiana e as fragrâncias que dão identidade a cada ambiente.",
      caminho: "/sobre",
    }),
});

function SobrePage() {
  return (
    <>
      <Header />
      <main id="conteudo" className="pt-24">
        <section className="bg-foreground py-28 text-background">
          <div className="mx-auto grid max-w-7xl gap-16 px-6 md:grid-cols-2 md:px-12">
            <Reveal>
              <span className="text-xs uppercase tracking-[0.4em] text-background/60">
                Sobre nós
              </span>
              <h1 className="serif mt-3 text-5xl md:text-6xl">
                Aroma é memória.
                <br />
                É identidade.
                <br />
                <em className="italic">É a sensação de se sentir em casa.</em>
              </h1>
            </Reveal>
            <Reveal delay={150} className="space-y-6 text-background/80">
              <p>Há mais de 6 anos, transformamos aromas em experiências.</p>
              <p>
                A Carolina Viapiana nasceu do desejo de criar fragrâncias capazes de despertar
                sensações, marcar momentos e tornar cada ambiente único.
              </p>
              <p>
                Acreditamos que um aroma vai muito além de perfumar. Ele acolhe, transmite
                personalidade e cria memórias que permanecem.
              </p>
              <p>
                Trabalhamos com matérias-primas selecionadas, fragrâncias exclusivas e também
                famosas no mercado, além de produtos desenvolvidos com atenção a cada detalhe.
              </p>
              <p>
                Da escolha da essência à experiência final, tudo é pensado para levar sofisticação e
                identidade aos ambientes.
              </p>
              <p>
                De Ponta Grossa para todo o Brasil, seguimos com o mesmo propósito: fazer de cada
                espaço um lugar que tenha sua própria essência.
              </p>
              <div className="grid grid-cols-3 gap-6 pt-6">
                <div className="border-t border-background/20 pt-4">
                  <div className="serif text-4xl">+06</div>
                  <div className="mt-1 text-xs uppercase tracking-widest text-background/60">
                    Anos de mercado
                  </div>
                </div>
                <div className="border-t border-background/20 pt-4">
                  <div className="serif text-4xl">+10</div>
                  <div className="mt-1 text-xs uppercase tracking-widest text-background/60">
                    Aromas
                  </div>
                </div>
                <div className="border-t border-background/20 pt-4">
                  <div className="serif text-4xl">BR</div>
                  <div className="mt-1 text-xs uppercase tracking-widest text-background/60">
                    Entregas em todo o país
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      </main>
    </>
  );
}
