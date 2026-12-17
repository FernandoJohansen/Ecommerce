import { WhatsAppLink } from "@/components/WhatsAppLink";
import { LOJA, campoPendente, temWhatsapp } from "@/lib/loja";

// Trecho de frase com os canais de contato que existem de fato, sempre
// começando por "pelo": "pelo e-mail x ou pelo WhatsApp". Enquanto e-mail e
// WhatsApp estiverem pendentes em loja.ts, cai para o Instagram (preenchido),
// em vez de mandar o cliente para um canal sem destinatário.
export function ContatoLoja({ mensagem }: { mensagem?: string }) {
  const temEmail = !campoPendente(LOJA.email);
  const whatsapp = temWhatsapp();

  if (!temEmail && !whatsapp) {
    return (
      <>
        pelo Instagram{" "}
        <a
          href={`https://instagram.com/${LOJA.instagram}`}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-4"
        >
          @{LOJA.instagram}
        </a>
      </>
    );
  }

  return (
    <>
      {temEmail && (
        <>
          pelo e-mail{" "}
          <a href={`mailto:${LOJA.email}`} className="underline underline-offset-4">
            {LOJA.email}
          </a>
        </>
      )}
      {temEmail && whatsapp && " ou "}
      {whatsapp && (
        <>
          pelo <WhatsAppLink mensagem={mensagem}>WhatsApp</WhatsAppLink>
        </>
      )}
    </>
  );
}
