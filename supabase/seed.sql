-- Seed apenas para desenvolvimento local (Local Supabase, `supabase db reset`).
-- Nunca rodar em produção: não usar `supabase db push --include-seed`.
-- Copiado de backend/schema.sql (histórico).

INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', TRUE)
ON CONFLICT (id) DO NOTHING;

-- ── Storage: fotos de produto ────────────────────────────────────────────────
-- Public-read bucket for product photos; uploads go through the backend
-- (staff-only endpoints, service role), so no storage policies are needed.

INSERT INTO storage.buckets (id, name, public)
VALUES ('produtos', 'produtos', TRUE)
ON CONFLICT (id) DO NOTHING;

-- ── Seed data ──

INSERT INTO public.produtos (nome, tamanhos, descricao, tag, ordem, estoque, precos) VALUES
  ('Difusor de Vidro',     ARRAY['100ml', '250ml'],                'Disponível em 100ml e 250ml. Frasco em vidro com fitas e varetas pretas.', 'Linha Premium',          1, 20, '{"100ml": 6500, "250ml": 14990}'),
  ('Difusor PET',          ARRAY['250ml'],                          'Tamanho único 250ml. Praticidade em embalagem leve e resistente.',          'Tamanho único',          2, 20, '{"250ml": 6990}'),
  ('Home Spray',           ARRAY['100ml', '250ml', '500ml', '1L'],  'Borrife e perfume o ambiente em segundos. Fixação prolongada.',             'Aplicação rápida',       3, 20, '{"100ml": 4500, "250ml": 6990, "500ml": 9990, "1L": 17000}'),
  ('Refil',                ARRAY['100ml', '250ml', '500ml', '1L'],  'Renove o aroma do seu difusor com nossos refis em diversos volumes. Acompanha kit de varetas de madeira.', 'Recarregue & economize', 4, 20, '{"100ml": 4500, "250ml": 6500, "500ml": 13000, "1L": 20000}'),
  ('Kit Lavabo',           ARRAY['100ml', '250ml'],                 'Difusor e sabonete líquido em vidro para o lavabo. Disponível em 100ml e 250ml.',                          'Para o lavabo',          5, 20, '{"100ml": 9500, "250ml": 22000}'),
  ('CarSpray',             ARRAY['60ml'],                           'Spray de 60ml para perfumar o carro. Aromas: Alecrim, Chá Branco, Cereja e Avelã, Tenuê e Vanilla.',       'Para o carro',           7, 20, '{"60ml": 2000}'),
  ('Difusor de Carro',     ARRAY['Único'],                          'Difusor compacto para o retrovisor. Aromas: Alecrim, Chá Branco, Cereja e Avelã, Tenuê e Vanilla.',        'Para o carro',           8, 20, '{"Único": 2000}'),
  ('Varetas',              ARRAY['Kit com 5'],                      'Kit com 5 varetas de reposição para difusores.',                                                           'Reposição',              9, 20, '{"Kit com 5": 800}')
ON CONFLICT DO NOTHING;

-- Aromas oficiais da Tabela de Preços (julho/2026)
INSERT INTO public.aromas (nome, ordem) VALUES
  ('Alecrim',                1),
  ('Baby',                   2),
  ('Bamboo',                 3),
  ('Capim-Limão',            4),
  ('Cereja e Avelã',         5),
  ('Chá Branco',             6),
  ('Chá Branco com Vanilla', 7),
  ('Lavanda',                8),
  ('Tenuê',                  9),
  ('Tenuê com Chá Branco',  10),
  ('Vanilla',               11)
ON CONFLICT DO NOTHING;
