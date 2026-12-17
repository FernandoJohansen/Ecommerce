import { createFileRoute } from "@tanstack/react-router";
import { PoliticaLayout } from "@/components/PoliticaLayout";
import { WhatsAppLink } from "@/components/WhatsAppLink";
import { LOJA } from "@/lib/loja";

export const Route = createFileRoute("/trocas-e-devolucoes")({
  component: TrocasPage,
  head: () => ({
    meta: [
      { title: "Trocas e devoluções — Carolina Viapiana" },
      {
        name: "description",
        content:
          "Direito de arrependimento em 7 dias, reembolso integral e como proceder em caso de produto com defeito.",
      },
    ],
  }),
});

function TrocasPage() {
  return (
    <PoliticaLayout eyebrow="Trocas" titulo="Trocas e devoluções">
      <h2>Direito de arrependimento</h2>
      <p>
        Você pode desistir da compra em até 7 dias corridos a partir do recebimento do produto
        (Código de Defesa do Consumidor, art. 49), sem precisar justificar. Devolvemos todos os
        valores pagos, incluindo o frete, com atualização monetária.
      </p>

      <h2>Como exercer</h2>
      <p>
        Avise-nos pelo e-mail {LOJA.email} ou pelo{" "}
        <WhatsAppLink mensagem="Olá! Quero exercer o direito de arrependimento do pedido #">
          WhatsApp
        </WhatsAppLink>
        . Confirmaremos o recebimento do seu pedido de arrependimento imediatamente.
      </p>
      <ul>
        <li>O envio de volta é combinado pelo mesmo canal, sem custo para você.</li>
        <li>
          Pagamentos no cartão: o estorno é solicitado à administradora do cartão. PIX e boleto são
          devolvidos por PIX ou transferência.
        </li>
      </ul>

      <h2>Produto com defeito</h2>
      <p>
        Em caso de vício no produto, a reclamação deve ser feita em até 30 dias do recebimento para
        produtos não duráveis (CDC, art. 26, I) e em até 90 dias para produtos duráveis (art. 26,
        II). Se o vício não for sanado em 30 dias, você pode escolher entre a substituição do
        produto, a restituição do valor pago ou o abatimento proporcional do preço (CDC, art. 18).
      </p>

      <h2>Outras trocas</h2>
      <p>
        A loja não oferece prazo adicional de troca por preferência pessoal além dos 7 dias do
        direito de arrependimento.
      </p>
    </PoliticaLayout>
  );
}
