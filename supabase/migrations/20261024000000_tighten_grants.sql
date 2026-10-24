-- Aperta os privilégios herdados dos defaults do Supabase (review 10, WR-07).
--
-- O app só fala com o banco pelo backend, com a chave service_role (que tem
-- GRANTs explícitos e ignora RLS). O frontend não usa supabase-js: só carrega
-- imagens públicas do Storage, que não depende destes GRANTs. Então anon e
-- authenticated não precisam de nada em public além da leitura de vitrine que
-- as policies produtos_public_read/aromas_public_read já preveem.
--
-- O RLS continua ligado em todas as tabelas; isto é defesa em profundidade:
--   * TRUNCATE/TRIGGER/REFERENCES não passam pelo RLS e não devem existir
--     para anon/authenticated;
--   * sem os defaults abaixo, toda função criada numa migration futura fica
--     chamável por qualquer um via /rest/v1/rpc/<fn> com a chave anon.

-- 1) Objetos futuros criados por postgres em public: nada para anon/authenticated.
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "anon", "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "anon", "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON FUNCTIONS FROM "anon", "authenticated";

-- O EXECUTE para PUBLIC vem do default GLOBAL do Postgres; um default por
-- schema só soma ao global e não consegue removê-lo, por isso este é sem
-- IN SCHEMA. Vale para funções que o postgres criar em qualquer schema; o
-- service_role continua com EXECUTE em public pelo default por schema do
-- baseline (GRANT ALL ON FUNCTIONS TO service_role).
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

-- 2) Objetos existentes.
REVOKE ALL ON ALL TABLES IN SCHEMA "public" FROM "anon", "authenticated";
REVOKE ALL ON ALL SEQUENCES IN SCHEMA "public" FROM "anon", "authenticated";
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA "public" FROM PUBLIC, "anon", "authenticated";

-- 3) Única leitura pública prevista: vitrine (as policies filtram ativo = true).
GRANT SELECT ON TABLE "public"."produtos" TO "anon", "authenticated";
GRANT SELECT ON TABLE "public"."aromas" TO "anon", "authenticated";

-- service_role mantém tudo (GRANTs explícitos do baseline, inclusive EXECUTE
-- nas funções de estoque usadas via supabase.rpc). Reafirmado aqui para a
-- migration não depender da ordem dos REVOKEs acima.
GRANT ALL ON ALL TABLES IN SCHEMA "public" TO "service_role";
GRANT ALL ON ALL SEQUENCES IN SCHEMA "public" TO "service_role";
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA "public" TO "service_role";
