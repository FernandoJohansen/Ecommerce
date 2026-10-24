-- Limpeza dos dados de teste do banco de produção (D-13, D-14).
--
-- Apaga pedidos, itens, pagamentos, avaliações, eventos de webhook, carrinhos,
-- log de auditoria e contas de teste. NUNCA toca em produtos, aromas, storage
-- nem user_roles (os papéis das contas apagadas saem por ON DELETE CASCADE).
-- Mantém: contas com papel admin/staff e a conta de :admin_email.
--
-- Pré-condições:
--   - senha do banco/pooler rotacionada (D-30);
--   - backup verificado e restaurado com sucesso no Local Supabase (D-13);
--   - dev local já roda no Local Supabase, nada mais grava teste em prod (D-14).
--
-- Uso:
--   Ensaio (rollback automático: o psql sai com a transação aberta):
--     psql "$URL" -v admin_email=<seu email> -f scripts/sql/limpeza_dados_teste.sql
--   Execução real:
--     psql "$URL" -v admin_email=<seu email>
--     \i scripts/sql/limpeza_dados_teste.sql
--     -- revise a Conferência e digite COMMIT; ou ROLLBACK;

\set ON_ERROR_STOP on

\if :{?admin_email}
\else
  \echo 'ERRO: informe o e-mail do admin: psql ... -v admin_email=<seu email>'
  \quit
\endif

-- ── 1. Revisão ───────────────────────────────────────────────────────────────

\echo '== Contagens ANTES =='
SELECT 'pedidos' AS tabela, count(*) FROM public.pedidos
UNION ALL SELECT 'pedido_itens', count(*) FROM public.pedido_itens
UNION ALL SELECT 'pagamentos', count(*) FROM public.pagamentos
UNION ALL SELECT 'webhook_events', count(*) FROM public.webhook_events
UNION ALL SELECT 'avaliacoes', count(*) FROM public.avaliacoes
UNION ALL SELECT 'carrinho_itens', count(*) FROM public.carrinho_itens
UNION ALL SELECT 'audit_log', count(*) FROM public.audit_log
UNION ALL SELECT 'auth.users', count(*) FROM auth.users
UNION ALL SELECT 'user_roles', count(*) FROM public.user_roles
UNION ALL SELECT 'produtos', count(*) FROM public.produtos
UNION ALL SELECT 'aromas', count(*) FROM public.aromas;

\echo '== Arquivos no storage por bucket =='
SELECT bucket_id, count(*) FROM storage.objects GROUP BY bucket_id ORDER BY bucket_id;

\echo '== Contas: MANTER / APAGAR =='
SELECT u.id, u.email, u.created_at, r.role,
       CASE WHEN r.role IN ('admin', 'staff') OR u.email = :'admin_email'
            THEN 'MANTER' ELSE 'APAGAR' END AS acao
FROM auth.users u
LEFT JOIN public.user_roles r ON r.user_id = u.id
ORDER BY acao DESC, u.created_at;

SELECT EXISTS (
  SELECT 1 FROM auth.users u
  JOIN public.user_roles r ON r.user_id = u.id
  WHERE u.email = :'admin_email' AND r.role = 'admin'
) AS admin_ok \gset

\if :admin_ok
\else
  \echo 'ERRO: nenhuma conta com esse e-mail e papel admin. Nada foi alterado.'
  \quit
\endif

-- ── 2. Limpeza (filhos antes dos pais, funciona com ou sem cascade) ──────────

BEGIN;

DELETE FROM public.avaliacoes;
DELETE FROM public.pagamentos;
DELETE FROM public.pedido_itens;
DELETE FROM public.pedidos;
DELETE FROM public.webhook_events;
DELETE FROM public.carrinho_itens;
DELETE FROM public.audit_log;
DELETE FROM auth.users
WHERE email IS DISTINCT FROM :'admin_email'
  AND id NOT IN (SELECT user_id FROM public.user_roles WHERE role IN ('admin', 'staff'));

-- ── 3. Conferência (dentro da transação aberta) ──────────────────────────────

\echo '== Contagens DEPOIS (ainda sem COMMIT) =='
SELECT 'pedidos' AS tabela, count(*) FROM public.pedidos
UNION ALL SELECT 'pedido_itens', count(*) FROM public.pedido_itens
UNION ALL SELECT 'pagamentos', count(*) FROM public.pagamentos
UNION ALL SELECT 'webhook_events', count(*) FROM public.webhook_events
UNION ALL SELECT 'avaliacoes', count(*) FROM public.avaliacoes
UNION ALL SELECT 'carrinho_itens', count(*) FROM public.carrinho_itens
UNION ALL SELECT 'audit_log', count(*) FROM public.audit_log
UNION ALL SELECT 'auth.users', count(*) FROM auth.users
UNION ALL SELECT 'user_roles', count(*) FROM public.user_roles
UNION ALL SELECT 'produtos', count(*) FROM public.produtos
UNION ALL SELECT 'aromas', count(*) FROM public.aromas;

\echo '== Contas restantes =='
SELECT u.email, r.role
FROM auth.users u
LEFT JOIN public.user_roles r ON r.user_id = u.id
ORDER BY u.email;

\echo '== Avatares órfãos (apagar em Dashboard > Storage > avatars; LGPD) =='
-- O backend sobe avatares com a service_role, então storage.objects.owner é
-- NULL (e `NULL NOT IN (...)` nunca casa). O dono vem do nome do objeto,
-- `{user_id}.{ext}` (backend/app/api/v1/auth.py). Lista os nomes para apagar.
SELECT o.name AS avatar_orfao
FROM storage.objects o
WHERE o.bucket_id = 'avatars'
  AND NOT EXISTS (
    SELECT 1 FROM auth.users u WHERE u.id::text = split_part(o.name, '.', 1)
  )
ORDER BY o.name;

\echo 'Revise acima. Digite COMMIT; para gravar ou ROLLBACK; para desfazer.'
