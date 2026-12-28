-- Aromas permitidos por produto.
-- NULL = todos os aromas ativos; lista = só esses; '{}' = produto sem aroma.
ALTER TABLE public.produtos ADD COLUMN IF NOT EXISTS aromas text[];
