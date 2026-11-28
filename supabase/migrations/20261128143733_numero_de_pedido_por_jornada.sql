-- El ID global conserva las referencias. El número visible se asigna por jornada.
begin;

alter table public.pedidos add column numero_jornada integer;

with numerados as (
  select id, row_number() over (partition by jornada order by id)::integer as numero
  from public.pedidos
)
update public.pedidos p
set numero_jornada = n.numero
from numerados n
where p.id = n.id;

alter table public.pedidos
  alter column numero_jornada set not null,
  add constraint pedidos_numero_jornada_positivo check (numero_jornada > 0),
  add constraint pedidos_jornada_numero_unico unique (jornada, numero_jornada);

create function valle_privado.asignar_numero_jornada() returns trigger
language plpgsql set search_path='' as $$
begin
  -- Es la misma fila que bloquea la API antes de modificar el estado.
  perform id from public.sincronizacion where id=1 for update;
  select coalesce(max(p.numero_jornada), 0) + 1 into new.numero_jornada
  from public.pedidos p where p.jornada = new.jornada;
  return new;
end $$;
revoke all on function valle_privado.asignar_numero_jornada() from public, anon, authenticated;

create trigger pedidos_asignar_numero_jornada
before insert on public.pedidos
for each row execute function valle_privado.asignar_numero_jornada();

create or replace function valle_privado.pedido_json(numero integer, perfil text) returns jsonb language sql stable set search_path='' as $$
select jsonb_build_object('id',o.id,'shiftNumber',o.numero_jornada,'mode',o.modalidad,'table',o.mesa,'status',o.estado,'paid',o.cobrado,
 'paymentMethod',o.metodo,'createdAt',o.creado_en,'businessDay',o.jornada,'historical',o.historico,
 'officialDemo',o.clave='demo-'||o.id,'total',o.total,'cancelReason',o.motivo_cancelacion,
 'items',(select jsonb_agg(jsonb_build_object('productId',p.id,'area',p.area,'name',p.nombre,
    'quantity',l.cantidad,'price',l.precio) || case when perfil='admin'
    then jsonb_build_object('cost',round(l.costo,2)) else '{}'::jsonb end order by p.id)
  from public.lineas_pedido l join public.productos p on p.id=l.producto_id where l.pedido_id=o.id
    and (perfil in ('admin','caja') or lower(p.area)=perfil)))
 || case when perfil='admin' then jsonb_build_object('cost',round(o.costo,2),'consumption',o.consumo) else '{}'::jsonb end
from public.pedidos o where o.id=numero and (perfil in ('admin','caja') or exists(
 select from public.comandas c where c.pedido_id=o.id and lower(c.area)=perfil))
$$;

create or replace function valle_privado.estado() returns jsonb language plpgsql stable security definer
set search_path='' set timezone='America/La_Paz' as $$
declare perfil text:=valle_privado.rol_actual(); jornada_actual date; resumen jsonb; resultado jsonb;
begin
 select jornada into jornada_actual from public.configuracion where id=1;
 select jsonb_build_object('active',count(*) filter(where estado<>'Entregado'),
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

update public.sincronizacion set version=version+1 where id=1;

commit;
