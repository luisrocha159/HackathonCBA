-- La entrega y el cobro se registran de forma independiente.

begin;

create or replace function valle_privado.accion_pedido(accion text,payload jsonb,perfil text) returns jsonb language plpgsql set search_path='' as $$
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

create or replace function valle_privado.estado() returns jsonb language plpgsql stable security definer
set search_path='' set timezone='America/La_Paz' as $$
declare perfil text:=valle_privado.rol_actual(); jornada_actual date; resumen jsonb; resultado jsonb;
begin
 select jornada into jornada_actual from public.configuracion where id=1;
 select jsonb_build_object('active',count(*) filter(where estado<>'Entregado' or not cobrado),
   'sales',case when perfil in('admin','caja') then coalesce(sum(total),0) else 0 end,
   'collected',case when perfil in('admin','caja') then coalesce(sum(total) filter(where cobrado),0) else 0 end)
   || case when perfil='admin' then jsonb_build_object('orders',count(*),'cost',round(coalesce(sum(costo),0),2),
   'profit',round(coalesce(sum(total-costo),0),2),'margin',coalesce(100*sum(total-costo)/nullif(sum(total),0),0))
   else '{}'::jsonb end into resumen from public.pedidos p
 where not historico and jornada=jornada_actual and estado<>'Cancelado' and
 (perfil in ('admin','caja') or exists(select from public.comandas c where c.pedido_id=p.id and lower(c.area)=perfil));
 select jsonb_build_object('role',perfil,'version',(select version from public.sincronizacion where id=1),
   'businessDay',jornada_actual,'summary',resumen,'products',valle_privado.menu(perfil),
   'orders',coalesce((select jsonb_agg(o.obj order by id desc) from
     (select id,valle_privado.pedido_json(id,perfil) obj from public.pedidos)o where obj is not null),'[]'),
   'tickets',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'orderId',o.id,'shiftNumber',o.numero_jornada,'area',c.area,
     'status',c.estado,'updatedAt',c.updated_at,'receivedAt',c.received_at,'createdAt',o.creado_en,
     'mode',o.modalidad,'table',o.mesa,'items',(select jsonb_agg(i order by i->>'productId')
       from jsonb_array_elements(valle_privado.pedido_json(o.id,perfil)->'items') i where i->>'area'=c.area))
     order by o.id,c.id) from public.comandas c join public.pedidos o on o.id=c.pedido_id
     where perfil in ('admin','caja') or lower(c.area)=perfil),'[]')) into resultado;
 if perfil='admin' then return resultado || valle_privado.administracion(); end if;
 return resultado || '{"ingredients":[],"alerts":[],"suppliers":[],"prices":[],"wastes":[],"movements":[],"purchases":[],"recommendations":[],"audit":[]}'::jsonb;
end $$;

create or replace function valle_privado.cierre() returns jsonb language plpgsql set search_path='' as $$
declare dia date;
begin
 if exists(select from public.pedidos where not historico and estado<>'Cancelado' and (estado<>'Entregado' or not cobrado)) then
   raise exception 'Existen pedidos activos. Cobra y entrega o cancela antes de cerrar la jornada.';
 end if;
 update public.configuracion set jornada=jornada+1 where id=1 returning jornada into dia;
 perform valle_privado.registrar('cierre de jornada',format('%s cerrada. Nueva jornada %s.',dia-1,dia),'admin');
 return jsonb_build_object('businessDay',dia);
end $$;

update public.sincronizacion set version=version+1 where id=1;

commit;
