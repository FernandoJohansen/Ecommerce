# Operação da loja

Procedimentos do dia a dia depois do lançamento (OPS-05, Fase 16). Setup e
deploy ficam em `docs/DEPLOY.md`.

## Retenção de dados (LGPD)

O que a política de privacidade (§7) promete, e onde isso acontece:

| Dado | Quanto tempo | Como |
|------|--------------|------|
| Pedidos, pagamentos, auditoria | 5 anos, depois anonimizados | Tarefa automática do backend (`_anonimizar_dados_loop` em `backend/app/main.py`) |
| Conta do cliente | Até o cliente pedir exclusão | `DELETE /api/auth/meus-dados` (tela Perfil) apaga a conta e anonimiza os pedidos |
| Aceite das políticas no cadastro (`consentimentos`) | Enquanto a conta existir | Apagado junto com a conta (ADR 0001) |
| Aceite das políticas no pedido | Junto com o pedido | Fica no pedido anonimizado (versão + data, sem dado pessoal) |
| Backups do banco | 30 dias (artefato do GitHub) | Workflow `Backup DB`; cifrados com age |

Pedido de exclusão por e-mail ou WhatsApp (fora do site): confirmar que a
pessoa é a dona da conta (responder pelo mesmo e-mail cadastrado) e apagar
pelo painel do Supabase (Authentication → Users → Delete user). Responder em
até 15 dias.

## Reembolso e estorno

O site **não** reverte pedido sozinho quando o Mercado Pago devolve o dinheiro.
Sempre que um pagamento aparecer como devolvido (`refunded`) ou contestado
(`charged_back`):

1. **Mercado Pago** — para devolver por iniciativa da loja (troca/devolução
   aceita, arrependimento em até 7 dias pelo CDC): painel do MP → Vendas →
   abrir o pagamento → **Devolver dinheiro** (total ou parcial).
2. **Admin da loja** — aba Pedidos → abrir o pedido → status **Reembolsado**.
   Só pedidos `pago` ou `enviado` podem virar `reembolsado`; a mudança fica na
   auditoria.
3. **Estoque** — se o produto voltou e está vendável, devolver a quantidade na
   aba Estoque (o reembolso não repõe estoque sozinho).
4. **Cliente** — avisar por e-mail que o valor foi devolvido e em quanto tempo
   aparece (PIX: na hora; cartão: na próxima fatura ou na seguinte; boleto: o
   MP pede os dados bancários ao cliente).

Contestação (`charged_back`): responder pelo painel do MP dentro do prazo
indicado lá, com comprovante de envio e rastreio. Se perder, marcar o pedido
como reembolsado (passo 2).

## Backups

- **Automático:** workflow `Backup DB` (todo dia, 03:17 de Brasília) quando o
  secret `SUPABASE_DB_URL` e a variável `BACKUP_AGE_RECIPIENT` existem. Baixe o
  artefato em Actions → Backup DB → execução → Artifacts.
- **Restaurar (teste ou emergência):** num projeto Supabase de teste,
  `age -d -i chave.txt viapiana_....dump.age | pg_restore --no-owner --schema=public -d "$SUPABASE_DB_URL"`.
  Teste a restauração uma vez depois de ligar o backup, e depois a cada
  trimestre.
- A chave privada do age fica só fora da nuvem (papel/cofre). Sem ela os
  backups não podem ser lidos.
