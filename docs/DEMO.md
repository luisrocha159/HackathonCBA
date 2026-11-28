# Guion de demostración y defensa técnica

## Antes del pitch

1. Configura las variables públicas, los cuatro puestos de Supabase Auth y sus roles de acuerdo con el [README](../README.md). Para una demo local de la PWA, ejecuta `npm run build` y `npm start`, y abre [El Valle](http://127.0.0.1:3000). También puedes usar el Preview HTTPS del equipo.
2. Ingresa como administración con PIN `1234`. En **Demo del jurado**, pulsa **Restaurar escenario** y escribe `RESTAURAR`. Este paso sustituye los datos operativos de **llajta-pass** para todos los puestos. Asegúrate de que la demo anterior terminó y que las cajas sincronizaron su cola.
3. Abre **Centro de mando** para proyectar los cuatro paneles. Si el equipo usará dispositivos separados, ingresa en caja con `1111`, cocina con `2222` y barra con `3333`. Usa perfiles de navegador independientes para mantener las cuatro sesiones en una computadora.
4. Deja abierta en otra pestaña la **Presentación** disponible desde Demo del jurado. Las flechas cambian de diapositiva. En **Paquete oficial** están las siete tablas del reto. Antes de cortar la red, abre el build conectado y espera que el puesto muestre su jornada.

## Tres minutos

| Tiempo | Acción en pantalla | Qué explicar |
| --- | --- | --- |
| 0:00–0:25 | Abrir **Centro de mando** y pulsar **Aplicar alza de la carne** | El proveedor cambia de Bs 48 a Bs 56 por kg. El panel administrativo enseña el margen base, el actual y la caída por plato. |
| 0:25–1:15 | Registrar desde Caja los tres pedidos de la tabla siguiente | Se ve la llegada de una comanda por área mientras el inventario baja según las recetas. En #102 salen ocho envases. |
| 1:15–1:40 | En Cocina y Barra, comenzar una comanda y marcarla lista. Mostrar el estado en Caja | Ambos puestos trabajan sobre el mismo pedido. El contador parte de su llegada real. El descuento de ingredientes ya se confirmó con el pedido. |
| 1:40–2:05 | Mostrar la lista de comprobación del centro y abrir **Costos y márgenes** | Ventas Bs 504,00. Quedan 440 g de carne, 500 g de naranja, 44 sodas y 92 envases. Carne y naranja están bajo el mínimo. |
| 2:05–2:40 | En **Inteligencia**, generar una propuesta de una jornada | Para la carne, la regla al mínimo pide 1.060 g y el modelo sugiere 2.970 g. Mostrar el cálculo, la confianza baja y el motivo requerido al revisar. Una aprobación crea una compra pendiente. |
| 2:40–3:00 | Mostrar la captura de la cola offline o demostrársela al jurado en preguntas | Durante un corte, caja conserva el pedido. Cuando vuelve la red, el mismo identificador protege la venta frente a reintentos. |

| Pedido | Modalidad | Productos | Importe |
| --- | --- | --- | ---: |
| #101 | Mesa 3 | 6 Silpanchos Clásicos + 4 jugos | Bs 208,00 |
| #102 | Para llevar | 4 Silpanchos Clásicos + 4 trancapechos + 2 sodas | Bs 216,00 |
| #103 | Mesa 1 | 2 trancapechos + 2 jugos + 2 sodas | Bs 80,00 |

En Caja, las teclas 1–5 añaden productos y Ctrl+Enter confirma. Para comprobar cobros y entregas, termina las seis comandas. Luego registra el pago de cada pedido en Caja y pulsa **Entregar**.

**Respaldo de demostración.** Desde el escenario inicial, **Ingresar los tres pedidos** carga las cantidades oficiales para avanzar las seis comandas. **Usar estados del paquete** reproduce el corte de los tres pedidos publicado en el reto. Escoge uno de esos recorridos o registra los pedidos manualmente. La recepción de compras y las mermas modifican los saldos, así que muéstralas después de cotejar el escenario.

## Probar un corte de red

1. En el puesto de caja ya sincronizado, corta la red de ese dispositivo y recarga la página del build. Comprueba **Sin conexión** y la hora de los datos guardados.
2. Añade una soda, confirma el pedido y comprueba que aparece en la cola. Recarga otra vez para mostrar que sigue allí.
3. Restablece la conexión y espera el envío. La cola debe quedar vacía y la venta debe aumentar **una vez** en Bs 8,00. Si un pedido perdió su stock, la cola muestra por qué se rechazó y permite que caja decida cómo continuar.
4. Para mostrar la IA offline, usa la sesión de administración ya sincronizada, corta la red y genera una propuesta. El cálculo local muestra cantidades y costo estimado. Restablece la conexión para guardarla y revisarla.

Los ensayos automatizados remotos restauran el escenario compartido. Para repetirlos, consulta las condiciones y los comandos de verificación en el [README](../README.md). Las capturas y el informe del guion se guardan en [evidencias de fase 2](evidence/fase2/).

## Preguntas del jurado

**¿Qué se calcula en el navegador?** El modelo Gamma-Poisson estima la demanda de la próxima jornada con las ventas anteriores y deriva una sugerencia de compra con las recetas. La regresión ridge corre allí mismo en un ensayo sintético. Postgres se encarga de los saldos, las ventas, los costos y las autorizaciones.

**¿Qué evidencia respalda la IA?** El paquete solo aporta una jornada anterior. La propuesta muestra su incertidumbre y requiere revisión humana. El laboratorio evalúa 140 predicciones sobre datos sintéticos mediante corte temporal. El error medio es de 1,33 unidades para ridge y 2,38 para el promedio móvil. Para medir un efecto comercial hacen falta jornadas reales adicionales.

**¿Qué pasa si llegan dos pedidos a la vez o se pierde la respuesta?** La transacción bloquea las filas de insumos en orden, comprueba disponibilidad y confirma la venta junto con el consumo. Una clave única identifica cada intento. Un reenvío idéntico obtiene el mismo pedido y el servidor rechaza reutilizar la clave con otros productos.

**¿Qué cambia con un nuevo precio?** Las recetas usan el costo vigente. El clásico queda en Bs 12,52 y 55,3 %, el especial en Bs 17,00 y 51,4 % y el trancapecho en Bs 10,43 y 52,6 %. Las caídas respectivas son −4,0, −4,6 y −4,0 puntos. El trancapecho conserva Bs 10,425 antes del redondeo y los pedidos anteriores conservan su costo original.

**¿Cómo se protege el acceso?** Auth identifica la cuenta. Las funciones SQL consultan el rol en `personal`; cada puesto recibe un estado filtrado. Realtime transmite la versión de sincronización. Administración justifica la revisión de cada propuesta, y la base comprueba que las existencias, precios, compras pendientes y jornada sigan vigentes al aprobar.

**¿Dónde están los materiales?** La presentación vigente se abre desde **Demo del jurado → Presentación**. El [PDF de la fase 1](../output/pdf/El-Valle-presentacion.pdf) conserva la arquitectura anterior. Las [capturas del rediseño](evidence/ui-v2/) y el [video de la fase 1](evidence/El-Valle-demo.webm) documentan la versión anterior.
