-- Se congela el costo observado al cambiar el precio. Así el mismo alza de
-- insumos no habilita aumentos sucesivos sobre un plato.
alter table public.historial_precios_venta add column costo_exacto numeric check (costo_exacto>0);
create function valle_privado.costo_al_aprobar_precio() returns trigger language plpgsql set search_path='' as $$
declare costo_anterior numeric;
begin
  select actual,base into strict new.costo_exacto,costo_anterior from valle_privado.costos where producto_id=new.producto_id;
  select coalesce((select h.costo_exacto from public.historial_precios_venta h where h.producto_id=new.producto_id
     and h.costo_exacto is not null order by h.id desc limit 1),costo_anterior) into costo_anterior;
  if new.costo_exacto<=costo_anterior then raise exception 'El costo no ha subido desde el precio de venta anterior.'; end if;
  return new;
end $$;
create trigger validar_alza before insert on public.historial_precios_venta
  for each row execute function valle_privado.costo_al_aprobar_precio();

-- Conserva la fecha de operación, aunque el reloj real y la demo estén en días diferentes.
create or replace function valle_privado.merma(payload jsonb) returns jsonb language plpgsql set search_path='' as $$
declare ins public.insumos; cantidad integer:=valle_privado.entero(payload->'quantity');
 razon text:=valle_privado.motivo(payload->'reason'); identificador text:=gen_random_uuid()::text;
begin
 select * into ins from public.insumos where id=payload->>'ingredientId' for update;
 if not found then raise exception 'Insumo no encontrado.'; end if;
 perform valle_privado.mover(ins.id,-cantidad,'merma',razon);
 insert into public.mermas(id,insumo_id,cantidad,motivo,fecha,registrado_en,historico,costo)
 select identificador,ins.id,cantidad,razon,jornada,now(),false,cantidad*ins.costo_unitario from public.configuracion where id=1;
 perform valle_privado.registrar('merma',format('%s: %s %s, %s',ins.id,cantidad,ins.unidad,razon),'admin');
 return jsonb_build_object('id',identificador);
end $$;

create or replace function valle_privado.administracion() returns jsonb language sql stable set search_path='' as $$
with plan as (select valle_privado.administracion_plan() as datos)
select datos || jsonb_build_object(
  'salePrices',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'productId',producto_id,'oldPrice',anterior,
    'newPrice',nuevo,'exactCost',costo_exacto,'recommendationId',recomendacion_id,'createdAt',creado_en) order by id desc),'[]')
    from public.historial_precios_venta),
  'wastes',(select coalesce(jsonb_agg(w.item||jsonb_build_object('businessDay',m.fecha) order by w.pos),'[]')
    from jsonb_array_elements(datos->'wastes') with ordinality w(item,pos) join public.mermas m on m.id=w.item->>'id'),
  'copilotUsage',(select coalesce(jsonb_agg(to_jsonb(u) order by u."createdAt" desc),'[]')
    from (select id,creado_en as "createdAt",modelo as model,tokens_entrada as "inputTokens",
      tokens_salida as "outputTokens",costo_usd as cost,latencia_ms as "latencyMs",validacion as validation
      from public.uso_copiloto order by creado_en desc limit 100) u))
from plan
$$;
revoke all on function valle_privado.costo_al_aprobar_precio() from public,anon,authenticated,service_role;
