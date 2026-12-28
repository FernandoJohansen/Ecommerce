import { Link } from "@tanstack/react-router";
import logo from "@/assets/logo.png";
import { WhatsAppLink } from "@/components/WhatsAppLink";
import { LOJA, campoPendente, temWhatsapp } from "@/lib/loja";

export function Footer() {
  // Campos ainda pendentes (TODO_CAROLINA) são omitidos em vez de exibidos.
  const dadosLegais = [
    LOJA.razaoSocial,
    campoPendente(LOJA.documento) ? LOJA.documento : `CNPJ/CPF ${LOJA.documento}`,
    LOJA.email,
    LOJA.telefone,
  ].filter((v) => !campoPendente(v));

  return (
    <footer className="bg-foreground text-background">
      <div className="mx-auto max-w-7xl px-6 py-20 md:px-12">
        <div className="grid gap-12 md:grid-cols-[2fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-3">
              <img src={logo} alt="" width={36} height={36} className="invert" />
              <span className="serif text-xl">Carolina Viapiana</span>
            </div>
            <p className="mt-5 max-w-sm text-sm font-light text-background/70">
              Difusores de varetas, home sprays, essências concentradas e refis desenvolvidos com
              cuidado em cada detalhe. Fragrâncias que despertam sensações, acolhem e transformam
              ambientes em experiências únicas.
            </p>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-[0.3em] text-background/50">
              Navegação
            </span>
            <nav className="mt-5 flex flex-col gap-3 text-sm text-background/80">
              <Link to="/produtos" className="w-fit transition-colors hover:text-background">
                Produtos
              </Link>
              <Link to="/sobre" className="w-fit transition-colors hover:text-background">
                Sobre
              </Link>
              <Link to="/atendimento" className="w-fit transition-colors hover:text-background">
                Atendimento
              </Link>
            </nav>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-[0.3em] text-background/50">
              Políticas
            </span>
            <nav className="mt-5 flex flex-col gap-3 text-sm text-background/80">
              <Link to="/privacidade" className="w-fit transition-colors hover:text-background">
                Política de privacidade
              </Link>
              <Link to="/termos" className="w-fit transition-colors hover:text-background">
                Termos de uso
              </Link>
              <Link
                to="/trocas-e-devolucoes"
                className="w-fit transition-colors hover:text-background"
              >
                Trocas e devoluções
              </Link>
            </nav>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-[0.3em] text-background/50">
              Contato
            </span>
            <div className="mt-5 flex flex-col gap-3 text-sm text-background/80">
              <p>
                {LOJA.endereco.logradouro}
                <br />
                {LOJA.endereco.cidade}, {LOJA.endereco.uf} · {LOJA.endereco.cep}
              </p>
              {!campoPendente(LOJA.email) && (
                <a
                  href={`mailto:${LOJA.email}`}
                  className="w-fit transition-colors hover:text-background"
                >
                  {LOJA.email}
                </a>
              )}
              {!campoPendente(LOJA.telefone) && <p>{LOJA.telefone}</p>}
              {temWhatsapp() && (
                <WhatsAppLink
                  mensagem="Olá! Vim pelo site da Carolina Viapiana."
                  className="w-fit transition-colors hover:text-background"
                >
                  WhatsApp
                </WhatsAppLink>
              )}
              <a
                href={`https://instagram.com/${LOJA.instagram}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-fit transition-colors hover:text-background"
              >
                @{LOJA.instagram}
              </a>
            </div>
          </div>
        </div>
        <div className="mt-16 flex flex-col items-center justify-between gap-4 border-t border-background/10 pt-8 text-xs text-background/50 md:flex-row">
          <div className="flex flex-col gap-1 text-center md:text-left">
            <p>
              © {new Date().getFullYear()} {LOJA.nomeFantasia}. Todos os direitos reservados.
            </p>
            {dadosLegais.length > 0 && <p>{dadosLegais.join(" · ")}</p>}
          </div>
          <p className="uppercase tracking-[0.25em]">Entregas para todo o Brasil</p>
        </div>
      </div>
    </footer>
  );
}
