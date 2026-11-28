# Registro de verificación

Se ejecutaron pruebas sobre la implementación en esta carpeta. Fecha de trabajo: 27 de noviembre de 2026 en America/La_Paz (los registros UTC del navegador ya corresponden al 28).

## Automatizadas

`npm test` ejecutó **32 pruebas con 32 aprobadas**. Incluye:

- Escenario oficial, unidades, costos y alertas.
- Rollback por stock insuficiente y concurrencia por HTTP.
- Claves idempotentes, incluyendo persistencia entre reinicios.
- Validación de cantidades, proveedor y estado.
- Estados por área, pago, entrega y cancelación con devolución de consumo.
- Merma, compras pendientes y recepción única.
- Cierre de jornada e historial preservado.
- Sesión y autorización, costos privados en lecturas y mutaciones.
- Recursos estáticos, origen de solicitudes y fuentes privadas.
- Entrenamiento local, comparación temporal, muestra oficial escasa y propuestas desactualizadas.
- Escritura confirmada con lectura posterior fallida.
- Claves para navegador en HTTP local sin `crypto.randomUUID`.
- Cotejo de las siete tablas con la base de datos, incluidos subtotales de las 30 líneas de receta, las observaciones de precios y los motivos de merma.
- Reproducción de las horas y estados publicados, con los 13 saldos finales y las 12 líneas de venta verificadas.
- Conversión de fechas civiles en Bolivia y comprobación del pronóstico con el bloque oficial reservado.

`npm run check`: sintaxis de JavaScript y balance de llaves CSS. No es una auditoría exhaustiva ni un analizador de accesibilidad.

`npm run evaluate`: ensayo sintético reproducible de 140 predicciones. MAE modelo 1,3318798; promedio móvil 2,3826531. Resultado completo en `evaluacion-ia.json`.

## Navegador

Guion reproducible en `scripts/browser-smoke.playwright.js`, ejecutado mediante Playwright MCP. Usa cuatro sesiones independientes y restaura el escenario de la instancia demo; no forma parte de `npm test`.

Resultado observado: todos los flujos concluyeron correctamente, con estas verificaciones:

1. Subida de precio y tres pedidos: carne 440 g, naranja 500 g, envases 92, ventas 504 Bs y costos 12,52/17,00/10,43.
2. Cocina y barra reciben tres comandas cada una y avanzan únicamente su área.
3. Caja registra 504 Bs cobrados, entrega los pedidos y termina con cero activos.
4. Cierre avanza a 29/11/2026 y el modelo reconoce dos jornadas anteriores.
5. Se interrumpe el GET de actualización tras un POST de pedido confirmado. Se limpia el carrito, se renueva la clave y se logra crear un segundo pedido tras reconectar.
6. Se registra una merma, se genera una propuesta, se aprueba con motivo y se recibe la compra. El stock aumenta sólo al recibir.
7. Se restaura el estado inicial al terminar.

Se revisaron las diez pantallas de trabajo en anchos de 320, 390, 820 y 1.440 px. El documento mantuvo el ancho del dispositivo. En móvil los pedidos aparecen como tarjetas y las comandas se pueden filtrar por estado. Las tablas anchas admiten desplazamiento interno y foco de teclado.

También se ejecutó axe-core en Chromium sobre el acceso, las pantallas operativas a 390 y 1.440 px, los formularios de precios, mermas, compras y propuestas, y la consulta del paquete. La ejecución final no reportó infracciones en las reglas automáticas WCAG 2 A/AA y 2.1 AA examinadas. No hubo evaluación con lectores de pantalla o usuarios del restaurante.

## Pérdida de internet y de la red local

El guion opcional `node scripts/verify-offline.cjs` usa una base temporal. Requiere Playwright Core y su Chromium disponibles en el entorno de pruebas. La aplicación del restaurante sólo necesita Node y los archivos del proyecto.

El navegador abrió caja con los destinos externos bloqueados, filtró el menú con “clasico” y mantuvo la selección. Al detener el servidor apareció el aviso de desconexión. La recarga mostró la página de recuperación local y el borrador de una unidad. Tras reconectar se registró exactamente un pedido de 28 Bs. También se probaron el menú móvil con teclado, el filtro de historial, los filtros de inventario y comandas y la unidad de medida en el formulario de mermas. Las operaciones que afectan la base requieren que el servidor local esté disponible.

## Material de presentación

HTML con cinco secciones y PDF exportado con cinco páginas. Se renderizaron y revisaron visualmente las cinco páginas: no se observaron textos cortados ni desbordamientos. No se verificó en PowerPoint; el entregable es HTML/PDF.

## Revisión de código

Revisión independiente en modo lectura encontró dos P2: datos privados en respuestas de mutación y éxito de pedido condicionado a una lectura posterior. Ambos fueron corregidos con pruebas de regresión y comprobación de navegador. No quedaron hallazgos bloqueantes de esa revisión.

## Límites de la evidencia

En la segunda revisión se volvió a ejecutar el recorrido en navegador con cuatro perfiles y una base temporal. También se abrieron las siete tablas desde administración y se reprodujo la opción de estados oficiales. El navegador del administrador tuvo bloqueados los destinos ajenos al servidor local. El [video de respaldo](El-Valle-demo.webm) registra la aplicación en ejecución con datos de demostración. Se decodificaron sus 1.211 cuadros a 25 fps, 1.440 × 900, y se inspeccionaron imágenes de seis momentos de la grabación.

No se realizó piloto con clientes reales, prueba prolongada de carga, auditoría de producción ni validación estadística con semanas reales de ventas. El bono offline se refiere a ausencia de internet manteniendo encendido el servidor local; otros equipos requieren red local hasta el anfitrión. El repositorio está publicado en GitHub. El envío del formulario queda a cargo del equipo.
