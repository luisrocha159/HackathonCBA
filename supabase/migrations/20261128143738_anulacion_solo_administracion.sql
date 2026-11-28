-- Solo Administración puede anular pedidos confirmados.
create or replace function valle_privado.operar(accion text,payload jsonb) returns jsonb language plpgsql security definer
set search_path='' set timezone='America/La_Paz' as $$
declare perfil text:=valle_privado.rol_actual(); respuesta jsonb; ultima_bitacora bigint;
begin
 if jsonb_typeof(payload) is distinct from 'object' then raise exception 'Solicitud inválida.'; end if;
 if perfil<>'admin' and not (perfil='caja' and accion in ('crear_pedido','cobrar','entregar')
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
