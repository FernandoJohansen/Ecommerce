import type { ReactNode } from "react";
import { temWhatsapp, whatsappLink } from "@/lib/loja";

export function WhatsAppLink({
  mensagem,
  className,
  children,
}: {
  mensagem?: string;
  className?: string;
  children: ReactNode;
}) {
  // Sem número configurado o link wa.me não tem destinatário; mostra só o texto.
  if (!temWhatsapp()) return <>{children}</>;

  return (
    <a
      href={whatsappLink(mensagem)}
      target="_blank"
      rel="noopener noreferrer"
      className={className ?? "underline underline-offset-4"}
    >
      {children}
    </a>
  );
}
