# Requisitos y trazabilidad del caso

El reglamento exige código y commits accesibles al jurado, instrucciones de instalación y demo, fuentes de datos, configuración y prompts cuando correspondan, presentación de hasta cinco diapositivas y declaración de IA. El pitch dispone de tres minutos. [Reglamento](sources/reglamento.txt) · [Formulario de entregables de la organización](https://forms.gle/GjMaAEzV8rZK4E7r9)

## Datos de la organización

El paquete reúne siete conjuntos lógicos y combina proveedores e inventario en una tabla maestra. Se conserva el documento original en texto y la aplicación lo presenta en **Demo del jurado → Consultar paquete oficial**. [Paquete de referencia](sources/datos-oficiales.txt)

| Conjunto | Cantidad cotejada | Uso comprobado |
| --- | ---: | --- |
| 01 Menú | 5 productos | Caja usa el área y precio publicados. Los costos base y márgenes calculados coinciden con los cinco valores oficiales al redondeo indicado. |
| 02 Recetas | 30 relaciones | Se comprobó cada combinación producto–insumo, cantidad, unidad, costo unitario y subtotal. Los envases se aplican según modalidad. |
| 03 Proveedores | 8 proveedores, 13 asignaciones | Se cotejaron nombre, identificador, insumo y precio inicial. Un cambio de precio valida la relación con el proveedor. |
| 04 Precios históricos | 10 registros, PH-01 a PH-10 | Costos muestra insumo, proveedor, fecha, unidad, precio y observación. La demo aplica el alza identificada en PH-04. |
| 05 Inventario | 13 insumos | Se cotejaron todos los saldos iniciales, mínimos y unidades. Se recalcularon por separado los 13 saldos posteriores a los pedidos. |
| 06 Pedidos y ventas | 6 pedidos, 12 líneas | Se verificaron fecha, hora, modalidad, productos, cantidades, precios, subtotales y estados. Los tres pedidos previos suman 212 Bs y los tres del escenario suman 504 Bs. |
| 07 Mermas | 6 registros, MER-01 a MER-06 | Inventario conserva fecha, insumo, cantidad, unidad y motivo. Los registros previos permanecen como historial. Las mermas ingresadas durante el servicio sí descuentan stock. |

## Cotejo del escenario de hora pico

En la jornada del 28/11/2026, la carne pasa de Bs 48 a Bs 56 por kg. Los pedidos 101, 102 y 103 suman Bs 208, Bs 216 y Bs 80, respectivamente. Los tres pedidos previos del 27/11 y las mermas del historial ya están reflejados en los saldos iniciales.

| Insumo | Inicio | Consumo del lote | Saldo |
| --- | ---: | ---: | ---: |
| Carne de res | 2.500 g | 2.060 g | 440 g |
| Arroz | 5.000 g | 1.560 g | 3.440 g |
| Papa | 6.000 g | 2.280 g | 3.720 g |
| Huevos | 60 unid | 16 unid | 44 unid |
| Pan molido | 2.000 g | 450 g | 1.550 g |
| Pan marraqueta | 30 unid | 6 unid | 24 unid |
| Tomate | 2.500 g | 680 g | 1.820 g |
| Cebolla | 2.000 g | 420 g | 1.580 g |
| Locoto | 600 g | 130 g | 470 g |
| Aceite | 4.000 ml | 500 ml | 3.500 ml |
| Naranja | 3.500 g | 3.000 g | 500 g |
| Soda | 48 unid | 4 unid | 44 unid |
| Envase | 100 unid | 8 unid | 92 unid |

La introducción del paquete menciona doce insumos y su tabla enumera trece, incluidos los envases. El Valle conserva las trece filas. En el #102 descuenta un envase por cada plato para llevar. Los cálculos usan costos exactos. Para el trancapecho, Bs 9,545 de costo base más 110 g × Bs 0,008/g de alza dan Bs 10,425, que se muestran como Bs 10,43. [Arquitectura y tabla de márgenes](ARQUITECTURA.md)

## Correspondencia con la rúbrica

| Criterio | Qué puede comprobar el jurado |
| --- | --- |
| Prototipo funcional e ingeniería · 25 puntos | Probar pedido, stock y transición por estación. Comprobar concurrencia e idempotencia en las pruebas. [Guion](DEMO.md) · [Integración](../scripts/test-db.mjs) |
| IA pertinente y evidencia · 25 puntos | Repetir cuatro comparaciones locales con el mismo corte. Leer resultados sintéticos separados del caso oficial, incluida la pérdida en precios y los rechazos del copiloto. [Evaluación](evidence/evaluacion-ia.json) · [Copiloto](evidence/copiloto-modelos.json) |
| Problema, impacto y validación · 20 puntos | Rastrear costos oficiales, proyecciones, supuestos editables, sensibilidad y mediciones humanas pendientes. [Impacto](IMPACTO.md) |
| Demo y defensa técnica · 10 puntos | Seguir los tres minutos y repetir el escenario, o abrir el video y el PDF. [Demo](DEMO.md) |
| Uso responsable · 10 puntos | Ver supervisión humana, trazabilidad de referencias, datos sintéticos identificados y mitigaciones. [Declaración](DECLARACION_IA.md) |
| Viabilidad · 10 puntos | Revisar costos de un local, proyección para cinco y condiciones del piloto comercial. [Viabilidad](VIABILIDAD.md) |
| Bono opcional · hasta 5 puntos | Recargar la PWA sincronizada sin conexión, encolar una venta y comprobar el reenvío. Cambiar el idioma ES/EN. [Comprobaciones](ARQUITECTURA.md#verificación-y-operación) |

## Entrega del equipo

Los enlaces a la aplicación de producción, video, presentación y declaración están al inicio del [README](../README.md). El equipo completa nombres, contribuciones reales, nombre del equipo, cantidad de integrantes y datos de contacto del representante. Le corresponde verificar que el jurado pueda acceder a la revisión final del repositorio, aceptar el reglamento y enviar el formulario oficial.
