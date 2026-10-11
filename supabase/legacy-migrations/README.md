# Migrations legadas (somente histórico)

Estes 18 arquivos eram aplicados à mão no SQL Editor do Supabase antes da
adoção do Supabase CLI (fase 10, D-27). Todo o efeito deles já está contido em
`supabase/migrations/20261010000000_baseline.sql`, gerado a partir do esquema
de produção verificado em 2026-10-11.

**Nunca rode estes arquivos contra nenhum banco** (nem local, nem produção).
Mudanças novas de esquema: `supabase migration new <nome>`.

| Arquivo | Conteúdo |
|---------|----------|
| `2026-07-11_catalogo_tabela_precos.sql` | Produtos e aromas da Tabela de Preços (julho/2026) |
| `2026-07-11_fix_carrinho_aromas.sql` | Corrige itens de carrinho com aromas renomeados/desativados |
| `2026-07-11_sprint4-5_estoque_precos_pedido_itens.sql` | Estoque, preços por tamanho e tabela `pedido_itens` |
| `2026-07-13_remover_refil_sabonete.sql` | Remove o Refil de Sabonete Líquido da vitrine |
| `2026-07-14_sprint3_produtos_imagens.sql` | Coluna `produtos.imagens` e bucket de fotos |
| `2026-07-14_sprint6_pagamentos.sql` | Tabela `pagamentos` (PIX Sicredi, depois removido) |
| `2026-07-14_sprint7_mercado_pago.sql` | Generaliza `pagamentos` para Mercado Pago (cartão + boleto) |
| `2026-07-15_sprint7_frete_rastreio.sql` | Frete no pedido e código de rastreamento |
| `2026-07-15_sprint8_cpf_cnpj.sql` | `pedidos.cpf_cnpj` (compra como pessoa jurídica) |
| `2026-07-16_sprint10_audit_log.sql` | Tabela `audit_log` das ações de equipe/admin |
| `2026-07-20_rls_hardening.sql` | Remove policies amplas `TO authenticated USING(true)` |
| `2026-07-27_audit_issues.sql` | Correções da auditoria de 2026-07-27 |
| `2026-07-28_email_cliente.sql` | `pedidos.email_cliente` para e-mails transacionais |
| `2026-08-16_avaliacoes.sql` | Tabela `avaliacoes` de produtos |
| `2026-08-28_avaliacao_moderado_em.sql` | `avaliacoes.moderado_em` (rejeitadas vs. pendentes) |
| `2026-08-28_indexes_pedidos.sql` | Índices de `pedidos` por usuário e por status/data |
| `2026-08-28_unique_nome_produtos_aromas.sql` | Nome único em `produtos` e `aromas` |
| `2026-09-13_mp_pix_constraint.sql` | CHECK de identificador PSP para PIX via Mercado Pago (aplicada em prod só em 2026-10-11) |
