// Fonte única dos dados do vendedor (D-01, D-14). Nenhum outro arquivo deve
// hardcodar razão social, documento, e-mail, telefone, WhatsApp ou endereço.
// Mantido sem imports "@/" para funcionar em `bun test`.

export const PLACEHOLDER = "TODO_CAROLINA";

export const LOJA = {
  nomeFantasia: "Carolina Viapiana",
  // TODO_CAROLINA: razão social (ou nome completo se MEI/pessoa física).
  razaoSocial: PLACEHOLDER,
  // TODO_CAROLINA: CNPJ ou CPF como deve ser exibido.
  documento: PLACEHOLDER,
  // TODO_CAROLINA: e-mail de contato/atendimento.
  email: PLACEHOLDER,
  // TODO_CAROLINA: telefone em formato de exibição, ex.: (42) 99999-9999.
  telefone: PLACEHOLDER,
  // TODO_CAROLINA: WhatsApp no formato 55 + DDD + número (somente dígitos).
  // Ver docs/DEPLOY.md "Lançamento: dados da loja e revisão jurídica".
  whatsapp: PLACEHOLDER,
  instagram: "carolinaviapiana",
  endereco: {
    logradouro: "Bonifácio Vilela, 1633",
    cidade: "Ponta Grossa",
    uf: "PR",
    cep: "84015-460",
  },
} as const;

// Versão das políticas. O backend (POLITICAS_VERSOES_ACEITAS em
// backend/app/core/politicas.py) deve conter o mesmo valor; ao alterar,
// adicione o novo valor lá primeiro (D-06, D-09).
export const POLITICAS_VERSAO = "2026-12-17";
export const POLITICAS_ATUALIZADA_EM = "17/12/2026";

const WA_BASE = "https://wa.me/";

// Campo de LOJA ainda não preenchido (TODO_CAROLINA ou vazio). Usado para
// omitir em runtime dados que ainda não existem.
export function campoPendente(valor: string): boolean {
  return valor.trim() === "" || valor === PLACEHOLDER;
}

// Número de WhatsApp válido: 55 + DDD + número, 12 ou 13 dígitos (máscara
// é ignorada). "42999999999" (sem o 55) é inválido.
export function whatsappValido(valor: string): boolean {
  return /^\d{12,13}$/.test(valor.replace(/\D/g, ""));
}

// true só quando LOJA.whatsapp é um número válido (55 + DDD + número).
// Sem isso, whatsappLink() gera https://wa.me/ sem destinatário.
export function temWhatsapp(): boolean {
  return whatsappValido(LOJA.whatsapp);
}

export function whatsappLink(mensagem?: string): string {
  const numero = LOJA.whatsapp.replace(/\D/g, "");
  const base = WA_BASE + numero;
  return mensagem ? `${base}?text=${encodeURIComponent(mensagem)}` : base;
}

export function mensagemPedido(pedidoId: string): string {
  return `Olá! Sobre o pedido #${pedidoId.slice(0, 8).toUpperCase()}...`;
}

// Regra única de "pronto para lançar", usada pelo guard do deploy
// (deploy-frontend.yml) e pelo checklist do docs/DEPLOY.md. Usa as mesmas
// regras do runtime (campoPendente/whatsappValido), então se passar aqui
// nenhum contato some do site.
export function dadosLojaCompletos(dados: {
  razaoSocial: string;
  documento: string;
  email: string;
  telefone: string;
  whatsapp: string;
  endereco: Record<string, string>;
}): boolean {
  const { razaoSocial, documento, email, telefone, whatsapp, endereco } = dados;
  const campos = [razaoSocial, documento, email, telefone, ...Object.values(endereco)];
  return !campos.some(campoPendente) && whatsappValido(whatsapp);
}

export function lojaCompleta(): boolean {
  return dadosLojaCompletos(LOJA);
}

export function possuiPlaceholders(): boolean {
  const verifica = (v: unknown): boolean =>
    typeof v === "string"
      ? v === PLACEHOLDER
      : v !== null && typeof v === "object"
        ? Object.values(v).some(verifica)
        : false;
  return verifica(LOJA);
}
