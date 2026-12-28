-- Contador de visitas do painel admin: só totais por dia e página, sem IP,
-- cookie ou qualquer dado pessoal. Acesso apenas pelo backend (service_role).
CREATE TABLE public.visitas_diarias (
  dia date NOT NULL,
  caminho text NOT NULL,
  visitas integer NOT NULL DEFAULT 0,
  paginas integer NOT NULL DEFAULT 0,
  PRIMARY KEY (dia, caminho)
);

ALTER TABLE public.visitas_diarias ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.visitas_diarias FROM anon, authenticated;
GRANT ALL ON public.visitas_diarias TO service_role;

CREATE FUNCTION public.registrar_visita(p_caminho text, p_nova boolean) RETURNS void
LANGUAGE sql SET search_path = '' AS $$
  INSERT INTO public.visitas_diarias AS v (dia, caminho, visitas, paginas)
  VALUES ((now() AT TIME ZONE 'America/Sao_Paulo')::date, p_caminho, p_nova::int, 1)
  ON CONFLICT (dia, caminho) DO UPDATE
    SET visitas = v.visitas + excluded.visitas, paginas = v.paginas + 1;
$$;

CREATE FUNCTION public.resumo_visitas(p_dias integer) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = '' AS $$
  WITH hoje AS (SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS d),
  periodo AS (
    SELECT v.* FROM public.visitas_diarias v, hoje WHERE v.dia > hoje.d - p_dias
  )
  SELECT jsonb_build_object(
    'por_dia', (
      SELECT jsonb_agg(jsonb_build_object('dia', x.dia, 'visitas', x.visitas, 'paginas', x.paginas) ORDER BY x.dia DESC)
      FROM (
        SELECT (hoje.d - n) AS dia, coalesce(sum(p.visitas), 0) AS visitas, coalesce(sum(p.paginas), 0) AS paginas
        FROM hoje CROSS JOIN generate_series(0, p_dias - 1) AS n
        LEFT JOIN periodo p ON p.dia = hoje.d - n
        GROUP BY 1
      ) x
    ),
    'por_pagina', coalesce((
      SELECT jsonb_agg(jsonb_build_object('caminho', y.caminho, 'paginas', y.paginas) ORDER BY y.paginas DESC, y.caminho)
      FROM (
        SELECT caminho, sum(paginas) AS paginas FROM periodo
        GROUP BY caminho ORDER BY 2 DESC, 1 LIMIT 20
      ) y
    ), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.registrar_visita(text, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.resumo_visitas(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_visita(text, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.resumo_visitas(integer) TO service_role;
