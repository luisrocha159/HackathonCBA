# Guion de demostración y defensa técnica

## Preparación

1. Ejecutar `npm test`, `npm run check` y `npm start`.
2. Abrir http://127.0.0.1:3000 e ingresar como admin/1234.
3. En Demo del jurado, restaurar escribiendo `RESTAURAR`. Hacerlo **antes** de comenzar el pitch.
4. Abrir en otra pestaña la presentación: http://127.0.0.1:3000/presentation.html. Flechas para navegar; P para imprimir. Hay exactamente cinco diapositivas.
5. Abrir cocina y barra en pestañas. Para mostrar permisos de perfiles independientes, usar ventanas privadas o navegadores separados: la cookie se comparte entre pestañas del mismo navegador.
6. Tener disponibles la presentación PDF, las capturas y el [video de respaldo de 48 segundos](evidence/El-Valle-demo.webm) por si falla la conexión o el navegador.
7. No recibir compras ni registrar mermas antes de mostrar los valores finales oficiales.

Para cotejar los datos ante el jurado, abrir **Demo del jurado → Consultar paquete oficial**. Desde una instancia inicial, **Ingresar los tres pedidos** permite preparar las seis comandas en vivo. **Ingresar con los estados del paquete** utiliza las mismas cantidades, mesas y horas, y avanza las comandas hasta el estado publicado de cada pedido. Los dos recorridos dejan las mismas ventas, costos y existencias.

## Pitch de tres minutos

| Tiempo | Acción | Mensaje |
| --- | --- | --- |
| 0:00–0:20 | Diapositiva 1 | “En una silpanchería, un alza de precios y varios pedidos a la vez pueden ocultar el margen y dejar la cocina sin insumos. El Valle conecta ese flujo.” |
| 0:20–0:35 | Diapositiva 2 | “Caja registra; cocina y barra reciben sólo lo suyo; administración ve existencias, costos y recomendaciones.” |
| 0:35–0:55 | Demo: aplicar alza y abrir Costos | “La carne pasa de 48 a 56 Bs/kg. El clásico ahora cuesta 12,52; el especial 17,00 y el trancapecho 10,43. Las ventas anteriores conservan su costo.” |
| 0:55–1:20 | Demo: ingresar los tres pedidos | “Registramos el caso oficial. Un lote atómico evita un escenario a medias. El sistema también acepta solicitudes concurrentes independientes.” |
| 1:20–1:45 | Cocina y Barra | Mostrar áreas; comenzar preparación de una comanda y marcarla lista. “Cambiar estado no descuenta insumos otra vez.” |
| 1:45–2:05 | Demo e Inventario | “Quedan 440 g de carne, 500 g de naranja y 92 envases: ocho consumidos. Ambas alertas aparecen automáticamente. Ventas por 504 Bs.” |
| 2:05–2:35 | Sugerencias de compra · Generar propuesta | “Reponer al mínimo compra según una regla. Nuestro modelo aprende demanda y muestra una propuesta explicada. Hay sólo una jornada oficial: reconocemos baja confianza.” |
| 2:35–2:50 | Mostrar comparación y laboratorio | “La evaluación separada usa datos sintéticos: MAE 1,33 contra 2,38. Esto demuestra el mecanismo, no un ahorro real. La aprobación humana crea una compra pendiente.” |
| 2:50–3:00 | Diapositiva 5 | “Todo corre localmente, sin APIs. El siguiente paso es medir cuatro semanas reales antes de confiar en el pronóstico.” |

Si el tiempo no alcanza, no recibas una compra durante el pitch: bastan la propuesta y su comparación. La recepción se puede demostrar durante preguntas. No dedicar tiempo a leer todas las diapositivas; son respaldo visual.

## Respuestas para los dos minutos de preguntas

**¿Qué parte es IA?**

Gamma-Poisson aprende parámetros de demanda a partir de ventas por producto. Se actualiza la distribución posterior y se estima demanda con incertidumbre. El laboratorio usa regresión ridge entrenada con ejemplos, con coeficientes aprendidos. Las recetas y el inventario son operaciones deterministas separadas.

**¿Por qué no un chat con un modelo grande?**

La tarea es decidir cantidades de insumos a partir de datos numéricos. Los modelos locales funcionan sin internet, son reproducibles y permiten mostrar los datos, supuestos y límites. No generan cantidades libres por texto.

**¿Cómo demostraron mejora?**

En el negocio todavía no: una jornada es insuficiente. El laboratorio compara ambos métodos sobre los mismos 140 casos sintéticos y usa sólo datos anteriores en cada predicción. Es una prueba técnica, no validación comercial. El piloto real medirá MAE y consecuencias operativas.

**¿Qué pasa si llegan dos pedidos a la vez?**

El servidor ejecuta una transacción SQLite por pedido; stock y registros se confirman juntos. Si falta un insumo, se revierte todo. Las pruebas HTTP envían solicitudes concurrentes que compiten por la carne y comprueban que sólo pasa la que puede abastecerse.

**¿Y si se reintenta por mala conexión?**

La caja conserva una clave única en el borrador. Repetir la misma operación devuelve el mismo pedido. Usar la misma clave con contenido distinto se rechaza. No se descuentan existencias al reintentar.

**¿Los pedidos históricos consumen inventario de nuevo?**

No. El stock inicial es el punto de partida del caso oficial. Ventas y mermas anteriores se guardan para referencia y aprendizaje sin volver a aplicarlas.

**¿Por qué no contar envases de soda?**

El caso exige ocho envases en #102 para sus ocho platos. El detalle oficial especifica un envase por plato para llevar. Las bebidas no tienen ese consumo adicional.

**¿Cómo conservan el costo de las ventas?**

Cada línea de pedido guarda precio y costo por porción al confirmar. Cambiar el proveedor recalcula el catálogo actual, sin alterar esas instantáneas.

**¿Qué limita el pronóstico?**

No hay calendario completo de aperturas, jornadas cero ni suficiente estacionalidad. La reserva predictiva es aproximada y no sustituye la revisión de capacidad, caducidad, efectivo o plazo del proveedor. Las advertencias son visibles.

**¿Cómo funciona offline?**

Los recursos, datos y modelos residen en la computadora anfitriona. No se necesita internet. Otros dispositivos necesitan red local hasta esa computadora. Si cae el servidor, no aceptamos escrituras ficticias: se conserva el borrador y hay que reconectar.

**¿Es listo para producción?**

Es un MVP de hackathon. Antes de producción: cuentas individuales, HTTPS, cambio de credenciales, política de respaldos, piloto real y revisión de procesos fiscales, contables y de cobro que exceden el reto.
