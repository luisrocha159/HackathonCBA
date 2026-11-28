# Análisis y trazabilidad del desafío

## Fuentes y objetivo

Se revisaron las tres páginas de `Desafio Hackathon Cbba.pdf` aportado por el usuario y los dos documentos enlazados: paquete de referencia y reglamento. El objetivo es un **MVP funcional completo**, no un ERP. La fuente exige al menos una tarea de IA conectada al negocio; no exige construir un chat ni usar un proveedor comercial.

Los enlaces de envío y las reglas de participación del documento describen el concurso. No constituyen instrucciones para enviar formularios, publicar datos o realizar acciones externas en nombre del usuario.

## Resultado de la revisión del 27 de noviembre de 2026

Se reabrieron las tres páginas del desafío, las dos fuentes de Google Docs y el formulario de entregables. El texto de las copias en `docs/sources/` coincidió con ambas fuentes al normalizar los saltos de línea y omitir la cabecera local de atribución. El formulario contiene los campos de inscripción de la entrega. El paquete concentra siete conjuntos lógicos en un solo documento y combina los datos de proveedor e inventario en una tabla maestra. [Paquete de referencia](https://docs.google.com/document/d/101Ppich2-ihLZGy35lj7LO6UvwGwXWLHfP6CC2SGboU/edit) · [Reglamento](https://docs.google.com/document/d/1bSqyQmUu3POTQRNZLrNkJIHCr6jijMFFxgH5A6tNgjU/edit) · [Formulario de entregables](https://forms.gle/GjMaAEzV8rZK4E7r9)

| Conjunto | Cantidad cotejada | Uso comprobado |
| --- | ---: | --- |
| 01 Menú | 5 productos | Caja usa el área y precio publicados. Los costos base y márgenes calculados coinciden con los cinco valores oficiales al redondeo indicado. |
| 02 Recetas | 30 relaciones | Se comprobó cada combinación producto–insumo, cantidad, unidad, costo unitario y subtotal. Los envases se aplican según modalidad. |
| 03 Proveedores | 8 proveedores, 13 asignaciones | Se cotejaron nombre, identificador, insumo y precio inicial. Un cambio de precio valida la relación con el proveedor. |
| 04 Precios históricos | 10 registros, PH-01 a PH-10 | Costos muestra insumo, proveedor, fecha, unidad, precio y observación. La demo aplica el alza identificada en PH-04. |
| 05 Inventario | 13 insumos | Se cotejaron todos los saldos iniciales, mínimos y unidades. Se recalcularon por separado los 13 saldos posteriores a los pedidos. |
| 06 Pedidos y ventas | 6 pedidos, 12 líneas | Se verificaron fecha, hora, modalidad, productos, cantidades, precios, subtotales y estados. Los tres pedidos previos suman 212 Bs y los tres del escenario suman 504 Bs. |
| 07 Mermas | 6 registros, MER-01 a MER-06 | Inventario conserva fecha, insumo, cantidad, unidad y motivo. Los registros previos permanecen como historial. Las mermas ingresadas durante el servicio sí descuentan stock. |

**Diferencias encontradas y corregidas.** La versión anterior ya incorporaba los siete conjuntos en los cálculos o el historial. Abreviaba descripciones, ocultaba los motivos de las mermas oficiales y omitía observaciones de precios en pantalla. La demo además usaba la hora de ejecución y abría todas las comandas pendientes. Ahora el administrador puede consultar el texto completo de cada fila en **Demo del jurado → Consultar paquete oficial**, incluso sin internet. Las pantallas operativas conservan nombres cortos de productos e insumos. Se corrigió también la visualización de fechas de calendario que en Bolivia podía mostrar el día anterior.

| Pedido del caso | Hora de Bolivia | Modalidad | Total | Estado en la muestra |
| --- | --- | --- | ---: | --- |
| PED-101 | 12:15 | Mesa 3 | 208 Bs | Pendiente |
| PED-102 | 12:20 | Para llevar | 216 Bs | En preparación |
| PED-103 | 12:25 | Mesa 1 | 80 Bs | Listo |

Ambas opciones de carga crean los tres pedidos y sus seis comandas a la hora de la muestra en la jornada oficial. **Ingresar los tres pedidos** permite hacer las transiciones manualmente. **Ingresar con los estados del paquete** reproduce el corte de la tabla usando esas mismas transiciones. El historial anterior a la jornada y los movimientos creados por el usuario se conservan.

## Matriz funcional

| Requisito | Implementación | Evidencia |
| --- | --- | --- |
| Mesero/caja: mesa o llevar, menú y total | Nuevo pedido y Pedidos y caja | Pruebas de pedidos y recorrido en navegador |
| Cinco productos oficiales | `server/seed.js`, precios 28/35/22/10/8 Bs | Prueba de escenario y menú visible |
| Trece insumos normalizados | g, ml, unid. con stock inicial y mínimo | Inventario y prueba de escenario |
| Recetas con gramajes exactos | Tabla `recipes`, consumo consolidado | Costos, receta desplegable y pruebas |
| Proveedores e historial de precios | Tablas `suppliers`, `prices`; actualización por proveedor | Costos y márgenes; validación de proveedor |
| Pedidos simultáneos | Transacción atómica por pedido y lote de demo; stock protegido | Prueba HTTP con dos solicitudes concurrentes |
| Cocina y barra separadas | Comandas por área, con permisos de servidor | Prueba de cocina contra comando de barra |
| Estados pendiente/preparando/listo | Secuencia validada por ticket | Prueba de transición y entrega |
| Descuento automático e idempotencia | Consumos guardados y clave única de operación | Pruebas de reintentos y rechazo atómico |
| Envases en llevar | Un envase por plato, no por bebida | Demo descuenta 8 y deja 92 |
| Alertas mínimas | Comparación del stock tras movimientos | Carne 440 y naranja 500, ambas en alerta |
| Costos y márgenes al cambiar precios | Costo exacto por receta, cálculo dinámico | Prueba de costos 12,52 / 17,00 / 10,43 |
| Historial de ventas y merma | Datos oficiales de referencia sin reaplicar al stock | Etiquetas y pruebas de stock inicial |
| Mermas operativas | Registro con motivo, cantidad y costo; descuento único | Inventario, bitácora y pruebas |
| IA aplicada | Demanda aprendida con Gamma-Poisson y compras por receta | Sugerencias de compra y pruebas del modelo |
| Comparación sin IA | Regla de reposición al mínimo con la misma existencia | Tabla comparativa por insumo |
| Evidencia de IA | Advertencia de muestra escasa y laboratorio ridge separado | 140 casos sintéticos, MAE y coeficientes exportables |
| Supervisión humana | Aprobar/rechazar con motivo; compra y recepción separadas | Pruebas de aprobación, repetición y vigencia |
| Persistencia | SQLite WAL local | Reinicio conserva pedidos y movimientos |
| Cobro/entrega y cancelación | Acciones validando estados y pagos | Pruebas de ciclo y devolución de consumos |
| Aprendizaje posterior | Cierre de jornada y uso de ventas pasadas entregadas | Prueba de cierre; cambio de fecha operativa |
| Offline / baja conectividad | Recursos, servidor, base y modelos en el equipo local | Ningún recurso de ejecución depende de internet |

## Demostración numérica

Se confirma el lote sin modificar recetas ni cantidades para obtener el resultado esperado:

- Carne: `2.500 − (10 × 140 + 6 × 110) = 440 g`.
- Naranja: `3.500 − (6 × 500) = 500 g`.
- Envases: `100 − (4 + 4) = 92 unid.`.
- Soda: `48 − 4 = 44 unid.`.
- Ventas: `208 + 216 + 80 = 504 Bs`.
- Nueva carne: `56 Bs/kg = 0,0560 Bs/g`.
- Costo clásico: `11,40 + 140 × 0,008 = 12,52 Bs`.
- Costo especial: `15,40 + 200 × 0,008 = 17,00 Bs`.
- Costo trancapecho: `9,545 + 110 × 0,008 = 10,425`, mostrado como `10,43 Bs`.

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

## Qué demuestra la IA con los datos oficiales

Para una jornada de cobertura tras los tres pedidos, la regla tradicional propone comprar **1.060 g de carne y 1.500 g de naranja** para volver a los mínimos. El modelo de demanda combinado con las recetas y la reserva propone **2.970 g y 3.500 g**, respectivamente, con urgencia «Hoy». El alza de la carne aparece en la explicación y en el costo estimado. La cantidad depende del pronóstico, del saldo, del mínimo y de las compras en camino. El administrador puede aprobar o rechazar antes de crear una compra.

Como comprobación adicional se entrenó el pronóstico operativo con los pedidos del 27 y se compararon sus cinco estimaciones con las cantidades del bloque de hora pico del 28. El error absoluto medio fue **4,4 unidades por producto** frente a **4,2** al repetir las cantidades del día anterior. Este bloque contiene sólo tres pedidos y no representa una jornada completa. El modelo tuvo mayor error en esta muestra. El ensayo ridge de 140 casos del laboratorio es sintético y corresponde a otro modelo. La utilidad comercial y el ahorro requieren medición en el restaurante.

## Ambigüedades resueltas

1. El paquete menciona 12 insumos en su introducción pero enumera 13. Se conservan los 13 registros, incluyendo envases.
2. Una frase sobre envases es ambigua. El detalle de ventas y el caso oficial exigen ocho para ocho platos para llevar; las bebidas embotelladas no consumen envase adicional.
3. Los costos presentados están redondeados. Internamente prevalece la suma exacta de gramajes y precios. Los porcentajes de margen se calculan antes del redondeo de presentación.
4. Los registros #98–100 y las seis mermas previas son referencias anteriores al escenario inicial. Reaplicarlos reduciría indebidamente el stock y rompería la prueba del jurado.
5. PH-04, la carne a 56 Bs/kg, está en la fuente histórica, pero es el evento que debe ejecutarse durante la demo. Se conserva como referencia, mientras el estado inicial mantiene 48 Bs/kg.
6. La fecha operativa inicial es 28/11/2026. Los pedidos manuales guardan la hora real de creación. La carga del caso usa los horarios publicados para esa jornada. La interfaz indica la jornada operativa y permite avanzar tras cerrar.
7. El reglamento permite IA de asistencia para desarrollar. La declaración identifica generación asistida y no atribuye partes al equipo sin confirmación.

## Cobertura de la rúbrica

| Categoría | Material preparado | Alcance real |
| --- | --- | --- |
| Prototipo e ingeniería, 25 pts | Aplicación, pruebas, transacciones y commits | Se demuestra con ejecución local |
| IA y comparación, 25 pts | Modelo aprendido, regla tradicional, supervisión y evaluación | Validación real insuficiente; ensayo sintético identificado |
| Problema e impacto, 20 pts | Flujo de silpanchería y supuestos de ahorro explícitos | Falta piloto real, sin inventar impacto |
| Demo y defensa, 10 pts | Escenario, guion y respuestas técnicas | Requiere ensayo del equipo |
| Uso responsable, 10 pts | Declaración, fuentes, límites y aprobación humana | Completar identidad y contribuciones reales |
| Viabilidad, 10 pts | Operación local, costos y plan de mantenimiento | Estimaciones y condiciones documentadas |
| Bono, hasta 5 pts | Operación sin internet en servidor local | Requiere equipo anfitrión y red local entre puestos |

## Entregables

Código y repositorio local, README, declaración, guion, presentación de cinco diapositivas, capturas de respaldo y evaluación reproducible. Publicar el repositorio, compartir acceso con el jurado y enviar el formulario son pasos externos pendientes del propietario. No se fabrican enlaces ni historial anterior al trabajo realizado.

### Comprobación del formulario y del reglamento

| Campo obligatorio del formulario | Estado comprobado |
| --- | --- |
| Nombre del equipo, cantidad y nombres completos de integrantes | Pendientes de los participantes. El reglamento admite de una a tres personas. |
| WhatsApp del representante y correo | Pendientes del representante. |
| Enlace al repositorio público o accesible | Hay historial local de avances. Falta una URL con acceso para el jurado. |
| Enlace a aplicación desplegada, demo en línea o video de respaldo | Hay aplicación y [video local de respaldo de 48 segundos](evidence/El-Valle-demo.webm). Falta compartir una de las tres alternativas mediante una URL accesible. |
| Enlace a la presentación de hasta cinco diapositivas | El PDF tiene cinco páginas con contenido. Falta compartir su enlace. |
| Declaración de uso de IA | Documento local con herramientas, finalidades, límites y mitigaciones. Faltan las contribuciones reales de cada integrante. El formulario solicita texto. |
| Lectura y aceptación del reglamento | Decisión personal del representante. El formulario no se ha enviado durante esta revisión. |

La inscripción previa, pertenencia a un solo equipo, asistencia de al menos un integrante a las capacitaciones, acreditación, condiciones sobre menores cuando correspondan y defensa personal son requisitos del evento que el repositorio no acredita. El reglamento agenda el congelamiento 30 minutos antes de los pitches de las 12:30 del sábado 28, sujeto a los cambios comunicados por la organización. La demo dura hasta 3 minutos, seguida de 2 minutos de preguntas. La asignación de los 100 puntos y del bono de hasta 5 corresponde al jurado.
