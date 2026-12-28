-- HISTÓRICO — não é mais a fonte de verdade. Esquema atual: supabase/migrations/. Seed local: supabase/seed.sql.
-- Run this in the Supabase SQL Editor to set up the schema.

-- ── Tables ──────────────────────────────────────────────────────────────────

CREATE TABLE produtos (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  nome        TEXT        NOT NULL,
  tamanhos    TEXT[]      NOT NULL,
  descricao   TEXT,
  tag         TEXT,
  ordem       INTEGER     DEFAULT 0,
  ativo       BOOLEAN     DEFAULT TRUE,
  estoque     INTEGER     NOT NULL DEFAULT 0 CHECK (estoque >= 0),
  -- Preço por tamanho, em centavos: {"250ml": 7990, "500ml": 11990}
  precos      JSONB       NOT NULL DEFAULT '{}'::jsonb,
  -- URLs públicas do bucket "produtos" (primeira = principal). Vazio =
  -- o site usa as fotos embutidas (frontend/src/lib/produto-imagens.ts).
  imagens     TEXT[]      NOT NULL DEFAULT '{}',
  -- NULL = todos os aromas ativos; lista = só esses; '{}' = produto sem aroma
  aromas      TEXT[],
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Migration for databases created before the estoque column existed:
--   ALTER TABLE produtos ADD COLUMN estoque INTEGER NOT NULL DEFAULT 0 CHECK (estoque >= 0);

CREATE TABLE aromas (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  nome        TEXT        NOT NULL,
  ativo       BOOLEAN     DEFAULT TRUE,
  ordem       INTEGER     DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Pedido = cabeçalho (cliente, entrega, total); itens vivem em pedido_itens.
-- Campos de cliente/entrega são nullable no banco; a obrigatoriedade é
-- validada no backend (pedidos antigos, anteriores ao checkout, não os têm).
CREATE TABLE pedidos (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID,
  nome_cliente    TEXT,
  telefone        TEXT,
  cep             TEXT,
  rua             TEXT,
  numero          TEXT,
  complemento     TEXT,
  bairro          TEXT,
  cidade          TEXT,
  estado          TEXT,
  -- CPF (11 dígitos) ou CNPJ (14 dígitos) do cliente, só dígitos — o tipo é
  -- derivado do tamanho (exigido pelo Mercado Pago p/ boleto e cartão)
  cpf_cnpj        TEXT,
  observacoes     TEXT,
  -- total_centavos = itens + frete_centavos (frete recotado no servidor)
  total_centavos  INTEGER     NOT NULL DEFAULT 0 CHECK (total_centavos >= 0),
  frete_centavos  INTEGER     NOT NULL DEFAULT 0 CHECK (frete_centavos >= 0),
  -- Ex.: "PAC — Correios"; NULL quando a integração de frete está desligada
  frete_servico   TEXT,
  frete_prazo_dias INTEGER,
  -- Preenchido manualmente no admin quando o pedido é postado
  codigo_rastreio TEXT,
  status          TEXT        DEFAULT 'novo',
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE pedido_itens (
  id                       UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id                UUID        NOT NULL REFERENCES pedidos (id) ON DELETE CASCADE,
  produto_nome             TEXT        NOT NULL,
  tamanho                  TEXT        NOT NULL,
  aroma                    TEXT        NOT NULL,
  refil                    BOOLEAN     DEFAULT FALSE,
  quantidade               INTEGER     NOT NULL DEFAULT 1 CHECK (quantidade >= 1),
  preco_unitario_centavos  INTEGER     NOT NULL CHECK (preco_unitario_centavos >= 0),
  subtotal_centavos        INTEGER     NOT NULL CHECK (subtotal_centavos >= 0),
  created_at               TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX pedido_itens_pedido_idx ON pedido_itens (pedido_id);

-- Pagamentos: PIX (API Sicredi) + cartão/boleto (Mercado Pago). status guarda
-- o valor nativo do PSP — pix (Bacen): ATIVA, CONCLUIDA, REMOVIDA_*;
-- cartao/boleto (MP): pending, approved, rejected, cancelled, in_process,
-- refunded, charged_back. Pagamento confirmado também marca
-- pedidos.status = 'pago'. Backend-only (service role); RLS habilitado sem
-- policies.
CREATE TABLE pagamentos (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id       UUID        NOT NULL REFERENCES pedidos (id) ON DELETE CASCADE,
  metodo          TEXT        NOT NULL DEFAULT 'pix'
                              CHECK (metodo IN ('pix', 'cartao', 'boleto')),
  -- txid do Bacen (só PIX; UNIQUE permite múltiplos NULLs)
  txid            TEXT        UNIQUE,
  -- id do pagamento no Mercado Pago (só cartao/boleto)
  mp_payment_id   TEXT        UNIQUE,
  valor_centavos  INTEGER     NOT NULL CHECK (valor_centavos > 0),
  status          TEXT        NOT NULL DEFAULT 'ATIVA',
  -- pixCopiaECola retornado pelo Sicredi (usado para gerar o QR Code)
  brcode          TEXT,
  -- endToEndId do PIX recebido (preenchido na confirmação)
  e2eid           TEXT,
  -- Campos de exibição do Mercado Pago: boleto_url, boleto_linha_digitavel,
  -- boleto_vencimento, status_detail, parcelas, bandeira, email_pagador
  detalhes        JSONB,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  pago_em         TIMESTAMPTZ,
  CONSTRAINT pagamentos_identificador_psp
    CHECK ((metodo = 'pix' AND txid IS NOT NULL)
        OR (metodo IN ('cartao', 'boleto') AND mp_payment_id IS NOT NULL))
);

CREATE INDEX pagamentos_pedido_idx ON pagamentos (pedido_id);

-- Migration for databases created before Sprint 7 (Shipping/Melhor Envio):
--   see migrations/2026-07-15_sprint7_frete_rastreio.sql

-- Migration for databases created before the Sprint 3 stragglers (product
-- image uploads): see migrations/2026-07-14_sprint3_produtos_imagens.sql

-- Migration for databases created before Sprint 7 (Mercado Pago):
--   see migrations/2026-07-14_sprint7_mercado_pago.sql

-- Migration for databases created before Sprint 6 (PIX/Sicredi):
--   see migrations/2026-07-14_sprint6_pagamentos.sql

-- Migration for databases created before Sprint 5 (prices + order items):
--   ALTER TABLE produtos ADD COLUMN precos JSONB NOT NULL DEFAULT '{}'::jsonb;
--   UPDATE produtos SET precos = '{"250ml": 7990, "500ml": 11990}' WHERE nome = 'Difusor de Vidro';
--   UPDATE produtos SET precos = '{"250ml": 4990}'                 WHERE nome = 'Difusor PET';
--   UPDATE produtos SET precos = '{"120ml": 3990, "250ml": 5990}'  WHERE nome = 'Home Spray';
--   UPDATE produtos SET precos = '{"250ml": 3490, "500ml": 5490, "1L": 8990}' WHERE nome = 'Refil';
--   ALTER TABLE pedidos
--     ADD COLUMN user_id UUID, ADD COLUMN telefone TEXT, ADD COLUMN cep TEXT,
--     ADD COLUMN rua TEXT, ADD COLUMN numero TEXT, ADD COLUMN complemento TEXT,
--     ADD COLUMN bairro TEXT, ADD COLUMN cidade TEXT, ADD COLUMN estado TEXT,
--     ADD COLUMN total_centavos INTEGER NOT NULL DEFAULT 0 CHECK (total_centavos >= 0);
--   -- then create pedido_itens + index as above, move the old per-row item data:
--   INSERT INTO pedido_itens (pedido_id, produto_nome, tamanho, aroma, refil, quantidade,
--                             preco_unitario_centavos, subtotal_centavos)
--     SELECT id, produto_nome, tamanho, aroma, refil, quantidade, 0, 0 FROM pedidos;
--   ALTER TABLE pedidos DROP COLUMN produto_nome, DROP COLUMN tamanho, DROP COLUMN aroma,
--     DROP COLUMN refil, DROP COLUMN quantidade;
--   ALTER TABLE pedido_itens ENABLE ROW LEVEL SECURITY;
--   CREATE POLICY "pedido_itens_auth_all" ON pedido_itens FOR ALL TO authenticated USING (true) WITH CHECK (true);
--   -- direct anon inserts are no longer allowed (backend computes prices):
--   DROP POLICY "pedidos_public_insert" ON pedidos;
--   REVOKE INSERT ON TABLE pedidos FROM anon;

-- Migration for databases seeded before the July/2026 price table (official
-- "Tabela de Preços" sizes + prices):
--   UPDATE produtos SET tamanhos = ARRAY['100ml','250ml'],
--     descricao = 'Disponível em 100ml e 250ml. Frasco em vidro com fitas e varetas pretas.',
--     precos = '{"100ml": 6500, "250ml": 14990}'                             WHERE nome = 'Difusor de Vidro';
--   UPDATE produtos SET tamanhos = ARRAY['250ml'],
--     precos = '{"250ml": 6990}'                                             WHERE nome = 'Difusor PET';
--   UPDATE produtos SET tamanhos = ARRAY['100ml','250ml','500ml','1L'],
--     precos = '{"100ml": 4500, "250ml": 6990, "500ml": 9990, "1L": 17000}'  WHERE nome = 'Home Spray';
--   UPDATE produtos SET tamanhos = ARRAY['100ml','250ml','500ml','1L'],
--     precos = '{"100ml": 4500, "250ml": 6500, "500ml": 13000, "1L": 20000}' WHERE nome = 'Refil';

-- ── RLS ─────────────────────────────────────────────────────────────────────

ALTER TABLE produtos     ENABLE ROW LEVEL SECURITY;
ALTER TABLE aromas       ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedidos      ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedido_itens ENABLE ROW LEVEL SECURITY;
-- pagamentos: backend-only — RLS on, sem policies (anon/authenticated negados)
ALTER TABLE pagamentos   ENABLE ROW LEVEL SECURITY;

-- Public reads for the storefront
CREATE POLICY "produtos_public_read"  ON produtos FOR SELECT USING (ativo = TRUE);
CREATE POLICY "aromas_public_read"    ON aromas   FOR SELECT USING (ativo = TRUE);

-- Pedidos, itens e escrita no catálogo passam SÓ pelo backend (service role,
-- que ignora RLS). Nada acessa essas tabelas com o papel `authenticated`, então
-- não há policy para ele: RLS fica deny-by-default (só a service role entra).
-- NÃO recriar policies "TO authenticated USING(true)" aqui — davam leitura de
-- todos os pedidos (PII) a qualquer cliente logado. Ver
-- migrations/2026-07-20_rls_hardening.sql.

-- ── Grants ───────────────────────────────────────────────────────────────────
-- Anon role can read products/aromas; everything else goes through the backend
GRANT SELECT ON TABLE produtos TO anon;
GRANT SELECT ON TABLE aromas   TO anon;

-- ── Carrinho ─────────────────────────────────────────────────────────────────
-- Cart items live per authenticated user. Access is backend-only (service
-- role); RLS is enabled with no policies so anon/authenticated keys are denied.

CREATE TABLE carrinho_itens (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID        NOT NULL,
  produto_nome  TEXT        NOT NULL,
  tamanho       TEXT        NOT NULL,
  aroma         TEXT        NOT NULL,
  refil         BOOLEAN     DEFAULT FALSE,
  quantidade    INTEGER     NOT NULL DEFAULT 1,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX carrinho_itens_user_idx ON carrinho_itens (user_id);

ALTER TABLE carrinho_itens ENABLE ROW LEVEL SECURITY;

-- ── RBAC: papéis de usuário ──────────────────────────────────────────────────
-- One row per user with an elevated role; users without a row are customers.
-- Backend-only (service role): RLS enabled with no policies.

CREATE TABLE user_roles (
  user_id     UUID        PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  role        TEXT        NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'staff', 'admin')),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;

-- ── Auditoria ────────────────────────────────────────────────────────────────
-- Quem mudou o quê e quando (ações de equipe/admin). Gravado pelo backend
-- (service role); leitura só pelo endpoint admin. Backend-only: RLS sem
-- policies. Migration: migrations/2026-07-16_sprint10_audit_log.sql

CREATE TABLE audit_log (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID,
  -- Snapshot do e-mail: continua legível mesmo se a conta sumir depois
  user_email  TEXT,
  -- Ex.: 'pedido.atualizar', 'produto.estoque', 'usuario.role'
  acao        TEXT        NOT NULL,
  alvo_tipo   TEXT        NOT NULL,
  alvo_id     TEXT,
  detalhes    JSONB,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX audit_log_created_idx ON audit_log (created_at DESC);

ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

-- ── Estoque ──────────────────────────────────────────────────────────────────
-- Atomic stock adjustment. Called by the backend (service role) with a
-- negative delta when an order is created, or a positive delta to restock /
-- roll back. Fails instead of letting the stock go negative.

CREATE OR REPLACE FUNCTION ajustar_estoque(p_nome TEXT, p_delta INTEGER)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
  novo_estoque INTEGER;
BEGIN
  UPDATE produtos
  SET estoque = estoque + p_delta
  WHERE nome = p_nome AND estoque + p_delta >= 0
  RETURNING estoque INTO novo_estoque;

  IF novo_estoque IS NULL THEN
    IF EXISTS (SELECT 1 FROM produtos WHERE nome = p_nome) THEN
      RAISE EXCEPTION 'estoque_insuficiente';
    END IF;
    RAISE EXCEPTION 'produto_nao_encontrado';
  END IF;

  RETURN novo_estoque;
END;
$$;

-- Stock is managed exclusively through the backend's service role.
REVOKE ALL ON FUNCTION ajustar_estoque(TEXT, INTEGER) FROM PUBLIC, anon, authenticated;

-- ── Storage: avatars ─────────────────────────────────────────────────────────
-- Public-read bucket for profile pictures; uploads go through the backend
-- (service role), so no storage policies are needed.

INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', TRUE)
ON CONFLICT (id) DO NOTHING;

-- ── Storage: fotos de produto ────────────────────────────────────────────────
-- Public-read bucket for product photos; uploads go through the backend
-- (staff-only endpoints, service role), so no storage policies are needed.

INSERT INTO storage.buckets (id, name, public)
VALUES ('produtos', 'produtos', TRUE)
ON CONFLICT (id) DO NOTHING;

-- ── Seed data ────────────────────────────────────────────────────────────────

INSERT INTO produtos (nome, tamanhos, descricao, tag, ordem, estoque, precos, aromas) VALUES
  ('Difusor de Varetas (Vidro)', ARRAY['100ml', '250ml'], E'Difusor de Varetas em frasco de vidro, disponível em dois tamanhos: 100ml e 250ml. Acompanha kit de varetas de fibra.', 'Linha Premium', 1, 20, '{"100ml": 6500, "250ml": 14990}', NULL),
  ('Difusor Elétrico', ARRAY['Único'], E'O difusor elétrico é uma maneira prática e eficiente de perfumar os espaços. Compacto e de fácil utilização, funciona conectado à tomada, promovendo a difusão gradual da fragrância e proporcionando uma perfumação contínua e agradável.\n\nCom baixo consumo de energia e bivolt, é ideal para criar ambientes acolhedores e perfumados, unindo praticidade, funcionalidade e bem-estar no dia a dia.\n\nVendido sem essência: acompanha apenas o aparelho.', 'Novidade', 2, 20, '{"Único": 7000}', '{}'),
  ('Difusor de Varetas (PET)', ARRAY['250ml'], E'Praticidade e elegância para perfumar seus ambientes.\n\nCom frasco em PET, leve e resistente, acompanha varetas que promovem a difusão gradual e contínua da fragrância, mantendo o ambiente delicadamente perfumado.\n\nUm detalhe que transforma a atmosfera da sua casa.', 'Tamanho único', 3, 20, '{"250ml": 6990}', NULL),
  ('Home Spray', ARRAY['100ml', '250ml', '500ml', '1L'], E'Perfume seus ambientes instantaneamente com apenas algumas borrifadas.\n\nUma maneira prática de renovar a atmosfera, trazendo frescor, aconchego e personalidade aos espaços.\n\nFragrâncias marcantes para deixar sua presença no ar por muito mais tempo.', 'Aplicação rápida', 4, 20, '{"100ml": 4500, "250ml": 6990, "500ml": 9990, "1L": 17000}', NULL),
  ('Essência Concentrada', ARRAY['Tamanho Único'], E'Desenvolvida especialmente para difusores elétricos, nossa essência concentrada proporciona uma perfumação prática e envolvente. Com alta concentração aromática, libera gradualmente a fragrância por meio do aquecimento do aparelho, mantendo o ambiente perfumado e acolhedor por mais tempo.\n\nUma maneira simples de prolongar a experiência olfativa em cada espaço.', 'Novidade', 5, 20, '{"Tamanho Único": 4990}', NULL),
  ('Refil para Difusores', ARRAY['100ml', '250ml', '500ml', '1L'], E'Renove sua experiência olfativa e mantenha seus ambientes sempre perfumados.\n\nDisponíveis em diferentes volumes, nossos refis são ideais para reabastecer seu difusor de varetas e prolongar a presença das suas fragrâncias favoritas.\n\nAcompanha kit de varetas de madeira para uma perfumação contínua e delicada.\n\nMais praticidade para prolongar o aroma que você ama.', 'Recarregue & economize', 6, 20, '{"100ml": 4500, "250ml": 6500, "500ml": 13000, "1L": 20000}', NULL),
  ('Kit Lavabo', ARRAY['100ml', '250ml'], E'Elegância e cuidado em cada detalhe.\n\nNosso kit reúne difusor de varetas e sabonete líquido em frascos de vidro, criando uma composição sofisticada e funcional para deixar seu lavabo sempre perfumado e acolhedor.\n\nUm toque de charme que transforma pequenos espaços em experiências especiais.\n\nDisponível nos tamanhos 100 ml e 250 ml.', 'Para o lavabo', 7, 20, '{"100ml": 9500, "250ml": 22000}', NULL),
  ('Car Spray', ARRAY['30ml'], E'Leve suas fragrâncias favoritas para todos os caminhos.\n\nDesenvolvido para perfumar o interior do carro de maneira prática e instantânea, proporciona uma experiência olfativa agradável, transformando cada trajeto em um momento ainda mais especial.\n\nFragrâncias disponíveis:\nAlecrim, Cereja e Avelã, Tenuê e Vanilla.', 'Para o carro', 9, 20, '{"30ml": 2000}', ARRAY['Alecrim', 'Cereja e Avelã', 'Tenuê', 'Vanilla']),
  ('Difusor de Carro', ARRAY['Único'], E'Um toque de perfumação e personalidade para acompanhar você em todos os caminhos.\n\nCompacto e delicado, é desenvolvido para ser pendurado no retrovisor, proporcionando uma fragrância agradável e tornando cada trajeto uma experiência mais especial.\n\nFragrâncias disponíveis:\nAlecrim, Cereja e Avelã, Tenuê e Vanilla.', 'Para o carro', 10, 20, '{"Único": 2000}', ARRAY['Alecrim', 'Cereja e Avelã', 'Tenuê', 'Vanilla']),
  ('Varetas de Reposição', ARRAY['Kit com 5'], E'Renove a performance do seu difusor com nosso kit de varetas de reposição.\n\nAs varetas de fibra são desenvolvidas para auxiliar na absorção e difusão da fragrância e ajudam a manter a perfumação do ambiente de maneira contínua e delicada.\n\nKit com 5 unidades.\nA partir de R$ 8,00.', 'Reposição', 11, 20, '{"Kit com 5": 800}', '{}');

-- Aromas oficiais da Tabela de Preços (julho/2026)
INSERT INTO aromas (nome, ordem) VALUES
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
  ('Nara',                  12);
