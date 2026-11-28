create function valle_privado.precio(payload jsonb) returns jsonb language plpgsql set search_path='' as $$
declare ins public.insumos; valor numeric;
begin
 select * into ins from public.insumos where id=payload->>'ingredientId' for update;
 if not found then raise exception 'Insumo no encontrado.'; end if;
 if ins.proveedor_id is distinct from payload->>'supplierId' then raise exception 'El proveedor no suministra este insumo.'; end if;
 if jsonb_typeof(payload->'unitCost') is distinct from 'number' then raise exception 'Precio inválido.'; end if;
 valor:=(payload->>'unitCost')::numeric;
 if valor<=0 or valor>10000 or round(valor,4)<=0 then raise exception 'Precio inválido.'; end if;
 valor:=round(valor,4);
 if valor<>ins.costo_unitario then
   update public.insumos set costo_unitario=valor where id=ins.id;
   insert into public.historial_precios(id,insumo_id,proveedor_id,fecha,registrado_en,costo_unitario,origen)
   values(gen_random_uuid()::text,ins.id,ins.proveedor_id,(now() at time zone 'America/La_Paz')::date,now(),valor,'registrado');
   perform valle_privado.registrar('precio',format('%s: %s > %s Bs/%s',ins.id,ins.costo_unitario,valor,ins.unidad),'admin');
 end if;
 return valle_privado.menu('admin');
end $$;

create function valle_privado.merma(payload jsonb) returns jsonb language plpgsql set search_path='' as $$
declare ins public.insumos; cantidad integer:=valle_privado.entero(payload->'quantity');
 razon text:=valle_privado.motivo(payload->'reason'); identificador text:=gen_random_uuid()::text;
begin
 select * into ins from public.insumos where id=payload->>'ingredientId' for update;
 if not found then raise exception 'Insumo no encontrado.'; end if;
 perform valle_privado.mover(ins.id,-cantidad,'merma',razon);
 insert into public.mermas(id,insumo_id,cantidad,motivo,fecha,registrado_en,historico,costo)
 values(identificador,ins.id,cantidad,razon,(now() at time zone 'America/La_Paz')::date,now(),false,cantidad*ins.costo_unitario);
 perform valle_privado.registrar('merma',format('%s: %s %s, %s',ins.id,cantidad,ins.unidad,razon),'admin');
 return jsonb_build_object('id',identificador);
end $$;

create function valle_privado.compra(items jsonb,razon text,origen bigint default null) returns jsonb
language plpgsql set search_path='' as $$
declare numero bigint; item jsonb; ins public.insumos; q integer; lineas jsonb:='[]';
begin
 if jsonb_typeof(items) is distinct from 'array' then raise exception 'Selecciona insumos para comprar.'; end if;
 if jsonb_array_length(items) not between 1 and 13 then raise exception 'Selecciona insumos para comprar.'; end if;
 if exists(select from jsonb_array_elements(items) l group by l->>'ingredientId' having count(*)>1) then raise exception 'Insumo duplicado.'; end if;
 insert into public.compras(motivo,estado,recomendacion_id) values(razon,'Pendiente',origen) returning id into numero;
 for item in select value from jsonb_array_elements(items) order by value->>'ingredientId' loop
   q:=valle_privado.entero(item->'quantity');
   select * into ins from public.insumos where id=item->>'ingredientId';
   if not found then raise exception 'Insumo no encontrado.'; end if;
   insert into public.lineas_compra(compra_id,insumo_id,cantidad,costo_unitario) values(numero,ins.id,q,ins.costo_unitario);
   lineas:=lineas||jsonb_build_object('ingredientId',ins.id,'name',ins.nombre,'unit',ins.unidad,'supplierId',ins.proveedor_id,
     'quantity',q,'unitCost',ins.costo_unitario,'cost',round(q*ins.costo_unitario,2));
 end loop;
 perform valle_privado.registrar('compra',format('Orden %s: %s',numero,razon),'admin');
 return jsonb_build_object('id',numero,'items',lineas);
end $$;

create function valle_privado.recibir(payload jsonb) returns jsonb language plpgsql set search_path='' as $$
declare compra public.compras; linea record;
begin
 select * into compra from public.compras where id=valle_privado.entero(payload->'id',2147483647) for update;
 if not found then raise exception 'Compra no encontrada.'; end if;
 if compra.estado<>'Pendiente' then raise exception 'Compra ya recibida.'; end if;
 for linea in select * from public.lineas_compra where compra_id=compra.id order by insumo_id loop
   perform valle_privado.mover(linea.insumo_id,linea.cantidad,'compra','OC-'||compra.id);
 end loop;
 update public.compras set estado='Recibida',recibido_en=now() where id=compra.id;
 perform valle_privado.registrar('recepción','OC-'||compra.id,'admin');
 return jsonb_build_object('id',compra.id);
end $$;

create function valle_privado.guardar_propuesta(datos jsonb) returns jsonb language plpgsql set search_path='' as $$
declare numero bigint; dia date; item jsonb; qty numeric;
begin
 if jsonb_typeof(datos->'items') is distinct from 'array' or jsonb_typeof(datos->'snapshot') is distinct from 'array'
   or jsonb_typeof(datos->'purchaseSnapshot') is distinct from 'array' or jsonb_typeof(datos->'forecast') is distinct from 'object'
   or jsonb_typeof(datos->'businessDay') is distinct from 'string' or jsonb_typeof(datos->'total') is distinct from 'number'
 then raise exception 'Propuesta de compra inválida.'; end if;
 dia:=(datos->>'businessDay')::date;
 perform valle_privado.entero(datos->'horizon',7);
 if jsonb_array_length(datos->'items')<>13 or exists(select from jsonb_array_elements(datos->'items') l
   group by l->>'id' having count(*)>1) then raise exception 'Propuesta de compra inválida.'; end if;
 for item in select value from jsonb_array_elements(datos->'items') loop
   if not exists(select from public.insumos where id=item->>'id')
     or jsonb_typeof(item->'recommended') is distinct from 'number' then raise exception 'Insumo de propuesta inválido.'; end if;
   qty:=(item->>'recommended')::numeric;
   if qty<>trunc(qty) or qty not between 0 and 10000000 then raise exception 'Cantidad recomendada inválida.'; end if;
 end loop;
 insert into public.recomendaciones(tipo,datos,estado,jornada) values('compras',datos,'Pendiente',dia) returning id into numero;
 perform valle_privado.registrar('recomendación',format('Propuesta %s generada, requiere revisión.',numero),'IA local');
 return datos||jsonb_build_object('id',numero);
end $$;

create function valle_privado.revisar(payload jsonb) returns jsonb language plpgsql set search_path='' as $$
declare r public.recomendaciones; decision text:=payload->>'decision'; razon text:=valle_privado.motivo(payload->'reason');
 existencias jsonb; pendientes jsonb; items jsonb; orden jsonb;
begin
 if decision is null or decision not in ('Rechazada','Aprobada') then raise exception 'Decisión inválida.'; end if;
 select * into r from public.recomendaciones where id=valle_privado.entero(payload->'id',2147483647) for update;
 if not found then raise exception 'Recomendación no encontrada.'; end if;
 if r.estado<>'Pendiente' then raise exception 'Recomendación ya revisada.'; end if;
 if decision='Aprobada' then
   select jsonb_agg(jsonb_build_array(id,stock,costo_unitario) order by id) into existencias from public.insumos;
   select coalesce(jsonb_agg(id order by id desc),'[]') into pendientes from public.compras where estado='Pendiente';
   if existencias is distinct from r.datos->'snapshot' or pendientes is distinct from r.datos->'purchaseSnapshot'
     or r.jornada<>(select jornada from public.configuracion where id=1) then
     raise exception 'Propuesta desactualizada: cambiaron existencias, precios, jornada o compras pendientes. Genera una nueva propuesta.';
   end if;
   select jsonb_agg(jsonb_build_object('ingredientId',i->'id','quantity',i->'recommended') order by i->>'id')
     into items from jsonb_array_elements(r.datos->'items') i where (i->>'recommended')::numeric>0;
   if items is null then raise exception 'No hay cantidades pendientes de compra.'; end if;
   orden:=valle_privado.compra(items,razon,r.id);
 end if;
 update public.recomendaciones set estado=decision,motivo_revision=razon where id=r.id;
 perform valle_privado.registrar('revisión IA',format('Propuesta %s: %s. %s',r.id,decision,razon),'admin');
 return jsonb_build_object('id',r.id,'purchase',orden);
end $$;

revoke all on function valle_privado.precio(jsonb),valle_privado.merma(jsonb),valle_privado.compra(jsonb,text,bigint),
 valle_privado.recibir(jsonb),valle_privado.guardar_propuesta(jsonb),valle_privado.revisar(jsonb) from public,anon,authenticated;
