import { createFileRoute, Link } from "@tanstack/react-router";
import { PoliticaLayout } from "@/components/PoliticaLayout";
import { WhatsAppLink } from "@/components/WhatsAppLink";
import { LOJA } from "@/lib/loja";

export const Route = createFileRoute("/termos")({
  component: TermosPage,
  head: () => ({
    meta: [
      { title: "Termos de uso — Carolina Viapiana" },
      {
        name: "description",
        content:
          "Termos de uso da loja Carolina Viapiana: identificação do vendedor, pedidos, pagamento, entrega e atendimento.",
      },
    ],
  }),
});

function TermosPage() {
  const end = LOJA.endereco;
  return (
    <PoliticaLayout eyebrow="Termos" titulo="Termos de uso">
      <h2>1. Identificação do vendedor</h2>
      <ul>
        <li>
          {LOJA.razaoSocial} ({LOJA.nomeFantasia})
        </li>
        <li>Documento: {LOJA.documento}</li>
        <li>
          Endereço: {end.logradouro}, {end.cidade}/{end.uf}, CEP {end.cep}
        </li>
        <li>E-mail: {LOJA.email}</li>
        <li>Telefone: {LOJA.telefone}</li>
      </ul>

      <h2>2. Produtos</h2>
      <p>
        Nossos produtos são artesanais, por isso podem apresentar pequenas variações de cor e aroma
        entre lotes. Preços e disponibilidade são os exibidos no site no momento do pedido.
      </p>

      <h2>3. Pedidos e pagamento</h2>
      <p>
        O pagamento pode ser feito por PIX, cartão de crédito ou boleto, processado pelo Mercado
        Pago. Pedidos não pagos são cancelados automaticamente após o prazo de pagamento. A
        confirmação do pedido é apresentada na tela e enviada por e-mail quando informado.
      </p>

      <h2>4. Entrega</h2>
      <p>
        O frete é calculado no checkout. Os prazos de entrega são estimativas informadas pela
        transportadora e contados a partir da confirmação do pagamento.
      </p>

      <h2>5. Conta e cadastro</h2>
      <p>
        Você é responsável por manter sua senha em sigilo. O aceite destes termos no cadastro ou no
        checkout é registrado com data e versão.
      </p>

      <h2>6. Direito de arrependimento e trocas</h2>
      <p>
        Você pode desistir da compra em até 7 dias corridos após o recebimento. Os detalhes estão na{" "}
        <Link to="/trocas-e-devolucoes" className="underline underline-offset-4">
          política de trocas e devoluções
        </Link>
        .
      </p>

      <h2>7. Privacidade</h2>
      <p>
        O tratamento dos seus dados pessoais está descrito na{" "}
        <Link to="/privacidade" className="underline underline-offset-4">
          política de privacidade
        </Link>
        .
      </p>

      <h2>8. Atendimento</h2>
      <p>
        Fale conosco pelo e-mail {LOJA.email} ou pelo{" "}
        <WhatsAppLink mensagem="Olá! Preciso de atendimento.">WhatsApp</WhatsAppLink>. Respondemos
        em até 5 dias.
      </p>

      <h2>9. Legislação e foro</h2>
      <p>
        Estes termos são regidos pela legislação brasileira, em especial o Código de Defesa do
        Consumidor. O consumidor pode ajuizar ação no foro do seu próprio domicílio.
      </p>
    </PoliticaLayout>
  );
}
