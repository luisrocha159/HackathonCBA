create function valle_privado.demostracion(estados boolean, solo_primeros_dos boolean) returns jsonb language plpgsql set search_path='' as $$
declare dia date; ejemplo record; comanda record; respuesta jsonb:='[]'; numero integer;
begin
 if exists(select from public.pedidos where not historico) then
   raise exception 'El escenario ya fue ejecutado o existen pedidos nuevos. Restaura la demo antes de repetir.';
 end if;
 select jornada into dia from public.configuracion where id=1;
 for ejemplo in select * from (values
   (101,'12:15', '{"mode":"mesa","table":3,"items":[{"productId":"PROD-01","quantity":6},{"productId":"PROD-04","quantity":4}]}'::jsonb),
   (102,'12:20', '{"mode":"llevar","items":[{"productId":"PROD-01","quantity":4},{"productId":"PROD-03","quantity":4},{"productId":"PROD-05","quantity":2}]}'::jsonb),
   (103,'12:25', '{"mode":"mesa","table":1,"items":[{"productId":"PROD-03","quantity":2},{"productId":"PROD-04","quantity":2},{"productId":"PROD-05","quantity":2}]}'::jsonb)
 ) as paquete(id,hora,pedido) where not solo_primeros_dos or id <= 102 order by id loop
   numero:=(valle_privado.nuevo_pedido(ejemplo.pedido||jsonb_build_object('key','demo-'||ejemplo.id),'admin',
     case when dia=date '2026-11-28' then (dia+ejemplo.hora::time) at time zone 'America/La_Paz' end)->>'id')::integer;
   if estados and ejemplo.id>101 then
     for comanda in select id from public.comandas where pedido_id=numero order by id loop
       perform valle_privado.avanzar(jsonb_build_object('id',comanda.id,'status','En preparación'),'admin');
       if ejemplo.id=103 then perform valle_privado.avanzar(jsonb_build_object('id',comanda.id,'status','Listo'),'admin'); end if;
     end loop;
   end if;
   respuesta:=respuesta||valle_privado.pedido_json(numero,'admin');
 end loop;
 return respuesta;
end $$;

revoke all on function valle_privado.demostracion(boolean,boolean) from public,anon,authenticated;

create or replace function valle_privado.operar(accion text,payload jsonb) returns jsonb language plpgsql security definer
set search_path='' set timezone='America/La_Paz' as $$
declare perfil text:=valle_privado.rol_actual(); respuesta jsonb; ultima_bitacora bigint;
begin
 if jsonb_typeof(payload) is distinct from 'object' then raise exception 'Solicitud inválida.'; end if;
 if perfil<>'admin' and not (perfil='caja' and accion in ('crear_pedido','cobrar','entregar','cancelar')
    or perfil in ('cocina','barra') and accion='avanzar_comanda') then
   raise exception 'Tu perfil no tiene permiso para esta acción.' using errcode='42501';
 end if;
 perform id from public.sincronizacion where id=1 for update;
 select coalesce(max(id),0) into ultima_bitacora from public.auditoria;
 case accion
 when 'crear_pedido' then respuesta:=valle_privado.nuevo_pedido(payload,perfil);
 when 'avanzar_comanda' then respuesta:=valle_privado.avanzar(payload,perfil);
 when 'cobrar','entregar','cancelar' then respuesta:=valle_privado.accion_pedido(accion,payload,perfil);
 when 'cambiar_precio' then respuesta:=valle_privado.precio(payload);
 when 'registrar_merma' then respuesta:=valle_privado.merma(payload);
 when 'crear_compra' then respuesta:=valle_privado.compra(payload->'items',valle_privado.motivo(payload->'reason'));
 when 'recibir_compra' then respuesta:=valle_privado.recibir(payload);
 when 'guardar_recomendacion' then respuesta:=valle_privado.guardar_propuesta(payload);
 when 'revisar_recomendacion' then respuesta:=valle_privado.revisar(payload);
 when 'cerrar_jornada' then respuesta:=valle_privado.cierre();
 when 'aplicar_alza_demo' then respuesta:=valle_privado.precio('{"ingredientId":"INS-01","supplierId":"PROV-01","unitCost":0.056}');
 when 'cargar_pedidos_demo' then respuesta:=valle_privado.demostracion(payload @> '{"referenceStates":true}', payload @> '{"firstTwoOnly":true}');
 when 'restaurar_escenario' then perform valle_privado.restaurar(payload);
 else raise exception 'Operación desconocida.';
 end case;
 -- Una sola notificación por transacción confirmada. Los reintentos idempotentes
 -- y los precios sin cambios no insertan nada en la bitácora.
 if accion='restaurar_escenario' or exists(select from public.auditoria where id>ultima_bitacora) then
   update public.sincronizacion set version=version+1 where id=1;
 end if;
 if accion='restaurar_escenario' then return valle_privado.estado(); end if;
 return respuesta;
end $$;
create or replace function valle_privado.demostracion(estados boolean) returns jsonb language sql set search_path='' as $$
 select valle_privado.demostracion(estados, false)
$$;
