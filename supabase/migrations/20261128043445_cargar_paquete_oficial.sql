-- Transcripción del paquete oficial. El histórico no genera movimientos.
create function valle_privado.sembrar() returns void language sql set search_path='' as $$
  insert into public.configuracion (id,jornada,siguiente_pedido) values
    (1, '2026-11-28', 101);

  insert into public.proveedores (id,nombre) values
    ('PROV-01', 'Frigorífico del Valle'),
    ('PROV-02', 'Abarrotes Central'),
    ('PROV-03', 'Agrícola Quillacollo'),
    ('PROV-04', 'Avícola Tunari'),
    ('PROV-05', 'Panadería La Espiga'),
    ('PROV-06', 'Frutas del Trópico'),
    ('PROV-07', 'Embotelladora Boliviana'),
    ('PROV-08', 'EcoEmpaques SRL');

  insert into public.insumos (id,nombre,unidad,proveedor_id,costo_unitario,costo_base,stock,stock_inicial,minimo) values
    ('INS-01', 'Carne de res', 'g', 'PROV-01', 0.048, 0.048, 2500, 2500, 1500),
    ('INS-02', 'Arroz blanco', 'g', 'PROV-02', 0.008, 0.008, 5000, 5000, 2000),
    ('INS-03', 'Papa blanca', 'g', 'PROV-03', 0.006, 0.006, 6000, 6000, 2500),
    ('INS-04', 'Huevo fresco de granja', 'unid', 'PROV-04', 0.9, 0.9, 60, 60, 24),
    ('INS-05', 'Pan molido', 'g', 'PROV-05', 0.014, 0.014, 2000, 2000, 800),
    ('INS-06', 'Pan marraqueta', 'unid', 'PROV-05', 1.2, 1.2, 30, 30, 12),
    ('INS-07', 'Tomate fresco', 'g', 'PROV-03', 0.008, 0.008, 2500, 2500, 1000),
    ('INS-08', 'Cebolla roja', 'g', 'PROV-03', 0.007, 0.007, 2000, 2000, 800),
    ('INS-09', 'Locoto fresco', 'g', 'PROV-03', 0.015, 0.015, 600, 600, 200),
    ('INS-10', 'Aceite vegetal', 'ml', 'PROV-02', 0.016, 0.016, 4000, 4000, 1500),
    ('INS-11', 'Naranja fresca', 'g', 'PROV-06', 0.0072, 0.0072, 3500, 3500, 2000),
    ('INS-12', 'Soda botella 500 ml', 'unid', 'PROV-07', 4.5, 4.5, 48, 48, 20),
    ('INS-13', 'Envase desechable', 'unid', 'PROV-08', 0.8, 0.8, 100, 100, 30);

  insert into public.productos (id,nombre,descripcion,area,precio,arte) values
    ('PROD-01', 'Silpancho Clásico', 'Cochabambino, con huevo y sarza', 'Cocina', 28, 'classic'),
    ('PROD-02', 'Silpancho Especial', 'Doble huevo y extra carne', 'Cocina', 35, 'special'),
    ('PROD-03', 'Trancapecho', 'El clásico silpancho en pan', 'Cocina', 22, 'tranca'),
    ('PROD-04', 'Jugo de Naranja', 'Natural, recién exprimido · 400 ml', 'Barra', 10, 'juice'),
    ('PROD-05', 'Soda Personal', 'Botella de gaseosa · 500 ml', 'Barra', 8, 'soda');

  insert into public.recetas (producto_id,insumo_id,cantidad) values
    ('PROD-01', 'INS-01', 140),
    ('PROD-01', 'INS-02', 120),
    ('PROD-01', 'INS-03', 180),
    ('PROD-01', 'INS-04', 1),
    ('PROD-01', 'INS-05', 30),
    ('PROD-01', 'INS-07', 50),
    ('PROD-01', 'INS-08', 30),
    ('PROD-01', 'INS-09', 10),
    ('PROD-01', 'INS-10', 35),
    ('PROD-02', 'INS-01', 200),
    ('PROD-02', 'INS-02', 120),
    ('PROD-02', 'INS-03', 180),
    ('PROD-02', 'INS-04', 2),
    ('PROD-02', 'INS-05', 40),
    ('PROD-02', 'INS-07', 50),
    ('PROD-02', 'INS-08', 30),
    ('PROD-02', 'INS-09', 10),
    ('PROD-02', 'INS-10', 40),
    ('PROD-03', 'INS-01', 110),
    ('PROD-03', 'INS-02', 60),
    ('PROD-03', 'INS-03', 80),
    ('PROD-03', 'INS-04', 1),
    ('PROD-03', 'INS-05', 25),
    ('PROD-03', 'INS-06', 1),
    ('PROD-03', 'INS-07', 30),
    ('PROD-03', 'INS-08', 20),
    ('PROD-03', 'INS-09', 5),
    ('PROD-03', 'INS-10', 25),
    ('PROD-04', 'INS-11', 500),
    ('PROD-05', 'INS-12', 1);

  insert into public.historial_precios (id,insumo_id,proveedor_id,fecha,costo_unitario,origen,nota) values
    ('PH-01', 'INS-01', 'PROV-01', '2026-11-06', 0.046, 'paquete', '46.00 Bs/kg — Carne de res (inicio de mes)'),
    ('PH-02', 'INS-01', 'PROV-01', '2026-11-13', 0.048, 'paquete', '48.00 Bs/kg — Carne de res (ajuste quincenal)'),
    ('PH-03', 'INS-01', 'PROV-01', '2026-11-20', 0.048, 'paquete', '48.00 Bs/kg — Carne de res (estable)'),
    ('PH-04', 'INS-01', 'PROV-01', '2026-11-27', 0.056, 'paquete', '56.00 Bs/kg — Alza (+16.67%) Caso Práctico'),
    ('PH-05', 'INS-03', 'PROV-03', '2026-11-10', 0.0055, 'paquete', '5.50 Bs/kg — Papa blanca'),
    ('PH-06', 'INS-03', 'PROV-03', '2026-11-20', 0.006, 'paquete', '6.00 Bs/kg — Papa blanca'),
    ('PH-07', 'INS-04', 'PROV-04', '2026-11-12', 0.85, 'paquete', '0.85 Bs/unid — Huevo fresco de granja'),
    ('PH-08', 'INS-04', 'PROV-04', '2026-11-22', 0.9, 'paquete', '0.90 Bs/unid — Huevo fresco de granja'),
    ('PH-09', 'INS-10', 'PROV-02', '2026-11-15', 0.016, 'paquete', '16.00 Bs/L — Aceite vegetal de fritura'),
    ('PH-10', 'INS-11', 'PROV-06', '2026-11-15', 0.0072, 'paquete', '7.20 Bs/kg — Naranja fresca para jugo');

  insert into public.pedidos (id,clave,huella,modalidad,mesa,estado,cobrado,creado_en,jornada,historico,total,costo,consumo) values
    (98, 'history-98', '{"mode":"mesa","table":2,"items":[{"productId":"PROD-01","quantity":2},{"productId":"PROD-04","quantity":2}]}', 'mesa', 2, 'Entregado', true, '2026-11-27T13:10:00-04:00', '2026-11-27', true, 76, 30, '{"INS-01":280,"INS-02":240,"INS-03":360,"INS-04":2,"INS-05":60,"INS-07":100,"INS-08":60,"INS-09":20,"INS-10":70,"INS-11":1000}'),
    (99, 'history-99', '{"mode":"llevar","table":null,"items":[{"productId":"PROD-02","quantity":2}]}', 'llevar', null, 'Entregado', true, '2026-11-27T13:25:00-04:00', '2026-11-27', true, 70, 32.4, '{"INS-01":400,"INS-02":240,"INS-03":360,"INS-04":4,"INS-05":80,"INS-07":100,"INS-08":60,"INS-09":20,"INS-10":80,"INS-13":2}'),
    (100, 'history-100', '{"mode":"mesa","table":4,"items":[{"productId":"PROD-03","quantity":3}]}', 'mesa', 4, 'Entregado', true, '2026-11-27T13:40:00-04:00', '2026-11-27', true, 66, 28.635, '{"INS-01":330,"INS-02":180,"INS-03":240,"INS-04":3,"INS-05":75,"INS-06":3,"INS-07":90,"INS-08":60,"INS-09":15,"INS-10":75}');

  insert into public.lineas_pedido (pedido_id,producto_id,cantidad,precio,costo) values
    (98, 'PROD-01', 2, 28, 11.4),
    (98, 'PROD-04', 2, 10, 3.6),
    (99, 'PROD-02', 2, 35, 16.2),
    (100, 'PROD-03', 3, 22, 9.545);

  insert into public.mermas (id,insumo_id,cantidad,motivo,fecha,historico,costo) values
    ('MER-01', 'INS-07', 250, 'Tomate sobre-maduro descartado en limpieza', '2026-11-22', true, 2),
    ('MER-02', 'INS-08', 180, 'Descarte de capas externas dañadas', '2026-11-23', true, 1.26),
    ('MER-03', 'INS-10', 350, 'Recambio de aceite quemado en freidora', '2026-11-24', true, 5.6),
    ('MER-04', 'INS-04', 2, 'Huevos quebrados durante recepción', '2026-11-25', true, 1.8),
    ('MER-05', 'INS-11', 400, 'Naranjas con daño en cáscara', '2026-11-26', true, 2.88),
    ('MER-06', 'INS-01', 180, 'Recorte de nervios y grasa no aprovechable', '2026-11-27', true, 8.64);

  insert into public.auditoria (accion,detalle,actor) values
    ('inicialización', 'Paquete oficial cargado. Historial no reaplicado a existencias.', 'sistema');

$$;
revoke all on function valle_privado.sembrar() from public,anon,authenticated;
insert into public.sincronizacion(id,version) values(1,1);
select valle_privado.sembrar();
