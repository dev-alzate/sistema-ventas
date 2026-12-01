-- =========================================================
-- 06_vendedora.sql — Nombre de la vendedora que atendió cada venta
-- (para calcular bonificaciones en el cuadre del admin)
-- Ejecutar en Supabase → SQL Editor → New query → Run
-- Se puede ejecutar varias veces. No modifica las ventas que ya existen:
-- quedan sin vendedora (null).
-- =========================================================

-- Es distinta de vendedor_id, que es el USUARIO que registró la venta (la caja del local).
alter table public.ventas
  add column if not exists vendedora text
  check (vendedora is null or char_length(btrim(vendedora)) between 1 and 60);

-- Avisa a la API de Supabase que hay una columna nueva
notify pgrst, 'reload schema';

-- Comprobación: debe salir 1 fila (vendedora, text, YES)
select column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public' and table_name = 'ventas' and column_name = 'vendedora';
