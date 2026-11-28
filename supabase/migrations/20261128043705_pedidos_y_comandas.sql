create function valle_privado.entero(valor jsonb,maximo bigint default 10000000) returns bigint
language plpgsql immutable set search_path='' as $$
declare n numeric;
begin
 if jsonb_typeof(valor) is distinct from 'number' then raise exception 'Cantidad inválida: ingresa un entero positivo.'; end if;
 n:=(valor#>>'{}')::numeric;
 if n<>trunc(n) or n not between 1 and maximo then raise exception 'Cantidad inválida: ingresa un entero positivo.'; end if;
 return n::bigint;
end $$;

create function valle_privado.motivo(valor jsonb) returns text language plpgsql immutable set search_path='' as $$
begin
 if jsonb_typeof(valor) is distinct from 'string' or length(trim(valor#>>'{}'))<3 or length(valor#>>'{}')>500 then
   raise exception 'Indica un motivo de 3 a 500 caracteres.';
 end if;
 return trim(valor#>>'{}');
end $$;

create function valle_privado.registrar(accion text,detalle text,actor text) returns void
language sql set search_path='' as $$
 insert into public.auditoria(accion,detalle,actor) values($1,$2,$3)
$$;

create function valle_privado.cotizacion(items jsonb) returns jsonb language plpgsql stable set search_path='' as $$
declare agrupados jsonb; detalle jsonb; n integer;
begin
 if jsonb_typeof(items) is distinct from 'array' then raise exception 'Lista de productos inválida.'; end if;
 if jsonb_array_length(items)>50 then raise exception 'Demasiadas líneas de pedido.'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('productId',id,'quantity',valle_privado.entero(to_jsonb(cantidad))) order by id),'[]')
 into agrupados from (select l->>'productId' id,sum(valle_privado.entero(l->'quantity')) cantidad
   from jsonb_array_elements(items) l group by l->>'productId') agrupacion;
 select count(*),jsonb_build_object('total',coalesce(sum(p.precio*a.quantity),0),'quantity',coalesce(sum(a.quantity),0),
   'lines',coalesce(jsonb_agg(jsonb_build_object('productId',p.id,'quantity',a.quantity,'subtotal',p.precio*a.quantity)
     order by p.id),'[]')) into n,detalle
 from jsonb_to_recordset(agrupados) as a("productId" text,quantity bigint) join public.productos p on p.id=a."productId";
 if n<>jsonb_array_length(agrupados) then raise exception 'Producto no encontrado.'; end if;
 return detalle;
end $$;

create function valle_privado.cotizar_puesto(payload jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if valle_privado.rol_actual() not in ('admin','caja') then raise exception 'Permiso denegado.' using errcode='42501'; end if;
 return valle_privado.cotizacion(payload->'items');
end $$;
create function public.cotizar_pedido(payload jsonb) returns jsonb language sql stable security invoker set search_path='' as
$$ select valle_privado.cotizar_puesto(payload) $$;
revoke all on function public.cotizar_pedido(jsonb) from public,anon,authenticated;
grant execute on function valle_privado.cotizar_puesto(jsonb),public.cotizar_pedido(jsonb) to authenticated;

create function valle_privado.mover(insumo text,delta bigint,clase text,referencia text) returns void
language plpgsql set search_path='' as $$
declare disponible bigint; nombre_insumo text; unidad_insumo text;
begin
 select stock,nombre,unidad into strict disponible,nombre_insumo,unidad_insumo from public.insumos where id=insumo for update;
 if disponible+delta<0 then
   raise exception 'Stock insuficiente de %: disponible % %, requerido %.',nombre_insumo,disponible,unidad_insumo,-delta;
 end if;
 update public.insumos set stock=stock+delta where id=insumo;
 insert into public.movimientos(insumo_id,cantidad,tipo,referencia) values(insumo,delta,clase,referencia);
end $$;

-- La configuración bloqueada por el despachador evita carreras con la restauración
-- y asigna números de pedido sin huecos cuando la transacción fracasa.
create function valle_privado.nuevo_pedido(payload jsonb,perfil text,hora_paquete timestamptz default null) returns jsonb
language plpgsql set search_path='' as $$
declare
 clave_nueva text:=payload->>'key'; modo text:=payload->>'mode'; numero_mesa integer;
 cotizacion jsonb; huella_nueva jsonb; anterior public.pedidos; numero integer; dia date;
 consumos jsonb; renglon record; embalaje numeric; costo_total numeric; recibido timestamptz:=clock_timestamp();
begin
 if jsonb_typeof(payload->'key') is distinct from 'string' or length(clave_nueva) not between 3 and 160 then
   raise exception 'Clave de operación inválida.';
 end if;
 if modo is null or modo not in ('mesa','llevar') then raise exception 'Selecciona mesa o para llevar.'; end if;
 if modo='mesa' then numero_mesa:=valle_privado.entero(payload->'table',50); end if;
 cotizacion:=valle_privado.cotizacion(payload->'items');
 if (cotizacion->>'quantity')::bigint=0 then raise exception 'Añade al menos un producto.'; end if;
 select jsonb_build_object('mode',modo,'table',numero_mesa,'items',jsonb_agg(x-'subtotal' order by x->>'productId'))
 into huella_nueva from jsonb_array_elements(cotizacion->'lines') x;
 select * into anterior from public.pedidos where clave=clave_nueva;
 if found then
   if anterior.huella<>huella_nueva then raise exception 'Clave de operación reutilizada con otro pedido.'; end if;
   return valle_privado.pedido_json(anterior.id,perfil);
 end if;
 select siguiente_pedido,jornada into numero,dia from public.configuracion where id=1;
 with lineas as (select * from jsonb_to_recordset(huella_nueva->'items') a("productId" text,quantity bigint)),
 requeridos as (
   select r.insumo_id,l.quantity*r.cantidad cantidad from lineas l join public.recetas r on r.producto_id=l."productId"
   union all select 'INS-13',l.quantity from lineas l join public.productos p on p.id=l."productId"
     where modo='llevar' and p.area='Cocina'
 ) select jsonb_object_agg(insumo_id,total) into consumos from (
   select insumo_id,sum(cantidad) total from requeridos group by insumo_id) por_insumo;
 -- Todas las filas se adquieren por clave ascendente antes de leer los costos.
 perform i.id from public.insumos i where consumos ? i.id order by i.id for update;
 for renglon in select key,value from jsonb_each_text(consumos) order by key loop
   perform valle_privado.mover(renglon.key,-renglon.value::bigint,'venta','PED-'||numero);
 end loop;
 select sum(i.costo_unitario*e.value::numeric) into costo_total from jsonb_each_text(consumos) e join public.insumos i on i.id=e.key;
 select costo_unitario into embalaje from public.insumos where id='INS-13';
 insert into public.pedidos(id,clave,huella,modalidad,mesa,estado,creado_en,jornada,total,costo,consumo)
 values(numero,clave_nueva,huella_nueva,modo,numero_mesa,'Pendiente',coalesce(hora_paquete,recibido),dia,
   (cotizacion->>'total')::numeric,costo_total,consumos);
 insert into public.lineas_pedido(pedido_id,producto_id,cantidad,precio,costo)
 select numero,p.id,l.quantity,p.precio,c.actual+case when modo='llevar' and p.area='Cocina' then embalaje else 0 end
 from jsonb_to_recordset(huella_nueva->'items') l("productId" text,quantity integer)
 join public.productos p on p.id=l."productId" join valle_privado.costos c on c.producto_id=p.id;
 insert into public.comandas(pedido_id,area,estado,received_at,updated_at)
 select distinct numero,p.area,'Pendiente',recibido,recibido from public.lineas_pedido l join public.productos p on p.id=l.producto_id
 where l.pedido_id=numero order by p.area;
 update public.configuracion set siguiente_pedido=numero+1 where id=1;
 perform valle_privado.registrar('pedido',format('PED-%s: %s Bs, %s',numero,cotizacion->>'total',modo),'caja');
 return valle_privado.pedido_json(numero,perfil);
end $$;

create function valle_privado.avanzar(payload jsonb,perfil text) returns jsonb language plpgsql set search_path='' as $$
declare t public.comandas; proximo text:=payload->>'status';
begin
 select * into t from public.comandas where id=valle_privado.entero(payload->'id',2147483647) for update;
 if perfil<>'admin' and perfil is distinct from lower(t.area) then raise exception 'Permiso denegado.' using errcode='42501'; end if;
 if t.id is null then raise exception 'Comanda no encontrada.'; end if;
 if proximo is null or not ((t.estado='Pendiente' and proximo='En preparación') or (t.estado='En preparación' and proximo='Listo')) then
   raise exception 'Transición de estado no permitida.';
 end if;
 update public.comandas set estado=proximo,updated_at=clock_timestamp() where id=t.id;
 update public.pedidos set estado=case when exists(select from public.comandas where pedido_id=t.pedido_id and estado<>'Listo')
   then 'En preparación' else 'Listo' end where id=t.pedido_id;
 perform valle_privado.registrar('comanda',format('PED-%s / %s: %s',t.pedido_id,t.area,proximo),t.area);
 return valle_privado.pedido_json(t.pedido_id,perfil);
end $$;

create function valle_privado.accion_pedido(accion text,payload jsonb,perfil text) returns jsonb language plpgsql set search_path='' as $$
declare o public.pedidos; razon text; metodo_pago text:=payload->>'method'; ins record;
begin
 select * into o from public.pedidos where id=valle_privado.entero(payload->'id',2147483647) for update;
 if not found then raise exception 'Pedido no encontrado.'; end if;
 case accion
 when 'cobrar' then
   if o.cobrado then raise exception 'El pedido ya fue cobrado.'; end if;
   if o.estado='Cancelado' then raise exception 'Pedido cancelado.'; end if;
   if metodo_pago is null or metodo_pago not in ('efectivo','qr','tarjeta') then raise exception 'Método de pago inválido.'; end if;
   update public.pedidos set cobrado=true,metodo=metodo_pago where id=o.id;
   perform valle_privado.registrar('cobro',format('PED-%s: %s Bs (%s)',o.id,o.total,metodo_pago),'caja');
 when 'entregar' then
   if o.estado<>'Listo' then raise exception 'Todas las áreas deben estar listas.'; end if;
   if not o.cobrado then raise exception 'Cobra el pedido antes de entregarlo.'; end if;
   update public.pedidos set estado='Entregado' where id=o.id;
   perform valle_privado.registrar('entrega','PED-'||o.id,'caja');
 when 'cancelar' then
   razon:=valle_privado.motivo(payload->'reason');
   if o.estado='Cancelado' then raise exception 'El pedido ya está cancelado.'; end if;
   if o.historico or o.cobrado or o.estado<>'Pendiente' then raise exception 'No se puede cancelar un pedido cobrado o en preparación.'; end if;
   for ins in select key,value from jsonb_each_text(o.consumo) order by key loop
     perform valle_privado.mover(ins.key,ins.value::bigint,'cancelación','PED-'||o.id);
   end loop;
   update public.pedidos set estado='Cancelado',motivo_cancelacion=razon where id=o.id;
   update public.comandas set estado='Cancelado' where pedido_id=o.id;
   perform valle_privado.registrar('cancelación',format('PED-%s: %s',o.id,razon),'caja');
 end case;
 return valle_privado.pedido_json(o.id,perfil);
end $$;

revoke all on function valle_privado.entero(jsonb,bigint),valle_privado.motivo(jsonb),valle_privado.registrar(text,text,text),
 valle_privado.cotizacion(jsonb),valle_privado.mover(text,bigint,text,text),valle_privado.nuevo_pedido(jsonb,text,timestamptz),
 valle_privado.avanzar(jsonb,text),valle_privado.accion_pedido(text,jsonb,text) from public, anon, authenticated;
revoke all on function valle_privado.cotizar_puesto(jsonb) from public, anon;
