# Cotejo del paquete oficial con la demo El Valle

Se cotejaron las siete páginas del PDF «Paquete de Datos de Referencia» con la [transcripción del repositorio](../sources/datos-oficiales.txt). Coincidieron las 76 filas de las nueve tablas del PDF. La consulta de solo lectura de la base `llajta-pass` (`mwubilvziwyuvlnpvred`) del 28/11/2026 a las 11:35:28 en Bolivia capturó la versión 1579, con la jornada del 28/11/2026, el pedido siguiente #101, cero ventas de la jornada y cero movimientos. Los tres pedidos y las seis mermas históricos estaban registrados y reflejados en los saldos de apertura.

## Catálogo y recetas al inicio

Coincidieron por identificador el área, el precio y el costo de receta de los cinco productos. El margen deriva del costo exacto. Los nombres del paquete se abrevian en la base y la interfaz. Cocina equivale a la categoría Platos y Barra a Bebidas.

| ID | Nombre oficial | Área | Precio (Bs) | Costo (Bs) | Margen |
| --- | --- | --- | ---: | ---: | ---: |
| PROD-01 | Silpancho Clásico Cochabambino | Cocina | 28,00 | 11,40 | 59,3 % |
| PROD-02 | Silpancho Especial (Doble Huevo y Extra Carne) | Cocina | 35,00 | 15,40 | 56,0 % |
| PROD-03 | Trancapecho (Silpancho en Pan) | Cocina | 22,00 | 9,55 | 56,6 % |
| PROD-04 | Jugo de Naranja Natural (400 ml) | Barra | 10,00 | 3,60 | 64,0 % |
| PROD-05 | Soda / Gaseosa Personal (500 ml) | Barra | 8,00 | 4,50 | 43,8 % |

| ID | Nombre corto en la base y Caja ES | Descripción de la base | Descripción de Caja ES | Nombre de Caja EN |
| --- | --- | --- | --- | --- |
| PROD-01 | Silpancho Clásico | Cochabambino, con huevo y sarza | Carne apanada, huevo y sarza | Classic Silpancho |
| PROD-02 | Silpancho Especial | Doble huevo y extra carne | Extra carne y doble huevo | Special Silpancho |
| PROD-03 | Trancapecho | El clásico silpancho en pan | Silpancho en pan marraqueta | Trancapecho |
| PROD-04 | Jugo de Naranja | Natural, recién exprimido · 400 ml | Natural, recién exprimido · 400 ml | Orange Juice |
| PROD-05 | Soda Personal | Botella de gaseosa · 500 ml | Gaseosa en botella · 500 ml | Bottled Soda |

Caja menciona la marraqueta en el trancapecho y el paquete describe INS-06 como marraqueta o redondo grande. Administración EN usa «Orange juice» y «Personal soda» para las bebidas del mismo catálogo. [Textos de Caja ES](../../web/src/i18n/es.ts) · [Textos de Caja EN](../../web/src/i18n/en.ts) · [Catálogo EN de Administración](../../web/src/i18n/catalog.ts).

Coincidieron las 30 líneas de receta por producto, insumo, cantidad, unidad, costo unitario y subtotal a dos decimales. Los gramajes, mililitros y unidades se interpretan con la unidad de inventario indicada en la tabla siguiente.

| Producto | Gramajes y unidades por ID de insumo |
| --- | --- |
| PROD-01 | INS-01 140, INS-02 120, INS-03 180, INS-04 1, INS-05 30, INS-07 50, INS-08 30, INS-09 10, INS-10 35 |
| PROD-02 | INS-01 200, INS-02 120, INS-03 180, INS-04 2, INS-05 40, INS-07 50, INS-08 30, INS-09 10, INS-10 40 |
| PROD-03 | INS-01 110, INS-02 60, INS-03 80, INS-04 1, INS-05 25, INS-06 1, INS-07 30, INS-08 20, INS-09 5, INS-10 25 |
| PROD-04 | INS-11 500 |
| PROD-05 | INS-12 1 |

## Inventario inicial

La introducción del PDF menciona 12 insumos. Su tabla incluye 13 con el envase desechable y la base contiene los 13. Coincidieron los ocho proveedores, los costos unitarios base y vigentes, los saldos iniciales y los mínimos. Los nombres de diez filas se abrevian.

| ID | Nombre oficial | Nombre en la demo ES | Unidad | Proveedor | Bs/unidad | Inicial | Mínimo |
| --- | --- | --- | --- | --- | ---: | ---: | ---: |
| INS-01 | Carne de res (filete para apanar) | Carne de res | g | PROV-01 Frigorífico del Valle | 0,0480 | 2.500 | 1.500 |
| INS-02 | Arroz blanco | Arroz blanco | g | PROV-02 Abarrotes Central | 0,0080 | 5.000 | 2.000 |
| INS-03 | Papa blanca | Papa blanca | g | PROV-03 Agrícola Quillacollo | 0,0060 | 6.000 | 2.500 |
| INS-04 | Huevo fresco de granja | Huevo fresco de granja | unid | PROV-04 Avícola Tunari | 0,9000 | 60 | 24 |
| INS-05 | Pan molido (para apanar) | Pan molido | g | PROV-05 Panadería La Espiga | 0,0140 | 2.000 | 800 |
| INS-06 | Pan marraqueta / redondo grande | Pan marraqueta | unid | PROV-05 Panadería La Espiga | 1,2000 | 30 | 12 |
| INS-07 | Tomate fresco (para sarza) | Tomate fresco | g | PROV-03 Agrícola Quillacollo | 0,0080 | 2.500 | 1.000 |
| INS-08 | Cebolla roja (para sarza) | Cebolla roja | g | PROV-03 Agrícola Quillacollo | 0,0070 | 2.000 | 800 |
| INS-09 | Locoto fresco (para sarza) | Locoto fresco | g | PROV-03 Agrícola Quillacollo | 0,0150 | 600 | 200 |
| INS-10 | Aceite vegetal de fritura | Aceite vegetal | ml | PROV-02 Abarrotes Central | 0,0160 | 4.000 | 1.500 |
| INS-11 | Naranja fresca para jugo | Naranja fresca | g | PROV-06 Frutas del Trópico | 0,0072 | 3.500 | 2.000 |
| INS-12 | Soda / Gaseosa botella 500 ml | Soda botella 500 ml | unid | PROV-07 Embotelladora Boliviana | 4,5000 | 48 | 20 |
| INS-13 | Envase desechable (solo para llevar) | Envase desechable | unid | PROV-08 EcoEmpaques SRL | 0,8000 | 100 | 30 |

## Registros históricos

Coincidieron los diez registros de precios por fecha, insumo, proveedor, costo, unidad y nota. PH-01–04 corresponden a INS-01 de PROV-01 y registran Bs 46,00/kg (06/11), Bs 48,00/kg (13/11), Bs 48,00/kg (20/11) y Bs 56,00/kg (27/11). La demo abre a Bs 48,00/kg para ejecutar el alza en vivo.

| Merma | Fecha de 2026 | Insumo | Pérdida | Motivo |
| --- | --- | --- | ---: | --- |
| MER-01 | 22/11 | INS-07 | 250 g | Tomate sobre-maduro descartado en limpieza |
| MER-02 | 23/11 | INS-08 | 180 g | Descarte de capas externas dañadas |
| MER-03 | 24/11 | INS-10 | 350 ml | Recambio de aceite quemado en freidora |
| MER-04 | 25/11 | INS-04 | 2 unid | Huevos quebrados durante recepción |
| MER-05 | 26/11 | INS-11 | 400 g | Naranjas con daño en cáscara |
| MER-06 | 27/11 | INS-01 | 180 g | Recorte de nervios y grasa no aprovechable |

## Pedidos y resultados del caso práctico

PED-098–100 se observaron en la base con sus cuatro líneas, fechas y horas de Bolivia, mesa o modalidad, estado, cantidades, precios unitarios y subtotales. PED-101–103 se preparan durante el ejercicio. Las horas de esas tres filas son las de referencia del PDF. La operación manual registra la hora real de entrada y de llegada a cocina o barra. [Prueba de integración del escenario](../../scripts/test-db.mjs).

| Pedido | Fecha y hora del paquete | Modalidad | Líneas (cantidad × precio unitario en Bs) | Estado del paquete | Total (Bs) |
| --- | --- | --- | --- | --- | ---: |
| PED-098 | 27/11 13:10 | Mesa 2 | PROD-01 2 × 28,00 y PROD-04 2 × 10,00 | Entregado | 76,00 |
| PED-099 | 27/11 13:25 | Para llevar | PROD-02 2 × 35,00 | Entregado | 70,00 |
| PED-100 | 27/11 13:40 | Mesa 4 | PROD-03 3 × 22,00 | Entregado | 66,00 |
| PED-101 | 28/11 12:15 | Mesa 3 | PROD-01 6 × 28,00 y PROD-04 4 × 10,00 | Pendiente | 208,00 |
| PED-102 | 28/11 12:20 | Para llevar | PROD-01 4 × 28,00, PROD-03 4 × 22,00 y PROD-05 2 × 8,00 | En preparación | 216,00 |
| PED-103 | 28/11 12:25 | Mesa 1 | PROD-03 2 × 22,00, PROD-04 2 × 10,00 y PROD-05 2 × 8,00 | Listo | 80,00 |

El recálculo independiente del caso con el corte de apertura, los pedidos del PDF y el alza a Bs 56,00/kg dio **Bs 504,00 en ventas**, 10 clásicos, 6 trancapechos, 6 jugos y 4 sodas. Quedaron **440 g de carne** y **500 g de naranja**, ambos bajo el mínimo, **44 sodas** y **92 envases**. PED-102 consume un envase por plato para llevar y suma 8. La prueba `npm run test:db` confirmó los saldos, el total, los costos, los márgenes y las seis comandas de cocina y barra tras registrar los pedidos con las RPC reales.

| Producto | Costo exacto (Bs) | Costo mostrado (Bs) | Margen | Cambio (pp) |
| --- | ---: | ---: | ---: | ---: |
| PROD-01 | 11,40 → 12,52 | 11,40 → 12,52 | 59,3 % → 55,3 % | −4,0 |
| PROD-02 | 15,40 → 17,00 | 15,40 → 17,00 | 56,0 % → 51,4 % | −4,6 |
| PROD-03 | 9,545 → 10,425 | 9,55 → 10,43 | 56,6 % → 52,6 % | −4,0 |

## Presentación en la aplicación

El historial de inventario abrevia PED-098–100 como #098–100. Las pantallas operativas presentan el ID global, por ejemplo #101, y Postgres guarda también una numeración por jornada que empieza en 1. El historial muestra fecha, modalidad, estado, cantidades, precios unitarios y total. Los registros del paquete muestran también los identificadores PH y MER. [Inventario](../../web/src/admin/Inventory.tsx) · [Numeración por jornada](../../supabase/migrations/20261128143733_numero_de_pedido_por_jornada.sql).

La vista de inventario presenta los precios de compra en Bs/kg, Bs/L o Bs/unidad. La base conserva los costos exactos por gramo, mililitro o unidad. PH-04 figura al abrir la demo como referencia del paquete. Cuando se registra el mismo precio de Bs 56,00/kg en vivo, el RPC conserva en la respuesta el registro operativo de esa alza y filtra PH-04, que sigue almacenado en Postgres. [Migración del paquete oficial](../../supabase/migrations/20261128043445_cargar_paquete_oficial.sql) · [RPC de costos y estado](../../supabase/migrations/20261128043548_estado_por_puesto.sql).

## Comprobaciones ejecutadas

`npm test` pasó las 31 pruebas. También pasaron `npm run test:db`, `npm run build`, `npm run test:ui`, `npm run test:offline` y `npm run evaluate`. La prueba de navegador comprobó los identificadores y datos del historial restaurado y el resultado del caso práctico. [Prueba de navegador](../../scripts/scenario-ui.js).
