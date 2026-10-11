-- Baseline: esquema public de produção verificado em 2026-10-11 (D-27).
-- Substitui backend/schema.sql + 18 migrations legadas, arquivadas em
-- supabase/legacy-migrations/. Nunca editar; mudanças novas via
-- `supabase migration new`.




SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE OR REPLACE FUNCTION "public"."ajustar_estoque"("p_nome" "text", "p_delta" integer) RETURNS integer
    LANGUAGE "plpgsql"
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


ALTER FUNCTION "public"."ajustar_estoque"("p_nome" "text", "p_delta" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."repor_estoque_pedido"("itens" "jsonb") RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  item RECORD;
BEGIN
  FOR item IN
    SELECT (value->>'nome')              AS nome,
           (value->>'quantidade')::INT   AS quantidade
    FROM jsonb_array_elements(itens)
  LOOP
    UPDATE produtos
       SET estoque = estoque + item.quantidade
     WHERE nome = item.nome;
  END LOOP;
END;
$$;


ALTER FUNCTION "public"."repor_estoque_pedido"("itens" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."reservar_estoque_pedido"("itens" "jsonb") RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  item RECORD;
BEGIN
  FOR item IN
    SELECT (value->>'nome')              AS nome,
           (value->>'quantidade')::INT   AS quantidade
    FROM jsonb_array_elements(itens)
  LOOP
    UPDATE produtos
       SET estoque = estoque - item.quantidade
     WHERE nome = item.nome
       AND estoque - item.quantidade >= 0;

    IF NOT FOUND THEN
      IF EXISTS (SELECT 1 FROM produtos WHERE nome = item.nome) THEN
        RAISE EXCEPTION 'estoque_insuficiente:%', item.nome;
      END IF;
      RAISE EXCEPTION 'produto_nao_encontrado:%', item.nome;
    END IF;
  END LOOP;
END;
$$;


ALTER FUNCTION "public"."reservar_estoque_pedido"("itens" "jsonb") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."aromas" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "nome" "text" NOT NULL,
    "ativo" boolean DEFAULT true,
    "ordem" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."aromas" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."audit_log" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "user_email" "text",
    "acao" "text" NOT NULL,
    "alvo_tipo" "text" NOT NULL,
    "alvo_id" "text",
    "detalhes" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."audit_log" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."avaliacoes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "pedido_id" "uuid" NOT NULL,
    "produto_id" "uuid",
    "produto_nome" "text" NOT NULL,
    "nota" smallint NOT NULL,
    "comentario" "text",
    "aprovado" boolean DEFAULT false NOT NULL,
    "nome_avaliador" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "moderado_em" timestamp with time zone,
    CONSTRAINT "avaliacoes_comentario_check" CHECK ((("comentario" IS NULL) OR ("length"("comentario") <= 1000))),
    CONSTRAINT "avaliacoes_nota_check" CHECK ((("nota" >= 1) AND ("nota" <= 5)))
);


ALTER TABLE "public"."avaliacoes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."carrinho_itens" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "produto_nome" "text" NOT NULL,
    "tamanho" "text" NOT NULL,
    "aroma" "text" NOT NULL,
    "refil" boolean DEFAULT false,
    "quantidade" integer DEFAULT 1 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."carrinho_itens" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."pagamentos" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "pedido_id" "uuid" NOT NULL,
    "txid" "text",
    "valor_centavos" integer NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "brcode" "text",
    "e2eid" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "pago_em" timestamp with time zone,
    "metodo" "text" DEFAULT 'pix'::"text" NOT NULL,
    "mp_payment_id" "text",
    "detalhes" "jsonb",
    CONSTRAINT "pagamentos_identificador_psp" CHECK ((("txid" IS NOT NULL) OR ("mp_payment_id" IS NOT NULL))),
    CONSTRAINT "pagamentos_metodo_check" CHECK (("metodo" = ANY (ARRAY['pix'::"text", 'cartao'::"text", 'boleto'::"text"]))),
    CONSTRAINT "pagamentos_valor_centavos_check" CHECK (("valor_centavos" > 0))
);


ALTER TABLE "public"."pagamentos" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."pedido_itens" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "pedido_id" "uuid" NOT NULL,
    "produto_nome" "text" NOT NULL,
    "tamanho" "text" NOT NULL,
    "aroma" "text" NOT NULL,
    "refil" boolean DEFAULT false,
    "quantidade" integer DEFAULT 1 NOT NULL,
    "preco_unitario_centavos" integer NOT NULL,
    "subtotal_centavos" integer NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "pedido_itens_preco_unitario_centavos_check" CHECK (("preco_unitario_centavos" >= 0)),
    CONSTRAINT "pedido_itens_quantidade_check" CHECK (("quantidade" >= 1)),
    CONSTRAINT "pedido_itens_subtotal_centavos_check" CHECK (("subtotal_centavos" >= 0))
);


ALTER TABLE "public"."pedido_itens" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."pedidos" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "nome_cliente" "text",
    "observacoes" "text",
    "status" "text" DEFAULT 'novo'::"text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "user_id" "uuid",
    "telefone" "text",
    "cep" "text",
    "rua" "text",
    "numero" "text",
    "complemento" "text",
    "bairro" "text",
    "cidade" "text",
    "estado" "text",
    "total_centavos" integer DEFAULT 0 NOT NULL,
    "cpf_cnpj" "text",
    "frete_centavos" integer DEFAULT 0 NOT NULL,
    "frete_servico" "text",
    "frete_prazo_dias" integer,
    "codigo_rastreio" "text",
    "anonymized_at" timestamp with time zone,
    "email_cliente" "text",
    CONSTRAINT "pedidos_frete_centavos_check" CHECK (("frete_centavos" >= 0)),
    CONSTRAINT "pedidos_status_valido" CHECK (("status" = ANY (ARRAY['novo'::"text", 'em_andamento'::"text", 'pago'::"text", 'enviado'::"text", 'concluido'::"text", 'cancelado'::"text", 'expirado'::"text", 'reembolsado'::"text"]))),
    CONSTRAINT "pedidos_total_centavos_check" CHECK (("total_centavos" >= 0))
);


ALTER TABLE "public"."pedidos" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."produtos" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "nome" "text" NOT NULL,
    "tamanhos" "text"[] NOT NULL,
    "descricao" "text",
    "tag" "text",
    "ordem" integer DEFAULT 0,
    "ativo" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "estoque" integer DEFAULT 0 NOT NULL,
    "precos" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "imagens" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    CONSTRAINT "produtos_estoque_check" CHECK (("estoque" >= 0))
);


ALTER TABLE "public"."produtos" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_roles" (
    "user_id" "uuid" NOT NULL,
    "role" "text" DEFAULT 'customer'::"text" NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "user_roles_role_check" CHECK (("role" = ANY (ARRAY['customer'::"text", 'staff'::"text", 'admin'::"text"])))
);


ALTER TABLE "public"."user_roles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."webhook_events" (
    "event_id" "text" NOT NULL,
    "provider" "text" NOT NULL,
    "processed_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."webhook_events" OWNER TO "postgres";


ALTER TABLE ONLY "public"."aromas"
    ADD CONSTRAINT "aromas_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."audit_log"
    ADD CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."avaliacoes"
    ADD CONSTRAINT "avaliacoes_pedido_id_produto_nome_key" UNIQUE ("pedido_id", "produto_nome");



ALTER TABLE ONLY "public"."avaliacoes"
    ADD CONSTRAINT "avaliacoes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."carrinho_itens"
    ADD CONSTRAINT "carrinho_itens_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."pagamentos"
    ADD CONSTRAINT "pagamentos_mp_payment_id_key" UNIQUE ("mp_payment_id");



ALTER TABLE ONLY "public"."pagamentos"
    ADD CONSTRAINT "pagamentos_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."pagamentos"
    ADD CONSTRAINT "pagamentos_txid_key" UNIQUE ("txid");



ALTER TABLE ONLY "public"."pedido_itens"
    ADD CONSTRAINT "pedido_itens_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."pedidos"
    ADD CONSTRAINT "pedidos_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."produtos"
    ADD CONSTRAINT "produtos_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_roles"
    ADD CONSTRAINT "user_roles_pkey" PRIMARY KEY ("user_id");



ALTER TABLE ONLY "public"."webhook_events"
    ADD CONSTRAINT "webhook_events_pkey" PRIMARY KEY ("event_id");



CREATE UNIQUE INDEX "aromas_nome_unique" ON "public"."aromas" USING "btree" ("nome");



CREATE INDEX "audit_log_created_idx" ON "public"."audit_log" USING "btree" ("created_at" DESC);



CREATE INDEX "avaliacoes_pendentes_idx" ON "public"."avaliacoes" USING "btree" ("moderado_em") WHERE ("moderado_em" IS NULL);



CREATE INDEX "avaliacoes_produto_aprovado_idx" ON "public"."avaliacoes" USING "btree" ("produto_id", "aprovado");



CREATE INDEX "carrinho_itens_user_idx" ON "public"."carrinho_itens" USING "btree" ("user_id");



CREATE UNIQUE INDEX "pagamentos_e2eid_unique" ON "public"."pagamentos" USING "btree" ("e2eid") WHERE ("e2eid" IS NOT NULL);



CREATE INDEX "pagamentos_pedido_idx" ON "public"."pagamentos" USING "btree" ("pedido_id");



CREATE INDEX "pedido_itens_pedido_idx" ON "public"."pedido_itens" USING "btree" ("pedido_id");



CREATE INDEX "pedidos_status_created_idx" ON "public"."pedidos" USING "btree" ("status", "created_at");



CREATE INDEX "pedidos_user_id_idx" ON "public"."pedidos" USING "btree" ("user_id");



CREATE UNIQUE INDEX "produtos_nome_unique" ON "public"."produtos" USING "btree" ("nome");



ALTER TABLE ONLY "public"."avaliacoes"
    ADD CONSTRAINT "avaliacoes_pedido_id_fkey" FOREIGN KEY ("pedido_id") REFERENCES "public"."pedidos"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."avaliacoes"
    ADD CONSTRAINT "avaliacoes_produto_id_fkey" FOREIGN KEY ("produto_id") REFERENCES "public"."produtos"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."pagamentos"
    ADD CONSTRAINT "pagamentos_pedido_id_fkey" FOREIGN KEY ("pedido_id") REFERENCES "public"."pedidos"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."pedido_itens"
    ADD CONSTRAINT "pedido_itens_pedido_id_fkey" FOREIGN KEY ("pedido_id") REFERENCES "public"."pedidos"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_roles"
    ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE "public"."aromas" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "aromas_public_read" ON "public"."aromas" FOR SELECT USING (("ativo" = true));



ALTER TABLE "public"."audit_log" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."avaliacoes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."carrinho_itens" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."pagamentos" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."pedido_itens" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."pedidos" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."produtos" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "produtos_public_read" ON "public"."produtos" FOR SELECT USING (("ativo" = true));



ALTER TABLE "public"."user_roles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."webhook_events" ENABLE ROW LEVEL SECURITY;


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



REVOKE ALL ON FUNCTION "public"."ajustar_estoque"("p_nome" "text", "p_delta" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."ajustar_estoque"("p_nome" "text", "p_delta" integer) TO "service_role";



REVOKE ALL ON FUNCTION "public"."repor_estoque_pedido"("itens" "jsonb") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."repor_estoque_pedido"("itens" "jsonb") TO "service_role";



REVOKE ALL ON FUNCTION "public"."reservar_estoque_pedido"("itens" "jsonb") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."reservar_estoque_pedido"("itens" "jsonb") TO "service_role";



GRANT ALL ON TABLE "public"."aromas" TO "anon";
GRANT ALL ON TABLE "public"."aromas" TO "authenticated";
GRANT ALL ON TABLE "public"."aromas" TO "service_role";



GRANT ALL ON TABLE "public"."audit_log" TO "anon";
GRANT ALL ON TABLE "public"."audit_log" TO "authenticated";
GRANT ALL ON TABLE "public"."audit_log" TO "service_role";



GRANT ALL ON TABLE "public"."avaliacoes" TO "anon";
GRANT ALL ON TABLE "public"."avaliacoes" TO "authenticated";
GRANT ALL ON TABLE "public"."avaliacoes" TO "service_role";



GRANT ALL ON TABLE "public"."carrinho_itens" TO "anon";
GRANT ALL ON TABLE "public"."carrinho_itens" TO "authenticated";
GRANT ALL ON TABLE "public"."carrinho_itens" TO "service_role";



GRANT ALL ON TABLE "public"."pagamentos" TO "anon";
GRANT ALL ON TABLE "public"."pagamentos" TO "authenticated";
GRANT ALL ON TABLE "public"."pagamentos" TO "service_role";



GRANT ALL ON TABLE "public"."pedido_itens" TO "anon";
GRANT ALL ON TABLE "public"."pedido_itens" TO "service_role";



GRANT SELECT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "public"."pedidos" TO "anon";
GRANT ALL ON TABLE "public"."pedidos" TO "service_role";



GRANT ALL ON TABLE "public"."produtos" TO "anon";
GRANT ALL ON TABLE "public"."produtos" TO "authenticated";
GRANT ALL ON TABLE "public"."produtos" TO "service_role";



GRANT ALL ON TABLE "public"."user_roles" TO "anon";
GRANT ALL ON TABLE "public"."user_roles" TO "authenticated";
GRANT ALL ON TABLE "public"."user_roles" TO "service_role";



GRANT ALL ON TABLE "public"."webhook_events" TO "anon";
GRANT ALL ON TABLE "public"."webhook_events" TO "authenticated";
GRANT ALL ON TABLE "public"."webhook_events" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";








-- Revogações que existem em produção mas que o dump não emite: o dump só lista
-- os GRANTs presentes, e num banco novo os default privileges do Supabase dão
-- ALL a anon/authenticated em toda tabela e função criada em public.
-- Sem isto o banco local fica mais permissivo que produção.
REVOKE ALL ON FUNCTION "public"."ajustar_estoque"("p_nome" "text", "p_delta" integer) FROM "anon", "authenticated";
REVOKE ALL ON FUNCTION "public"."repor_estoque_pedido"("itens" "jsonb") FROM "anon", "authenticated";
REVOKE ALL ON FUNCTION "public"."reservar_estoque_pedido"("itens" "jsonb") FROM "anon", "authenticated";
REVOKE ALL ON TABLE "public"."pedido_itens" FROM "authenticated";
REVOKE ALL ON TABLE "public"."pedidos" FROM "authenticated";
REVOKE INSERT ON TABLE "public"."pedidos" FROM "anon";
