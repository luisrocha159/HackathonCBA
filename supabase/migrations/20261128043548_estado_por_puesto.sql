create function valle_privado.rol_actual() returns text language plpgsql stable set search_path='' as $$
declare perfil text;
begin
  select rol into perfil from public.personal where user_id=auth.uid();
  if perfil is null then raise exception 'Puesto sin autorización.' using errcode='42501'; end if;
  return perfil;
end $$;

-- En estas vistas privadas los importes se mantienen exactos hasta construir el JSON.
create view valle_privado.costos with (security_invoker=true) as
select r.producto_id, sum(r.cantidad*i.costo_unitario) actual, sum(r.cantidad*i.costo_base) base,
  jsonb_agg(jsonb_build_object('ingredientId',i.id,'name',i.nombre,'unit',i.unidad,'quantity',r.cantidad,
    'unitCost',i.costo_unitario,'baseCost',i.costo_base,'subtotal',round(r.cantidad*i.costo_unitario,2))
    order by i.id) receta
from public.recetas r join public.insumos i on i.id=r.insumo_id group by r.producto_id;

create function valle_privado.menu(perfil text) returns jsonb language sql stable set search_path='' as $$
select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.nombre,'description',p.descripcion,
  'area',p.area,'price',p.precio,'art',p.arte) ||
  case when perfil='admin' then jsonb_build_object('exactCost',c.actual,'exactBaseCost',c.base,
    'cost',round(c.actual,2),'baseCost',round(c.base,2),'margin',100*(1-c.actual/p.precio),
    'baseMargin',100*(1-c.base/p.precio),'marginDelta',round(100*(c.base-c.actual)/p.precio,1),
    'unitsSold',coalesce(v.cantidad,0),'recipe',c.receta) else '{}'::jsonb end order by p.id),'[]')
from public.productos p join valle_privado.costos c on c.producto_id=p.id
left join lateral (select sum(l.cantidad) cantidad from public.lineas_pedido l join public.pedidos o on o.id=l.pedido_id
  where l.producto_id=p.id and not o.historico and o.estado<>'Cancelado'
    and o.jornada=(select jornada from public.configuracion where id=1)) v on true
$$;

create function valle_privado.pedido_json(numero integer, perfil text) returns jsonb language sql stable set search_path='' as $$
select jsonb_build_object('id',o.id,'mode',o.modalidad,'table',o.mesa,'status',o.estado,'paid',o.cobrado,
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

create view valle_privado.existencias with (security_invoker=true) as
select i.id,i.nombre as name,i.unidad as unit,i.proveedor_id as "supplierId",p.nombre as supplier,
 i.costo_unitario as "unitCost",i.costo_base as "baseUnitCost",i.stock,i.stock_inicial as "initialStock",
 i.minimo as "minStock",i.stock<i.minimo as "belowMinimum",
 i.costo_unitario*(case when i.unidad='unid' then 1 else 1000 end) as "purchaseUnitCost",
 100.0*i.stock/greatest(i.stock_inicial,i.stock,i.minimo,1) as "stockPercent",
 100.0*i.minimo/greatest(i.stock_inicial,i.stock,i.minimo,1) as "minimumPercent"
from public.insumos i join public.proveedores p on p.id=i.proveedor_id;

create function valle_privado.administracion() returns jsonb language sql stable set search_path='' as $$
select jsonb_build_object(
 'ingredients',coalesce((select jsonb_agg(to_jsonb(i) order by id) from valle_privado.existencias i),'[]'),
 'alerts',coalesce((select jsonb_agg(to_jsonb(i) order by id) from valle_privado.existencias i where "belowMinimum"),'[]'),
 'suppliers',(select jsonb_agg(jsonb_build_object('id',id,'name',nombre) order by id) from public.proveedores),
 'prices',(select jsonb_agg(jsonb_build_object('id',h.id,'ingredientId',h.insumo_id,'supplierId',h.proveedor_id,
   'date',coalesce(to_jsonb(h.registrado_en),to_jsonb(h.fecha)), 'unitCost',h.costo_unitario,
   'referenceOnly',(h.id='PH-04')::int,'origin',h.origen,'note',h.nota) order by h.fecha desc,h.registrado_en desc,h.id)
   from public.historial_precios h where h.id<>'PH-04' or not exists(select from public.historial_precios x
     where x.origen='registrado' and x.insumo_id=h.insumo_id and x.proveedor_id=h.proveedor_id and x.costo_unitario=h.costo_unitario)),
 'wastes',(select jsonb_agg(jsonb_build_object('id',m.id,'ingredientId',i.id,'name',i.nombre,'unit',i.unidad,
   'quantity',m.cantidad,'reason',m.motivo,'date',coalesce(to_jsonb(m.registrado_en),to_jsonb(m.fecha)),
   'historical',m.historico::int,'cost',m.costo) order by fecha desc,m.id) from public.mermas m join public.insumos i on i.id=m.insumo_id),
 'movements',coalesce((select jsonb_agg(to_jsonb(x) order by id desc) from (
   select m.id,i.id as "ingredientId",i.nombre as name,i.unidad as unit,m.cantidad as quantity,
   m.tipo as type,m.referencia as reference,m.creado_en as "createdAt" from public.movimientos m
   join public.insumos i on i.id=m.insumo_id order by m.id desc limit 500)x),'[]'),
 'purchases',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'reason',c.motivo,'status',c.estado,
   'createdAt',c.creado_en,'receivedAt',c.recibido_en,'sourceId',c.recomendacion_id,'total',round(li.total,2),
   'items',li.lineas) order by c.id desc) from public.compras c cross join lateral (
     select sum(l.cantidad*l.costo_unitario) total,jsonb_agg(jsonb_build_object('ingredientId',i.id,'name',i.nombre,
       'unit',i.unidad,'supplierId',i.proveedor_id,'quantity',l.cantidad,'unitCost',l.costo_unitario,
       'cost',round(l.cantidad*l.costo_unitario,2)) order by i.id) lineas
     from public.lineas_compra l join public.insumos i on i.id=l.insumo_id where l.compra_id=c.id) li),'[]'),
 'recommendations',coalesce((select jsonb_agg(jsonb_build_object('id',id,'type',tipo,'data',datos,'businessDay',jornada,
   'status',estado,'createdAt',creado_en,'reviewNote',motivo_revision) order by id desc) from public.recomendaciones),'[]'),
 'audit',coalesce((select jsonb_agg(to_jsonb(x) order by id desc) from (select id,accion as action,
   detalle as detail,actor,creado_en as created_at from public.auditoria order by id desc limit 100)x),'[]'))
$$;

create function valle_privado.estado() returns jsonb language plpgsql stable security definer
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
   'tickets',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'orderId',o.id,'area',c.area,
     'status',c.estado,'updatedAt',c.updated_at,'receivedAt',c.received_at,'createdAt',o.creado_en,
     'mode',o.modalidad,'table',o.mesa,'items',(select jsonb_agg(i order by i->>'productId')
       from jsonb_array_elements(valle_privado.pedido_json(o.id,perfil)->'items') i where i->>'area'=c.area))
     order by o.id,c.id) from public.comandas c join public.pedidos o on o.id=c.pedido_id
     where perfil in ('admin','caja') or lower(c.area)=perfil),'[]')) into resultado;
 if perfil='admin' then return resultado || valle_privado.administracion(); end if;
 return resultado || '{"ingredients":[],"alerts":[],"suppliers":[],"prices":[],"wastes":[],"movements":[],"purchases":[],"recommendations":[],"audit":[]}'::jsonb;
end $$;

create function public.obtener_estado() returns jsonb language sql stable security invoker set search_path='' as
$$ select valle_privado.estado() $$;
revoke all on all functions in schema valle_privado from public, anon, authenticated;
revoke all on function public.obtener_estado() from public, anon, authenticated;
grant execute on function valle_privado.estado(),public.obtener_estado() to authenticated;
