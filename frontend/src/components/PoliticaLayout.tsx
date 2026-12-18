import type { ReactNode } from "react";
import { Header } from "@/components/Header";
import { POLITICAS_ATUALIZADA_EM } from "@/lib/loja";

export function PoliticaLayout({
  eyebrow,
  titulo,
  children,
}: {
  eyebrow: string;
  titulo: string;
  children: ReactNode;
}) {
  return (
    <>
      <Header />
      <main id="conteudo">
        <div className="pt-24">
          <section className="bg-background py-20">
            <div className="mx-auto max-w-3xl px-6 md:px-12">
              <span className="text-xs uppercase tracking-[0.4em] text-muted-foreground">
                {eyebrow}
              </span>
              <h1 className="serif mt-3 text-5xl md:text-6xl">{titulo}</h1>
              <p className="mt-4 text-sm text-muted-foreground">
                Última atualização: {POLITICAS_ATUALIZADA_EM}
              </p>
              <article className="[&_h2]:serif [&_h2]:mt-12 [&_h2]:text-2xl [&_p]:mt-4 [&_p]:text-sm [&_p]:leading-relaxed [&_p]:text-foreground/80 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_ul]:text-sm [&_ul]:leading-relaxed [&_ul]:text-foreground/80">
                {children}
              </article>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
