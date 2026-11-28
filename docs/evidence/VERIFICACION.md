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

Revisión visual: escritorio de 1440 px y móvil de 390 px. En móvil, ancho del documento y cuerpo igual a 390 px; las tablas y columnas de comandas tienen desplazamiento interno. Se revisaron las capturas de cocina, tablero y móvil. Las capturas contienen datos de demostración y no clientes reales.

## Material de presentación

HTML con cinco secciones y PDF exportado con cinco páginas. Se renderizaron y revisaron visualmente las cinco páginas: no se observaron textos cortados ni desbordamientos. No se verificó en PowerPoint; el entregable es HTML/PDF.

## Revisión de código

Revisión independiente en modo lectura encontró dos P2: datos privados en respuestas de mutación y éxito de pedido condicionado a una lectura posterior. Ambos fueron corregidos con pruebas de regresión y comprobación de navegador. No quedaron hallazgos bloqueantes de esa revisión.

## Límites de la evidencia

En la segunda revisión se volvió a ejecutar el recorrido en navegador con cuatro perfiles y una base temporal. También se abrieron las siete tablas desde administración y se reprodujo la opción de estados oficiales. El navegador del administrador tuvo bloqueados los destinos ajenos al servidor local. El [video de respaldo](El-Valle-demo.webm) registra la aplicación en ejecución con datos de demostración. Se decodificaron sus 1.191 cuadros a 25 fps, 1.440 × 900, y se inspeccionaron imágenes de seis momentos de la grabación.

No se realizó piloto con clientes reales, prueba prolongada de carga, auditoría de producción ni validación estadística con semanas reales de ventas. El bono offline se refiere a ausencia de internet manteniendo encendido el servidor local; otros equipos requieren red local hasta el anfitrión. El repositorio remoto y el formulario de entrega siguen sin publicarse/enviarse.
