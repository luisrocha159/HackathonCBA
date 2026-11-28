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
| 2:05–2:25 | Abrir **Plan del día**. Desplegar Precios, comparar el clásico con el traslado del alza y aprobar con motivo | El precio cambia para los pedidos futuros. El pedido #101 conserva Bs 28,00 por clásico. |
| 2:25–2:45 | Generar y guardar la propuesta de Compras. Comparar la carne con la reposición al mínimo y aprobar con un motivo | Se crea una compra pendiente. El stock cambia al recibirla. |
| 2:45–3:00 | Registrar un conteo de carne de 300 g frente a 440 g teóricos. Abrir la anomalía y sus hipótesis | Faltan 140 g, el gramaje de un clásico, equivalentes a Bs 7,84 al costo vigente. El conteo queda documentado y el ajuste espera revisión humana. |

| Pedido | Modalidad | Productos | Importe |
| --- | --- | --- | ---: |
| #101 | Mesa 3 | 6 Silpanchos Clásicos + 4 jugos | Bs 208,00 |
| #102 | Para llevar | 4 Silpanchos Clásicos + 4 trancapechos + 2 sodas | Bs 216,00 |
| #103 | Mesa 1 | 2 trancapechos + 2 jugos + 2 sodas | Bs 80,00 |

En Caja, las teclas 1–5 añaden productos y Ctrl+Enter confirma. Para comprobar cobros y entregas, termina las seis comandas. Luego registra el pago de cada pedido en Caja y pulsa **Entregar**.

**Respaldo de demostración.** Desde el escenario inicial, **Ingresar los tres pedidos** carga las cantidades oficiales para avanzar las seis comandas. **Usar estados del paquete** reproduce el corte de los tres pedidos publicado en el reto. Escoge uno de esos recorridos o registra los pedidos manualmente. La recepción de compras y las mermas modifican los saldos, así que muéstralas después de cotejar el escenario.

## Recorrido de IA, impacto y costo de la fase 4

1. Después del alza y de los pedidos 101–103, abre **Inteligencia → Plan del día**. Consulta qué pedidos y mesas requieren atención. Lee el estado de validación junto a la respuesta. Si el servicio vuelve al modo local, muestra la causa y abre el registro de intentos.
2. Antes de aprobar un cambio, selecciona el clásico en **Precios**. Compara el tope de Bs 2 con el precio que sugeriría el modelo sin tope. Lee el margen proyectado junto al de referencia y al de la regla tradicional.
3. En **Impacto**, muestra la proyección de ventas, el origen sintético de los costos de compras y el valor del conteo de carne. Prueba la sensibilidad de los supuestos. El campo de tiempo de registro se completa al cronometrar a una persona. [Fórmulas y límites](IMPACTO.md)
4. En **Uso del copiloto → Costo de operar**, señala el costo medio medido, las consultas diarias supuestas y los presupuestos de un local y cinco. Despliega los límites de los planes. En el historial, abre una consulta para mostrar el modelo, el costo y el motivo de cada intento disponible. [Costos y operación propuesta](VIABILIDAD.md)
5. Al terminar, espera que se sincronicen las cajas y usa **Demo del jurado → Restaurar escenario** en la ventana acordada. Verifica que vuelva la jornada inicial sin los tres pedidos de prueba.

## Probar un corte de red

1. En el puesto de caja ya sincronizado, corta la red de ese dispositivo y recarga la página del build. Comprueba **Sin conexión** y la hora de los datos guardados.
2. Añade una soda, confirma el pedido y comprueba que aparece en la cola. Recarga otra vez para mostrar que sigue allí.
3. Restablece la conexión y espera el envío. La cola debe quedar vacía y la venta debe aumentar **una vez** en Bs 8,00. Si un pedido perdió su stock, la cola muestra por qué se rechazó y permite que caja decida cómo continuar.
4. Para mostrar la IA offline, usa la sesión de administración ya sincronizada, corta la red y genera una propuesta. El cálculo local muestra cantidades y costo estimado. Restablece la conexión para guardarla y revisarla.

Los ensayos automatizados remotos restauran el escenario compartido. Para repetirlos, consulta las condiciones y los comandos de verificación en el [README](../README.md). La fase 4 conserva sus cuatro capturas y el informe del guion. Para mostrar el resultado del copiloto, abre la captura de la consulta sobre el #102. [Fase 4](evidence/fase4/) · [Pedido #102](evidence/fase4b/plan-del-dia.png) · [Sensibilidad](evidence/fase4b/sensibilidad.png) El escenario de Impacto a las 12:25 usa los tres pedidos con las horas del paquete. La prueba por clics registra la hora efectiva del navegador.

## Preguntas del jurado

**¿Qué aprende Demanda?** El dueño estima ventas por producto y expresa su confianza en jornadas equivalentes. Gamma–Poisson actualiza la estimación con cierres observados. El ritmo de hoy entra con la fracción del día transcurrida. A las 12:25, los diez clásicos vendidos cuentan como ventas de una jornada parcial. P10 y P90 delimitan un intervalo predictivo cuya cobertura se mide sobre casos posteriores.

**¿Cómo decide Compras?** Convierte demanda incierta en consumo mediante recetas. El cuantil objetivo depende del margen que se pierde al quedarse corto y del costo esperado de caducidad. Vida útil, plazo, existencias y compras en camino limitan la cantidad. La pantalla muestra junto a cada insumo la reposición tradicional hasta su mínimo.

**¿Por qué evaluar más de un precio?** El precio más alto también puede reducir las unidades vendidas. Cada escenario combina costo exacto de Postgres y elasticidad supuesta. El rango permite comprobar cuánto depende la ganancia de ese supuesto.

**¿Un desvío prueba una causa?** Mediana y MAD ayudan a priorizar revisiones frente a una regla fija del 10 %. La balanza, la porción, la recepción o una merma pendiente son hipótesis. Hace falta contrastarlas con los movimientos antes de aprobar un ajuste.

**¿Quién produce las cifras del copiloto?** Los módulos locales producen estimaciones. Postgres calcula los importes y saldos vigentes. La Edge Function vuelve a consultarlos con el JWT del admin. El modelo cita referencias y el navegador inserta los valores. El sello confirma la validación de referencias y cifras. El responsable evalúa si la explicación encaja con el caso.

**¿Qué se puede defender ante el jurado?** En **IA vs tradicional**, ambos métodos se enfrentan a los mismos datos y cortes temporales. Leer las filas oficiales y sintéticas por separado. En **Supuestos**, variar un parámetro y revisar cómo cambia la propuesta antes de guardarlo. El registro de uso documenta el costo y la latencia del copiloto. [Evaluación local](evidence/evaluacion-ia.json) · [Comparación real de modelos](evidence/copiloto-modelos.json)

**¿Qué pasa si llegan dos pedidos a la vez o se pierde la respuesta?** La transacción bloquea las filas de insumos en orden, comprueba disponibilidad y confirma la venta junto con el consumo. Una clave única identifica cada intento. Un reenvío idéntico obtiene el mismo pedido y el servidor rechaza reutilizar la clave con otros productos.

**¿Qué cambia con un nuevo precio?** Las recetas usan el costo vigente. El clásico queda en Bs 12,52 y 55,3 %, el especial en Bs 17,00 y 51,4 % y el trancapecho en Bs 10,43 y 52,6 %. Las caídas respectivas son −4,0, −4,6 y −4,0 puntos. El trancapecho conserva Bs 10,425 antes del redondeo y los pedidos anteriores conservan su costo original.

**¿Cómo se protege el acceso?** Auth identifica la cuenta. Las funciones SQL consultan el rol en `personal`; cada puesto recibe un estado filtrado. Realtime transmite la versión de sincronización. Administración justifica la revisión de cada propuesta, y la base comprueba que las existencias, precios, compras pendientes y jornada sigan vigentes al aprobar.

**¿Dónde están los materiales?** La presentación vigente se abre desde **Demo del jurado → Presentación**. El [PDF de la fase 1](../output/pdf/El-Valle-presentacion.pdf) conserva la arquitectura anterior. Las [capturas del rediseño](evidence/ui-v2/) y el [video de la fase 1](evidence/El-Valle-demo.webm) documentan la versión anterior.
