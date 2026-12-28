-- Seed apenas para desenvolvimento local (Local Supabase, `supabase db reset`).
-- Nunca rodar em produção: não usar `supabase db push --include-seed`.
-- Copiado de backend/schema.sql (histórico).

-- Os buckets de Storage (avatars, produtos) vêm da migration
-- 20261024000001_storage_buckets.sql, não daqui: produção também precisa deles.

-- ── Seed data ──

INSERT INTO public.produtos (nome, tamanhos, descricao, tag, ordem, estoque, precos, aromas) VALUES
  ('Difusor de Varetas (Vidro)', ARRAY['100ml', '250ml'], E'Difusor de Varetas em frasco de vidro, disponível em dois tamanhos: 100ml e 250ml. Acompanha kit de varetas de fibra.', 'Linha Premium', 1, 20, '{"100ml": 6500, "250ml": 14990}', NULL),
  ('Difusor Elétrico', ARRAY['Único'], E'O difusor elétrico é uma maneira prática e eficiente de perfumar os espaços. Compacto e de fácil utilização, funciona conectado à tomada, promovendo a difusão gradual da fragrância e proporcionando uma perfumação contínua e agradável.\n\nCom baixo consumo de energia e bivolt, é ideal para criar ambientes acolhedores e perfumados, unindo praticidade, funcionalidade e bem-estar no dia a dia.\n\nVendido sem essência: acompanha apenas o aparelho.', 'Novidade', 2, 20, '{"Único": 7000}', '{}'),
  ('Difusor de Varetas (PET)', ARRAY['250ml'], E'Praticidade e elegância para perfumar seus ambientes.\n\nCom frasco em PET, leve e resistente, acompanha varetas que promovem a difusão gradual e contínua da fragrância, mantendo o ambiente delicadamente perfumado.\n\nUm detalhe que transforma a atmosfera da sua casa.', 'Tamanho único', 3, 20, '{"250ml": 6990}', NULL),
  ('Home Spray', ARRAY['100ml', '250ml', '500ml', '1L'], E'Perfume seus ambientes instantaneamente com apenas algumas borrifadas.\n\nUma maneira prática de renovar a atmosfera, trazendo frescor, aconchego e personalidade aos espaços.\n\nFragrâncias marcantes para deixar sua presença no ar por muito mais tempo.', 'Aplicação rápida', 4, 20, '{"100ml": 4500, "250ml": 6990, "500ml": 9990, "1L": 17000}', NULL),
  ('Essência Concentrada', ARRAY['Tamanho Único'], E'Desenvolvida especialmente para difusores elétricos, nossa essência concentrada proporciona uma perfumação prática e envolvente. Com alta concentração aromática, libera gradualmente a fragrância por meio do aquecimento do aparelho, mantendo o ambiente perfumado e acolhedor por mais tempo.\n\nUma maneira simples de prolongar a experiência olfativa em cada espaço.', 'Novidade', 5, 20, '{"Tamanho Único": 4990}', NULL),
  ('Refil para Difusores', ARRAY['100ml', '250ml', '500ml', '1L'], E'Renove sua experiência olfativa e mantenha seus ambientes sempre perfumados.\n\nDisponíveis em diferentes volumes, nossos refis são ideais para reabastecer seu difusor de varetas e prolongar a presença das suas fragrâncias favoritas.\n\nAcompanha kit de varetas de madeira para uma perfumação contínua e delicada.\n\nMais praticidade para prolongar o aroma que você ama.', 'Recarregue & economize', 6, 20, '{"100ml": 4500, "250ml": 6500, "500ml": 13000, "1L": 20000}', NULL),
  ('Kit Lavabo', ARRAY['100ml', '250ml'], E'Elegância e cuidado em cada detalhe.\n\nNosso kit reúne difusor de varetas e sabonete líquido em frascos de vidro, criando uma composição sofisticada e funcional para deixar seu lavabo sempre perfumado e acolhedor.\n\nUm toque de charme que transforma pequenos espaços em experiências especiais.\n\nDisponível nos tamanhos 100 ml e 250 ml.', 'Para o lavabo', 7, 20, '{"100ml": 9500, "250ml": 22000}', NULL),
  ('Car Spray', ARRAY['30ml'], E'Leve suas fragrâncias favoritas para todos os caminhos.\n\nDesenvolvido para perfumar o interior do carro de maneira prática e instantânea, proporciona uma experiência olfativa agradável, transformando cada trajeto em um momento ainda mais especial.\n\nFragrâncias disponíveis:\nAlecrim, Cereja e Avelã, Tenuê e Vanilla.', 'Para o carro', 9, 20, '{"30ml": 2000}', ARRAY['Alecrim', 'Cereja e Avelã', 'Tenuê', 'Vanilla']),
  ('Difusor de Carro', ARRAY['Único'], E'Um toque de perfumação e personalidade para acompanhar você em todos os caminhos.\n\nCompacto e delicado, é desenvolvido para ser pendurado no retrovisor, proporcionando uma fragrância agradável e tornando cada trajeto uma experiência mais especial.\n\nFragrâncias disponíveis:\nAlecrim, Cereja e Avelã, Tenuê e Vanilla.', 'Para o carro', 10, 20, '{"Único": 2000}', ARRAY['Alecrim', 'Cereja e Avelã', 'Tenuê', 'Vanilla']),
  ('Varetas de Reposição', ARRAY['Kit com 5'], E'Renove a performance do seu difusor com nosso kit de varetas de reposição.\n\nAs varetas de fibra são desenvolvidas para auxiliar na absorção e difusão da fragrância e ajudam a manter a perfumação do ambiente de maneira contínua e delicada.\n\nKit com 5 unidades.\nA partir de R$ 8,00.', 'Reposição', 11, 20, '{"Kit com 5": 800}', '{}')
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
  ('Vanilla',               11),
  ('Nara',                  12)
ON CONFLICT DO NOTHING;
