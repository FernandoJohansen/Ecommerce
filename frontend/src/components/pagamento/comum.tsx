import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { formatarPreco } from "@/lib/precos";

// Espelho do PagamentoMpResponse do backend (cartão/boleto via Mercado Pago)
export type PagamentoMp = {
  id: string;
  pedido_id: string;
  metodo: string;
  status: string;
  situacao: "pendente" | "aprovado" | "recusado" | "cancelado" | "estornado";
  valor_centavos: number;
  status_detail: string | null;
  mensagem_recusa: string | null;
  parcelas: number | null;
  boleto_url: string | null;
  boleto_linha_digitavel: string | null;
  boleto_vencimento: string | null;
};

export function PagamentoConfirmado({
  valorCentavos,
  pedidoId,
}: {
  valorCentavos?: number;
  pedidoId?: string;
}) {
  return (
    <>
      <p className="serif mb-4 text-2xl">Pagamento confirmado!</p>
      {valorCentavos !== undefined && (
        <p className="mb-2 text-sm text-muted-foreground">Total: {formatarPreco(valorCentavos)}</p>
      )}
      <p className="mb-8 text-sm text-muted-foreground">
        Recebemos o seu pagamento e vamos preparar o envio.
        {pedidoId && (
          <>
            {" "}
            Acompanhe o status em{" "}
            <Link
              to="/rastreio/$pedidoId"
              params={{ pedidoId }}
              className="underline underline-offset-4"
            >
              acompanhar pedido
            </Link>
            .
          </>
        )}
      </p>
      <Button
        asChild
        className="rounded-none bg-foreground text-xs uppercase tracking-[0.2em] text-background hover:bg-foreground/90"
      >
        <Link to="/">Voltar à loja</Link>
      </Button>
    </>
  );
}
