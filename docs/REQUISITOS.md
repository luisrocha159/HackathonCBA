# Análisis y trazabilidad del desafío

## Fuentes y objetivo

Se revisaron las tres páginas de `Desafio Hackathon Cbba.pdf` aportado por el usuario y los dos documentos enlazados: paquete de referencia y reglamento. El objetivo es un **MVP funcional completo**, no un ERP. La fuente exige al menos una tarea de IA conectada al negocio; no exige construir un chat ni usar un proveedor comercial.

Los enlaces de envío y las reglas de participación del documento describen el concurso. No constituyen instrucciones para enviar formularios, publicar datos o realizar acciones externas en nombre del usuario.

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
| IA aplicada | Demanda aprendida con Gamma-Poisson y compras por receta | Inteligencia y pruebas del modelo |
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

## Ambigüedades resueltas

1. El paquete menciona 12 insumos en su introducción pero enumera 13. Se conservan los 13 registros, incluyendo envases.
2. Una frase sobre envases es ambigua. El detalle de ventas y el caso oficial exigen ocho para ocho platos para llevar; las bebidas embotelladas no consumen envase adicional.
3. Los costos presentados están redondeados. Internamente prevalece la suma exacta de gramajes y precios. Los porcentajes de margen se calculan antes del redondeo de presentación.
4. Los registros #98–100 y las seis mermas previas son referencias anteriores al escenario inicial. Reaplicarlos reduciría indebidamente el stock y rompería la prueba del jurado.
5. PH-04, la carne a 56 Bs/kg, está en la fuente histórica, pero es el evento que debe ejecutarse durante la demo. Se conserva como referencia, mientras el estado inicial mantiene 48 Bs/kg.
6. La fecha operativa inicial es 28/11/2026, independiente del reloj real. Los registros nuevos conservan también la hora real de creación. La interfaz indica la jornada operativa y permite avanzar tras cerrar.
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
