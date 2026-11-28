create or replace function valle_privado.restaurar(payload jsonb) returns void language plpgsql set search_path='' as $$
declare tabla text; llave text; secuencia regclass;
begin
 if payload->>'confirm' is distinct from 'RESTAURAR' then raise exception 'Confirmación requerida: RESTAURAR.'; end if;
 -- Conserva personal, identidades de Auth y la versión que observan los puestos.
 -- DELETE permite que las lecturas ya en curso terminen con su instantánea anterior.
 foreach tabla in array array['auditoria','lineas_compra','compras','recomendaciones','mermas','movimientos',
   'comandas','lineas_pedido','pedidos','historial_precios','recetas','productos','insumos','proveedores','configuracion'] loop
   llave:=case tabla when 'lineas_compra' then 'compra_id' when 'lineas_pedido' then 'pedido_id'
     when 'recetas' then 'producto_id' else 'id' end;
   -- El filtro identifica todas las filas del escenario y cumple pg_safeupdate.
   execute format('delete from public.%I where %I is not null',tabla,llave);
   if tabla in ('auditoria','compras','recomendaciones','movimientos','comandas') then
     secuencia:=pg_get_serial_sequence('public.'||tabla,'id')::regclass;
     execute format('alter sequence %s restart with 1',secuencia);
   end if;
 end loop;
 perform valle_privado.sembrar();
 perform valle_privado.registrar('restauración','Restauración explícita del escenario inicial.','admin');
end $$;
