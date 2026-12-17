-- Aceite das politicas da loja (fase 12, D-09).
--
-- pedidos: prova do aceite no momento da compra. Colunas anulaveis: pedidos
-- antigos nao tem aceite e nao recebem backfill (D-10). Nao entram em
-- CAMPOS_ANONIMIZAR_PEDIDOS (so versao + data, sem PII).
-- consentimentos: aceite no cadastro. CASCADE acompanha a exclusao da conta
-- (DELETE /auth/meus-dados). Acesso so pelo backend (service_role).

ALTER TABLE public.pedidos
  ADD COLUMN IF NOT EXISTS politicas_aceitas_em timestamptz,
  ADD COLUMN IF NOT EXISTS politicas_versao text;

CREATE TABLE public.consentimentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tipo text NOT NULL DEFAULT 'cadastro' CHECK (tipo IN ('cadastro')),
  politicas_versao text NOT NULL,
  aceito_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX consentimentos_user_id_idx ON public.consentimentos (user_id);

ALTER TABLE public.consentimentos ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.consentimentos FROM anon, authenticated;
GRANT ALL ON public.consentimentos TO service_role;
