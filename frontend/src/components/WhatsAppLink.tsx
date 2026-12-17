import type { ReactNode } from "react";
import { whatsappLink } from "@/lib/loja";

export function WhatsAppLink({
  mensagem,
  className,
  children,
}: {
  mensagem?: string;
  className?: string;
  children: ReactNode;
}) {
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
