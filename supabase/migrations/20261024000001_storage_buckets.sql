-- Buckets de Storage usados pelo backend (review 10, WR-08).
--
-- Antes só existiam no seed.sql, que nunca roda em produção: um projeto novo
-- ou restaurado a partir de supabase/migrations/ ficava sem buckets e os
-- uploads de avatar/foto de produto falhavam. Idempotente: em produção os
-- buckets já existem e o ON CONFLICT não altera nada.
--
-- Leitura pública; uploads só pelo backend (endpoints autenticados, chave
-- service_role), então nenhuma policy de storage é necessária.

INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('produtos', 'produtos', TRUE)
ON CONFLICT (id) DO NOTHING;
