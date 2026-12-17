import { createFileRoute } from "@tanstack/react-router";
import { PoliticaLayout } from "@/components/PoliticaLayout";
import { WhatsAppLink } from "@/components/WhatsAppLink";
import { LOJA } from "@/lib/loja";

export const Route = createFileRoute("/privacidade")({
  component: PrivacidadePage,
  head: () => ({
    meta: [
      { title: "Política de privacidade — Carolina Viapiana" },
      {
        name: "description",
        content:
          "Como a Carolina Viapiana coleta, usa, compartilha e protege seus dados pessoais, e como exercer seus direitos previstos na LGPD.",
      },
    ],
  }),
});

function PrivacidadePage() {
  const end = LOJA.endereco;
  return (
    <PoliticaLayout eyebrow="Privacidade" titulo="Política de privacidade">
      <h2>1. Quem somos</h2>
      <p>
        O controlador dos seus dados pessoais é {LOJA.razaoSocial} ({LOJA.nomeFantasia}), inscrito
        sob o documento {LOJA.documento}, com endereço em {end.logradouro}, {end.cidade}/{end.uf},
        CEP {end.cep}. Contato: {LOJA.email} ou{" "}
        <WhatsAppLink mensagem="Olá! Tenho uma dúvida sobre privacidade e meus dados.">
          WhatsApp
        </WhatsAppLink>
        .
      </p>

      <h2>2. Dados que coletamos</h2>
      <ul>
        <li>
          Cadastro: nome, telefone, e-mail e senha. A senha é gerida pelo serviço de autenticação
          (Supabase Auth).
        </li>
        <li>
          Pedido: nome, telefone, CPF ou CNPJ, e-mail (opcional), endereço de entrega e itens
          comprados.
        </li>
        <li>
          Pagamento: os dados do cartão são enviados diretamente ao Mercado Pago. A loja não
          armazena o número do seu cartão.
        </li>
      </ul>

      <h2>3. Para que usamos seus dados</h2>
      <ul>
        <li>Executar o pedido e realizar a entrega;</li>
        <li>Processar o pagamento e prevenir fraudes;</li>
        <li>Emitir documentos fiscais;</li>
        <li>Enviar e-mails transacionais sobre seu pedido;</li>
        <li>Prestar atendimento.</li>
      </ul>
      <p>
        As bases legais são a execução de contrato e o cumprimento de obrigação legal (LGPD, art.
        7º, incisos II e V). O aceite dos termos e desta política, feito no cadastro ou no checkout,
        é registrado com data e versão como comprovação.
      </p>

      <h2>4. Com quem compartilhamos</h2>
      <ul>
        <li>Supabase: banco de dados e autenticação;</li>
        <li>Mercado Pago: processamento de pagamentos;</li>
        <li>Melhor Envio: cotação de frete e etiquetas de envio;</li>
        <li>Brevo: envio de e-mails;</li>
        <li>Cloudflare e Render: hospedagem do site e da aplicação.</li>
      </ul>
      <p>Não vendemos seus dados pessoais.</p>

      <h2>5. Armazenamento no navegador</h2>
      <p>
        Guardamos o token da sua sessão no armazenamento local (localStorage) do navegador para
        mantê-lo conectado. Não usamos cookies de publicidade.
      </p>

      <h2>6. Segurança</h2>
      <p>
        CPF e CNPJ são mascarados em telas e registros do sistema, e o acesso aos dados é restrito a
        quem precisa deles para operar a loja.
      </p>

      <h2>7. Por quanto tempo guardamos</h2>
      <p>
        Pedidos, pagamentos e registros de auditoria são anonimizados automaticamente após 5 anos.
        Se você pedir a exclusão dos seus dados, sua conta é apagada e seus pedidos permanecem
        anonimizados, sem dados pessoais, para fins fiscais.
      </p>

      <h2>8. Seus direitos</h2>
      <p>
        Nos termos do art. 18 da LGPD, você pode solicitar: confirmação da existência de tratamento,
        acesso, correção, anonimização ou eliminação, portabilidade, informação sobre
        compartilhamento e revogação do consentimento. Para exercer qualquer desses direitos,
        escreva para {LOJA.email} ou fale conosco pelo{" "}
        <WhatsAppLink mensagem="Olá! Quero exercer meus direitos de titular de dados (LGPD).">
          WhatsApp
        </WhatsAppLink>
        . Responderemos dentro do prazo estabelecido pela legislação.
      </p>

      <h2>9. Alterações</h2>
      <p>
        Esta política pode ser atualizada. A versão em vigor é identificada pela data de última
        atualização no topo desta página.
      </p>
    </PoliticaLayout>
  );
}
