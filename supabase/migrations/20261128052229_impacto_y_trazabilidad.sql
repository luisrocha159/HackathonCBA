-- Las mediciones del piloto son observaciones de caja distintas de los supuestos.
alter table public.configuracion
  add column piloto_segundos numeric check (piloto_segundos between 1 and 3600),
  add column piloto_medido_en timestamptz,
  add check ((piloto_segundos is null) = (piloto_medido_en is null));

alter table public.uso_copiloto add column intentos jsonb
  not null default '[]'::jsonb check (jsonb_typeof(intentos)='array');

update public.supuestos set valor=2, valor_inicial=2, cambiado_en=now(),
  justificacion='subidas graduales para no afectar la fidelidad de los clientes; editable por el dueño' where clave='maxIncrease';

insert into public.supuestos (clave,valor,valor_inicial,unidad,justificacion,origen,minimo,maximo) values
  ('operatingDaysPerMonth', 24, 24, 'jornadas/mes', 'Mes de referencia con seis jornadas semanales durante cuatro semanas. El dueño debe contrastarlo con su calendario.', 'supuesto', 1, 31),
  ('inventoryEventsPerMonth', 2, 2, 'casos/mes', 'Frecuencia hipotética de diferencias similares al conteo mostrado. Ajustar con el registro de conteos del local.', 'supuesto', 0, 100),
  ('orderTimeTargetSeconds', 60, 60, 's/pedido', 'Hipótesis de duración desde que caja comienza a registrar el pedido hasta que recibe confirmación. Validar con una persona en el puesto.', 'supuesto', 1, 3600),
  ('queriesPerDay', 5, 5, 'consultas/día/local', 'Hipótesis inicial para presupuestar el uso del copiloto por local. Ajustar con el registro de uso.', 'supuesto', 0, 100);


create function valle_privado.tiempo_pedido(payload jsonb) returns jsonb language plpgsql
security definer set search_path='' as $$
declare valor numeric; instante timestamptz;
begin
  if valle_privado.rol_actual() is distinct from 'admin' then
    raise exception 'Permiso denegado.' using errcode='42501';
  end if;
  perform id from public.sincronizacion where id=1 for update;
  if jsonb_typeof(payload->'seconds') is distinct from 'number' then
    raise exception 'Tiempo de pedido inválido.';
  end if;
  valor:=(payload->>'seconds')::numeric;
  if valor not between 1 and 3600 then raise exception 'Tiempo de pedido inválido.'; end if;
  update public.configuracion set piloto_segundos=valor, piloto_medido_en=clock_timestamp()
    where id=1 returning piloto_medido_en into instante;
  perform valle_privado.registrar('medición de pedido',format('%s s/pedido',valor),'admin');
  update public.sincronizacion set version=version+1 where id=1;
  return jsonb_build_object('seconds',valor,'recordedAt',instante);
end $$;
create function public.registrar_tiempo_pedido(payload jsonb) returns jsonb language sql security invoker
set search_path='' as $$ select valle_privado.tiempo_pedido(payload) $$;
revoke all on function public.registrar_tiempo_pedido(jsonb),valle_privado.tiempo_pedido(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.registrar_tiempo_pedido(jsonb),valle_privado.tiempo_pedido(jsonb) to authenticated;

create or replace function valle_privado.finalizar_consulta(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare numero uuid:=(payload->>'id')::uuid;
begin
  update public.uso_copiloto set intentos=coalesce(payload->'attempts','[]'::jsonb),modelo=payload->>'model',tokens_entrada=(payload->>'inputTokens')::integer,
    tokens_salida=(payload->>'outputTokens')::integer,costo_usd=(payload->>'cost')::numeric,
    latencia_ms=(payload->>'latencyMs')::integer,validacion=payload->>'validation',finalizado_en=clock_timestamp()
    where id=numero and finalizado_en is null;
  if not found then raise exception 'Consulta inexistente o ya registrada.'; end if;
  return jsonb_build_object('id',numero);
end $$;
create or replace function valle_privado.administracion() returns jsonb language sql stable set search_path='' as $$
with plan as (select valle_privado.administracion_plan() as datos)
select datos || jsonb_build_object(
  'orderTimePilot',(select jsonb_build_object('seconds',piloto_segundos,'recordedAt',piloto_medido_en)
    from public.configuracion where id=1 and piloto_segundos is not null),
  'salePrices',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'productId',producto_id,'oldPrice',anterior,
    'newPrice',nuevo,'exactCost',costo_exacto,'recommendationId',recomendacion_id,'createdAt',creado_en) order by id desc),'[]')
    from public.historial_precios_venta),
  'wastes',(select coalesce(jsonb_agg(w.item||jsonb_build_object('businessDay',m.fecha) order by w.pos),'[]')
    from jsonb_array_elements(datos->'wastes') with ordinality w(item,pos) join public.mermas m on m.id=w.item->>'id'),
  'copilotUsage',(select coalesce(jsonb_agg(to_jsonb(u) order by u."createdAt" desc),'[]')
    from (select id,creado_en as "createdAt",modelo as model,tokens_entrada as "inputTokens",
      tokens_salida as "outputTokens",costo_usd as cost,latencia_ms as "latencyMs",validacion as validation,intentos as attempts
      from public.uso_copiloto order by creado_en desc limit 100) u))
from plan
$$;

update public.sincronizacion set version=version+1 where id=1;
