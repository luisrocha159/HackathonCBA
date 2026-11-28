-- Los límites restringen la edición. El valor inicial permite restaurar la demo
-- sin reemplazar la configuración del proyecto ni la contabilidad del copiloto.
create table public.supuestos (
  clave text primary key,
  valor numeric not null, valor_inicial numeric not null,
  unidad text not null, justificacion text not null,
  origen text not null check (origen in ('supuesto','paquete')),
  minimo numeric not null, maximo numeric not null,
  cambiado_en timestamptz not null default now(),
  check (valor between minimo and maximo and valor_inicial between minimo and maximo)
);
create table public.conteos (
  id bigint generated always as identity primary key,
  insumo_id text not null references public.insumos,
  fisico bigint not null check (fisico>=0), teorico bigint not null check (teorico>=0),
  diferencia bigint generated always as (fisico-teorico) stored,
  costo_unitario numeric not null check (costo_unitario>0),
  jornada date not null, creado_en timestamptz not null default now(),
  estado text not null default 'Pendiente' check (estado in ('Pendiente','Aprobada','Rechazada'))
);
create index on public.conteos(insumo_id,id desc);
create table public.historial_precios_venta (
  id bigint generated always as identity primary key,
  producto_id text not null references public.productos,
  anterior numeric not null check (anterior>0), nuevo numeric not null check (nuevo>0),
  recomendacion_id bigint unique not null references public.recomendaciones,
  creado_en timestamptz not null default now()
);
create index on public.historial_precios_venta(producto_id,id);

do $$
declare tabla text;
begin
  foreach tabla in array array['supuestos','conteos','historial_precios_venta'] loop
    execute format('alter table public.%I enable row level security',tabla);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role',tabla);
    execute format('create policy solo_mediante_funciones on public.%I for all to authenticated using (false) with check (false)',tabla);
  end loop;
end $$;

-- Copia versionada del mismo catálogo que usa el modelo sin conexión.
insert into public.supuestos(clave,valor,valor_inicial,unidad,justificacion,origen,minimo,maximo)
select key,value,value,unit,justification,origin,min,max
from jsonb_to_recordset($seed$
[
  {"key": "base.PROD-01", "value": 14, "unit": "unid/jornada", "justification": "Estimación inicial de una jornada laborable completa. El paquete contiene bloques parciales de pedidos; el dueño debe calibrarla.", "origin": "supuesto", "min": 0.1, "max": 500},
  {"key": "weight.PROD-01", "value": 2, "unit": "jornadas", "justification": "Dos jornadas equivalentes moderan la estimación inicial mientras se acumulan cierres reales.", "origin": "supuesto", "min": 0.1, "max": 60},
  {"key": "base.PROD-02", "value": 5, "unit": "unid/jornada", "justification": "Estimación inicial de una jornada laborable completa. El paquete contiene bloques parciales de pedidos; el dueño debe calibrarla.", "origin": "supuesto", "min": 0.1, "max": 500},
  {"key": "weight.PROD-02", "value": 2, "unit": "jornadas", "justification": "Dos jornadas equivalentes moderan la estimación inicial mientras se acumulan cierres reales.", "origin": "supuesto", "min": 0.1, "max": 60},
  {"key": "base.PROD-03", "value": 9, "unit": "unid/jornada", "justification": "Estimación inicial de una jornada laborable completa. El paquete contiene bloques parciales de pedidos; el dueño debe calibrarla.", "origin": "supuesto", "min": 0.1, "max": 500},
  {"key": "weight.PROD-03", "value": 2, "unit": "jornadas", "justification": "Dos jornadas equivalentes moderan la estimación inicial mientras se acumulan cierres reales.", "origin": "supuesto", "min": 0.1, "max": 60},
  {"key": "base.PROD-04", "value": 11, "unit": "unid/jornada", "justification": "Estimación inicial de una jornada laborable completa. El paquete contiene bloques parciales de pedidos; el dueño debe calibrarla.", "origin": "supuesto", "min": 0.1, "max": 500},
  {"key": "weight.PROD-04", "value": 2, "unit": "jornadas", "justification": "Dos jornadas equivalentes moderan la estimación inicial mientras se acumulan cierres reales.", "origin": "supuesto", "min": 0.1, "max": 60},
  {"key": "base.PROD-05", "value": 8, "unit": "unid/jornada", "justification": "Estimación inicial de una jornada laborable completa. El paquete contiene bloques parciales de pedidos; el dueño debe calibrarla.", "origin": "supuesto", "min": 0.1, "max": 500},
  {"key": "weight.PROD-05", "value": 2, "unit": "jornadas", "justification": "Dos jornadas equivalentes moderan la estimación inicial mientras se acumulan cierres reales.", "origin": "supuesto", "min": 0.1, "max": 60},
  {"key": "profile.0", "value": 0, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 0},
  {"key": "profile.1", "value": 0, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.2", "value": 0, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.3", "value": 0, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.4", "value": 0, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.5", "value": 0, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.6", "value": 0, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.7", "value": 0, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.8", "value": 0, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.9", "value": 0.01, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.10", "value": 0.03, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.11", "value": 0.08, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.12", "value": 0.2, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.13", "value": 0.43, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.14", "value": 0.66, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.15", "value": 0.78, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.16", "value": 0.83, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.17", "value": 0.86, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.18", "value": 0.89, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.19", "value": 0.93, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.20", "value": 0.97, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.21", "value": 0.99, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.22", "value": 1, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "profile.23", "value": 1, "unit": "fracción", "justification": "Fracción acumulada de la venta diaria a esta hora de Bolivia; la interpolación entre horas representa el ritmo del servicio.", "origin": "supuesto", "min": 1, "max": 1},
  {"key": "weekend", "value": 1.25, "unit": "factor", "justification": "Se supone mayor afluencia los sábados y domingos. El paquete no mide este efecto.", "origin": "supuesto", "min": 0.1, "max": 4},
  {"key": "life.INS-01", "value": 3, "unit": "jornadas", "justification": "Duración comercial estimada de un lote recién recibido. Revisar con el proveedor y las condiciones locales de almacenamiento.", "origin": "supuesto", "min": 1, "max": 730},
  {"key": "life.INS-02", "value": 120, "unit": "jornadas", "justification": "Duración comercial estimada de un lote recién recibido. Revisar con el proveedor y las condiciones locales de almacenamiento.", "origin": "supuesto", "min": 1, "max": 730},
  {"key": "life.INS-03", "value": 14, "unit": "jornadas", "justification": "Duración comercial estimada de un lote recién recibido. Revisar con el proveedor y las condiciones locales de almacenamiento.", "origin": "supuesto", "min": 1, "max": 730},
  {"key": "life.INS-04", "value": 21, "unit": "jornadas", "justification": "Duración comercial estimada de un lote recién recibido. Revisar con el proveedor y las condiciones locales de almacenamiento.", "origin": "supuesto", "min": 1, "max": 730},
  {"key": "life.INS-05", "value": 30, "unit": "jornadas", "justification": "Duración comercial estimada de un lote recién recibido. Revisar con el proveedor y las condiciones locales de almacenamiento.", "origin": "supuesto", "min": 1, "max": 730},
  {"key": "life.INS-06", "value": 1, "unit": "jornadas", "justification": "Duración comercial estimada de un lote recién recibido. Revisar con el proveedor y las condiciones locales de almacenamiento.", "origin": "supuesto", "min": 1, "max": 730},
  {"key": "life.INS-07", "value": 4, "unit": "jornadas", "justification": "Duración comercial estimada de un lote recién recibido. Revisar con el proveedor y las condiciones locales de almacenamiento.", "origin": "supuesto", "min": 1, "max": 730},
  {"key": "life.INS-08", "value": 15, "unit": "jornadas", "justification": "Duración comercial estimada de un lote recién recibido. Revisar con el proveedor y las condiciones locales de almacenamiento.", "origin": "supuesto", "min": 1, "max": 730},
  {"key": "life.INS-09", "value": 7, "unit": "jornadas", "justification": "Duración comercial estimada de un lote recién recibido. Revisar con el proveedor y las condiciones locales de almacenamiento.", "origin": "supuesto", "min": 1, "max": 730},
  {"key": "life.INS-10", "value": 90, "unit": "jornadas", "justification": "Duración comercial estimada de un lote recién recibido. Revisar con el proveedor y las condiciones locales de almacenamiento.", "origin": "supuesto", "min": 1, "max": 730},
  {"key": "life.INS-11", "value": 6, "unit": "jornadas", "justification": "Duración comercial estimada de un lote recién recibido. Revisar con el proveedor y las condiciones locales de almacenamiento.", "origin": "supuesto", "min": 1, "max": 730},
  {"key": "life.INS-12", "value": 90, "unit": "jornadas", "justification": "Duración comercial estimada de un lote recién recibido. Revisar con el proveedor y las condiciones locales de almacenamiento.", "origin": "supuesto", "min": 1, "max": 730},
  {"key": "life.INS-13", "value": 365, "unit": "jornadas", "justification": "Duración comercial estimada de un lote recién recibido. Revisar con el proveedor y las condiciones locales de almacenamiento.", "origin": "supuesto", "min": 1, "max": 730},
  {"key": "lead.PROV-01", "value": 1, "unit": "jornadas", "justification": "Se supone entrega al inicio de la siguiente jornada. Ajustar según el acuerdo de este proveedor.", "origin": "supuesto", "min": 1, "max": 14},
  {"key": "lead.PROV-02", "value": 1, "unit": "jornadas", "justification": "Se supone entrega al inicio de la siguiente jornada. Ajustar según el acuerdo de este proveedor.", "origin": "supuesto", "min": 1, "max": 14},
  {"key": "lead.PROV-03", "value": 1, "unit": "jornadas", "justification": "Se supone entrega al inicio de la siguiente jornada. Ajustar según el acuerdo de este proveedor.", "origin": "supuesto", "min": 1, "max": 14},
  {"key": "lead.PROV-04", "value": 1, "unit": "jornadas", "justification": "Se supone entrega al inicio de la siguiente jornada. Ajustar según el acuerdo de este proveedor.", "origin": "supuesto", "min": 1, "max": 14},
  {"key": "lead.PROV-05", "value": 1, "unit": "jornadas", "justification": "Se supone entrega al inicio de la siguiente jornada. Ajustar según el acuerdo de este proveedor.", "origin": "supuesto", "min": 1, "max": 14},
  {"key": "lead.PROV-06", "value": 1, "unit": "jornadas", "justification": "Se supone entrega al inicio de la siguiente jornada. Ajustar según el acuerdo de este proveedor.", "origin": "supuesto", "min": 1, "max": 14},
  {"key": "lead.PROV-07", "value": 1, "unit": "jornadas", "justification": "Se supone entrega al inicio de la siguiente jornada. Ajustar según el acuerdo de este proveedor.", "origin": "supuesto", "min": 1, "max": 14},
  {"key": "lead.PROV-08", "value": 1, "unit": "jornadas", "justification": "Se supone entrega al inicio de la siguiente jornada. Ajustar según el acuerdo de este proveedor.", "origin": "supuesto", "min": 1, "max": 14},
  {"key": "elasticity", "value": -1.35, "unit": "elasticidad", "justification": "Escenario de elasticidad constante de la demanda al precio; el paquete no incluye un experimento de precios.", "origin": "supuesto", "min": -8, "max": 0},
  {"key": "elasticityLow", "value": -2.4, "unit": "elasticidad", "justification": "Escenario de elasticidad constante de la demanda al precio; el paquete no incluye un experimento de precios.", "origin": "supuesto", "min": -8, "max": 0},
  {"key": "elasticityHigh", "value": -0.5, "unit": "elasticidad", "justification": "Escenario de elasticidad constante de la demanda al precio; el paquete no incluye un experimento de precios.", "origin": "supuesto", "min": -8, "max": 0},
  {"key": "maxIncrease", "value": 4, "unit": "Bs", "justification": "Tope comercial de aumento por decisión sujeto a aprobación del dueño.", "origin": "supuesto", "min": 0, "max": 30},
  {"key": "tolerance.g", "value": 50, "unit": "g", "justification": "Diferencia absoluta admisible en un conteo físico según su unidad de medición.", "origin": "supuesto", "min": 0, "max": 10000},
  {"key": "tolerance.ml", "value": 50, "unit": "ml", "justification": "Diferencia absoluta admisible en un conteo físico según su unidad de medición.", "origin": "supuesto", "min": 0, "max": 10000},
  {"key": "tolerance.unid", "value": 1, "unit": "unid", "justification": "Diferencia absoluta admisible en un conteo físico según su unidad de medición.", "origin": "supuesto", "min": 0, "max": 10000},
  {"key": "takeawayShare", "value": 0.3, "unit": "fracción", "justification": "Fracción de platos para llevar cuando aún no hay platos vendidos en jornadas cerradas.", "origin": "supuesto", "min": 0, "max": 1},
  {"key": "madMultiplier", "value": 3, "unit": "factor", "justification": "Umbral de desviaciones robustas sobre la mediana para detectar mermas atípicas.", "origin": "supuesto", "min": 1, "max": 10}
]
$seed$::jsonb) as s(key text,value numeric,unit text,justification text,origin text,min numeric,max numeric);

create or replace function valle_privado.menu(perfil text) returns jsonb language sql stable set search_path='' as $$
select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.nombre,'description',p.descripcion,
  'area',p.area,'price',p.precio,'art',p.arte) ||
  case when perfil='admin' then jsonb_build_object('exactCost',c.actual,'exactBaseCost',c.base,
    'originalPrice',b.precio,'cost',round(c.actual,2),'baseCost',round(c.base,2),'margin',100*(1-c.actual/p.precio),
    'baseMargin',100*(1-c.base/b.precio),'marginDelta',round(100*(c.base/b.precio-c.actual/p.precio),1),
    'unitsSold',coalesce(v.cantidad,0),'recipe',c.receta) else '{}'::jsonb end order by p.id),'[]')
from public.productos p join valle_privado.costos c on c.producto_id=p.id
cross join lateral (select coalesce((select h.anterior from public.historial_precios_venta h
  where h.producto_id=p.id order by h.id limit 1),p.precio) precio) b
left join lateral (select sum(l.cantidad) cantidad from public.lineas_pedido l join public.pedidos o on o.id=l.pedido_id
  where l.producto_id=p.id and not o.historico and o.estado<>'Cancelado'
    and o.jornada=(select jornada from public.configuracion where id=1)) v on true
$$;

alter function valle_privado.administracion() rename to administracion_operativa;
create function valle_privado.administracion() returns jsonb language sql stable set search_path='' as $$
select valle_privado.administracion_operativa() || jsonb_build_object(
  'assumptions',(select jsonb_agg(jsonb_build_object('key',clave,'value',valor,'unit',unidad,
    'justification',justificacion,'origin',origen,'min',minimo,'max',maximo,'changedAt',cambiado_en) order by clave) from public.supuestos),
  -- Cada cierre avanza un día, aun si no hubo ventas. La muestra histórica inicia el 27.
  'closedDays',(select coalesce(jsonb_agg(date '2026-11-27'+n order by n),'[]') from
    generate_series(0,(select jornada-date '2026-11-27'-1 from public.configuracion where id=1)) n),
  'counts',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'ingredientId',insumo_id,'physical',fisico,
    'theoretical',teorico,'difference',diferencia,'unitCost',costo_unitario,'businessDay',jornada,'status',estado,
    'createdAt',creado_en) order by id desc),'[]') from public.conteos),
  'salePrices',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'productId',producto_id,'oldPrice',anterior,
    'newPrice',nuevo,'recommendationId',recomendacion_id,'createdAt',creado_en) order by id desc),'[]') from public.historial_precios_venta)
)
$$;

create function valle_privado.comprobar_version(valor jsonb) returns void language plpgsql set search_path='' as $$
begin
  if valor is distinct from (select to_jsonb(version) from public.sincronizacion where id=1) then
    raise exception 'Propuesta desactualizada. Actualiza el estado y vuelve a calcular.';
  end if;
end $$;

create function valle_privado.editar_supuesto(payload jsonb) returns jsonb language plpgsql set search_path='' as $$
declare anterior public.supuestos; nuevo numeric; hora integer;
begin
  perform valle_privado.comprobar_version(payload->'version');
  select * into anterior from public.supuestos where clave=payload->>'key' for update;
  if not found or jsonb_typeof(payload->'value') is distinct from 'number' then raise exception 'Supuesto inválido.'; end if;
  nuevo:=(payload->>'value')::numeric;
  if nuevo not between anterior.minimo and anterior.maximo or
    ((anterior.clave like 'lead.%' or anterior.clave like 'life.%' or anterior.clave='maxIncrease') and nuevo<>trunc(nuevo))
    then raise exception 'Valor fuera del rango del supuesto.'; end if;
  if anterior.clave like 'profile.%' then
    hora:=split_part(anterior.clave,'.',2)::int;
    if exists(select from public.supuestos where (clave='profile.'||(hora-1) and valor>nuevo)
      or (clave='profile.'||(hora+1) and valor<nuevo)) then raise exception 'El perfil horario debe ser acumulativo.'; end if;
  end if;
  update public.supuestos set valor=nuevo,cambiado_en=now() where clave=anterior.clave;
  if (select valor from public.supuestos where clave='elasticity') not between
     (select valor from public.supuestos where clave='elasticityLow') and (select valor from public.supuestos where clave='elasticityHigh')
    then raise exception 'La elasticidad debe estar dentro de su rango.'; end if;
  perform valle_privado.registrar('supuesto',format('%s: %s → %s %s',anterior.clave,anterior.valor,nuevo,anterior.unidad),'admin');
  return jsonb_build_object('key',anterior.clave,'value',nuevo);
end $$;

create function valle_privado.registrar_conteo(payload jsonb) returns jsonb language plpgsql set search_path='' as $$
declare ins public.insumos; numero bigint; fisico numeric;
begin
  perform valle_privado.comprobar_version(payload->'version');
  if jsonb_typeof(payload->'physical') is distinct from 'number' then raise exception 'Conteo físico inválido.'; end if;
  fisico:=(payload->>'physical')::numeric;
  if fisico<>trunc(fisico) or fisico not between 0 and 10000000 then raise exception 'Conteo físico inválido.'; end if;
  select * into strict ins from public.insumos where id=payload->>'ingredientId' for update;
  insert into public.conteos(insumo_id,fisico,teorico,costo_unitario,jornada)
    select ins.id,fisico,ins.stock,ins.costo_unitario,jornada from public.configuracion where id=1 returning id into numero;
  perform valle_privado.registrar('conteo',format('%s: físico %s, teórico %s %s',ins.id,fisico,ins.stock,ins.unidad),'admin');
  return jsonb_build_object('id',numero);
end $$;

alter function valle_privado.guardar_propuesta(jsonb) rename to guardar_compra;
alter function valle_privado.revisar(jsonb) rename to revisar_compra;

create function valle_privado.guardar_propuesta(datos jsonb) returns jsonb language plpgsql set search_path='' as $$
declare tipo text:=coalesce(datos->>'type','compras'); numero bigint; dia date; precio_actual numeric; nuevo numeric;
  conteo public.conteos; respuesta jsonb; vigente bigint;
begin
  perform valle_privado.comprobar_version(datos->'version');
  select version into vigente from public.sincronizacion where id=1;
  select jornada into dia from public.configuracion where id=1;
  if tipo='compras' then
    if (datos->>'businessDay')::date is distinct from dia or datos->'snapshot' is distinct from
       (select jsonb_agg(jsonb_build_array(id,stock,costo_unitario) order by id) from public.insumos)
       or datos->'purchaseSnapshot' is distinct from
       (select coalesce(jsonb_agg(id order by id desc),'[]') from public.compras where estado='Pendiente')
       then raise exception 'Propuesta desactualizada. Recalcula la compra.'; end if;
    return valle_privado.guardar_compra(datos);
  elsif tipo='precios' then
    select precio into precio_actual from public.productos where id=datos->>'productId';
    if not found or jsonb_typeof(datos->'newPrice') is distinct from 'number' then raise exception 'Escenario de precio inválido.'; end if;
    nuevo:=(datos->>'newPrice')::numeric;
    if nuevo-precio_actual<>trunc(nuevo-precio_actual) or nuevo-precio_actual not between 0 and
       (select valor from public.supuestos where clave='maxIncrease') then raise exception 'Incremento de precio inválido.'; end if;
    datos:=datos||jsonb_build_object('oldPrice',precio_actual);
  elsif tipo='anomalías' then
    if (datos ? 'countId') = (datos ? 'wasteId') then raise exception 'Selecciona un conteo o una merma.'; end if;
    if datos ? 'countId' then
      select * into conteo from public.conteos where id=valle_privado.entero(datos->'countId',2147483647);
      if not found or conteo.estado<>'Pendiente' or conteo.jornada<>dia or
        conteo.teorico<>(select stock from public.insumos where id=conteo.insumo_id)
        or exists(select from public.conteos where insumo_id=conteo.insumo_id and id>conteo.id)
        then raise exception 'Conteo desactualizado o ya revisado.'; end if;
    elsif not exists(select from public.mermas where id=datos->>'wasteId' and not historico and fecha=dia)
      then raise exception 'Merma no encontrada en esta jornada.'; end if;
  elsif tipo<>'demanda' then raise exception 'Tipo de recomendación inválido.';
  end if;
  insert into public.recomendaciones(tipo,datos,estado,jornada) values(tipo,datos,'Pendiente',dia) returning id into numero;
  perform valle_privado.registrar('recomendación',format('%s %s guardada para revisión.',tipo,numero),'IA local');
  return jsonb_build_object('id',numero);
end $$;

create function valle_privado.decidir(payload jsonb,aprobar_precio boolean) returns jsonb language plpgsql set search_path='' as $$
declare r public.recomendaciones; decision text:=case when aprobar_precio then 'Aprobada' else payload->>'decision' end;
  razon text:=valle_privado.motivo(payload->'reason'); conteo public.conteos; precio_nuevo numeric;
begin
  if decision is null or decision not in ('Aprobada','Rechazada') then raise exception 'Decisión inválida.'; end if;
  select * into strict r from public.recomendaciones where id=valle_privado.entero(payload->'id',2147483647) for update;
  if r.estado<>'Pendiente' then raise exception 'Recomendación ya revisada.'; end if;
  if aprobar_precio and r.tipo<>'precios' or not aprobar_precio and r.tipo='precios' and decision='Aprobada'
    then raise exception 'Para aprobar un precio usa la acción de precio de venta.'; end if;
  if decision='Aprobada' then
    -- Guardar la propuesta es la única mutación permitida antes de aprobarla.
    perform valle_privado.comprobar_version(to_jsonb((r.datos->>'version')::bigint+1));
  end if;
  if r.tipo='compras' then return valle_privado.revisar_compra(payload); end if;
  if r.tipo='precios' and decision='Aprobada' then
    precio_nuevo:=(r.datos->>'newPrice')::numeric;
    if precio_nuevo<>(r.datos->>'oldPrice')::numeric then
      insert into public.historial_precios_venta(producto_id,anterior,nuevo,recomendacion_id)
      values(r.datos->>'productId',(r.datos->>'oldPrice')::numeric,precio_nuevo,r.id);
      update public.productos set precio=precio_nuevo where id=r.datos->>'productId';
    end if;
  elsif r.tipo='anomalías' and r.datos ? 'countId' then
    select * into strict conteo from public.conteos where id=(r.datos->>'countId')::bigint for update;
    if decision='Aprobada' then
      if conteo.estado<>'Pendiente' then raise exception 'Conteo ya revisado.'; end if;
      if conteo.diferencia<>0 then
        perform valle_privado.mover(conteo.insumo_id,conteo.diferencia,'ajuste',format('Conteo %s / propuesta %s: %s',conteo.id,r.id,razon));
      end if;
    end if;
    update public.conteos set estado=decision where id=conteo.id and estado='Pendiente';
  end if;
  update public.recomendaciones set estado=decision,motivo_revision=razon where id=r.id;
  perform valle_privado.registrar('revisión IA',format('%s %s: %s. %s',r.tipo,r.id,decision,razon),'admin');
  return jsonb_build_object('id',r.id);
end $$;

create function valle_privado.revisar(payload jsonb) returns jsonb language sql set search_path='' as
$$ select valle_privado.decidir(payload,false) $$;

alter function valle_privado.restaurar(jsonb) rename to restaurar_operacion;
create function valle_privado.restaurar(payload jsonb) returns void language plpgsql set search_path='' as $$
begin
  if payload->>'confirm' is distinct from 'RESTAURAR' then raise exception 'Confirmación requerida: RESTAURAR.'; end if;
  delete from public.historial_precios_venta where id is not null;
  delete from public.conteos where id is not null;
  update public.supuestos set valor=valor_inicial,cambiado_en=now() where valor<>valor_inicial;
  perform valle_privado.restaurar_operacion(payload);
end $$;

-- Mismo bloqueo que las transacciones de caja y compras.
create function valle_privado.operar_plan(accion text,payload jsonb) returns jsonb language plpgsql security definer
set search_path='' set timezone='America/La_Paz' as $$
declare respuesta jsonb;
begin
  if valle_privado.rol_actual()<>'admin' then raise exception 'Permiso denegado.' using errcode='42501'; end if;
  perform id from public.sincronizacion where id=1 for update;
  case accion
    when 'editar_supuesto' then respuesta:=valle_privado.editar_supuesto(payload);
    when 'registrar_conteo' then respuesta:=valle_privado.registrar_conteo(payload);
    when 'cambiar_precio_venta' then respuesta:=valle_privado.decidir(payload,true);
    else raise exception 'Acción desconocida.';
  end case;
  update public.sincronizacion set version=version+1 where id=1;
  return respuesta;
end $$;

do $$
declare nombre text;
begin
 foreach nombre in array array['editar_supuesto','registrar_conteo','cambiar_precio_venta'] loop
   execute format('create function public.%I(payload jsonb) returns jsonb language sql security invoker set search_path='''' as %L',
     nombre,format('select valle_privado.operar_plan(%L,payload)',nombre));
   execute format('revoke all on function public.%I(jsonb) from public,anon,authenticated,service_role',nombre);
   execute format('grant execute on function public.%I(jsonb) to authenticated',nombre);
 end loop;
end $$;
revoke all on function valle_privado.administracion(),valle_privado.comprobar_version(jsonb),
  valle_privado.editar_supuesto(jsonb),valle_privado.registrar_conteo(jsonb),valle_privado.guardar_propuesta(jsonb),
  valle_privado.decidir(jsonb,boolean),valle_privado.revisar(jsonb),valle_privado.restaurar(jsonb),
  valle_privado.operar_plan(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function valle_privado.operar_plan(text,jsonb) to authenticated;
