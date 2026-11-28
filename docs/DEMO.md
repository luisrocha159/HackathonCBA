# Guion de tres minutos y defensa técnica

## Preparación

Ten a mano la [aplicación](https://el-valle-cba.vercel.app), el video de respaldo en [MP4 H.264](evidence/El-Valle-demo.mp4) o [WebM](evidence/El-Valle-demo.webm) y la [presentación en PDF](../output/pdf/El-Valle-presentacion.pdf). Descarga el video y el PDF antes del pitch. La versión HTML se abre desde **Demo del jurado → Presentación**.

Ingresa con conexión en cada puesto. Administración usa `1234`, caja `1111`, cocina `2222` y barra `3333`. Una persona toma el **celular en caja**, otra maneja la **laptop en Administración** y proyecta el Centro de mando. Abre la demo en ambos dispositivos antes del pitch. Prepara el hotspot del teléfono y comprueba que el build cargó en el dispositivo que usarás sin conexión.

El recorrido parte de la jornada inicial del 28/11/2026. Con los demás puestos libres y sus colas sincronizadas, abre **Demo del jurado → Restaurar escenario** y confirma con `RESTAURAR`. Esto restablece los datos de la demo compartida. En el ensayo final comprueba también proyector, audio, idioma y tiempo con un cronómetro.

## Pitch cronometrado

| Tiempo | En pantalla | Qué decir |
| --- | --- | --- |
| 0:00–0:20 | Administración, **Demo del jurado → Aplicar alza de la carne** | «En El Valle, caja vende mientras cocina y barra preparan. Hoy la carne pasó de Bs 48 a Bs 56 el kilo. ¿Qué podemos servir y a qué margen?» |
| 0:20–0:40 | Laptop · **Cargar solo #101 y #102**. Abrir **Centro de mando → Pantalla completa** y dejarlo proyectado. | «Ya están la mesa 3 y el retiro. Ahora atenderemos una mesa desde caja.» |
| 0:40–1:05 | Celular · elegir mesa 1, añadir dos trancapechos, dos jugos y dos sodas. Mostrar Bs 80 y confirmar una vez. | «Estoy registrando el #103. Cocina y barra recibirán sus líneas a la hora real de esta venta.» |
| 1:05–1:15 | Laptop · señalar el **#103** en **Pedidos en curso** y seguir su recorrido **Caja ✓ → Cocina → Barra → Entrega**. Mostrar las líneas de ese pedido en **Últimos movimientos**. | «Cocina ve sus platos, barra sus bebidas y caja sigue el estado. El descuento de ingredientes ya se confirmó junto con el pedido.» |
| 1:15–1:35 | Mostrar **Ventas de la jornada** e **Inventario en vivo**. Si hace falta, cotejar los saldos con **Metas del caso oficial**. | «Son Bs 504,00 en ventas. Quedan 440 g de carne, 500 g de naranja, 44 sodas y 92 envases. El costo del clásico subió a Bs 12,52 y su margen bajó a 55,3 %.» |
| 1:35–2:05 | **Inteligencia → Plan del día**. Enviar la pregunta en inglés del #103 indicada abajo. | «El plan local aparece de inmediato. El copiloto solo puede reemplazarlo si pasa la validación. En la mesa 1 pidieron dos trancapechos, dos jugos y dos sodas.» |
| 2:05–2:35 | **IA vs tradicional**. Señalar la fila de compras y la de precios. | «En 28 jornadas sintéticas quedaron 219 platos sin servir con la propuesta de compras, frente a 638 con reposición al mínimo. En precios gana la regla tradicional por Bs 6,67 en el escenario central.» |
| 2:35–3:00 | **Impacto** y **Uso del copiloto → Costo de operar**. Mostrar la revisión humana. | «La proyección de precios recuperaría Bs 336,96 al mes con nuestros supuestos. Falta validarla con ventas reales. Un local se presupuesta en USD 45,20 mensuales. El dueño revisa y decide antes de que cambien los precios o el stock.» |

Al terminar, reconecta los puestos, espera que se envíen sus colas y restaura la demo compartida. Comprueba la jornada del 28/11, carne a Bs 48/kg y ausencia de los pedidos 101–103.

## Preguntas del copiloto para la demostración

Estas tres preguntas validaron al **primer intento en fase 5**, sobre el mismo corte oficial de las 12:25. Usa una en vivo. La pregunta del #103 también pasó al primer intento en fase 4B.

- **EN, la del pitch.** “What was sold at table 1 in order #103?”
- **ES, inventario.** «¿Qué stock queda de Soda botella 500 ml y qué se puede comprobar antes de reponerla?»
- **EN, revisión humana.** “Should I approve the beef purchase now? Explain the stock and the risk of waiting.”

La fase 5 validó 10/10 consultas en total, nueve con DeepSeek y una con GLM. Hubo ocho intentos rechazados y el costo total fue USD 0,008960211. La mediana desde el navegador fue 6,609 s y el percentil 90, 11,399 s. En esta medición la respuesta del #103 combinó español e inglés. El validador comprueba referencias y cifras. Una ejecución en vivo puede volver al plan local. [Registro por consulta, fase 5 y ensayos anteriores](evidence/copiloto-modelos.json)

## Plan B

1. **Video.** Si falla el acceso al servicio o se agota el tiempo de preparación, abre la copia local del video y continúa con la explicación. El video muestra la grabación de fase 5 con los tres pedidos precargados. En la defensa en vivo, caja ingresa el tercero. El PDF permite detenerse en los resultados y sus supuestos.
2. **Modo sin conexión.** En la sesión de caja previamente sincronizada, corta la red y recarga. Muestra la hora de la última copia. Si el celular pierde la red, encola el mismo pedido de mesa 1 y muestra su estado pendiente. Mantén esa sesión abierta. Administración puede consultar la última vista y calcular propuestas locales.
3. **Un solo equipo.** Si el celular no está disponible desde el inicio, abre **Nuevo pedido** en Centro de mando, toma el pedido en el panel de Caja y ciérralo para mostrar su recorrido.
4. **Hotspot.** Conecta el celular a un hotspot con salida a internet. Espera a que se vacíe la cola y aparezca el #103 en la laptop. Si la red sigue caída, reproduce el video local y deja el pedido en cola. Evita volver a ingresarlo en otro puesto. Si Postgres rechaza el pedido, enseña el motivo que ve caja antes de reintentar o descartar.

## Preguntas probables del jurado

**¿Por qué pierde Precios en el caso central?** Con elasticidad supuesta de −1,35 y tope de alza de Bs 2, la propuesta obtiene Bs 439,78 por jornada. La regla tradicional sube más el precio y alcanza Bs 446,45. Con elasticidad de −2,40 el orden cambia. Harían falta ventas reales con distintos precios para estimar esa respuesta. [Sensibilidad por escenario](IMPACTO.md)

**¿Cómo se evita que el modelo invente cifras?** La Edge obtiene el estado autorizado. El modelo recibe hechos con referencias y el validador comprueba esquema, referencias y cifras antes de mostrar el texto. Si se rechaza o vence el plazo, el operador conserva el plan local. [Contrato del copiloto](../supabase/functions/copiloto/contract.ts)

**¿Cuánto cuesta operar?** Para un local con cinco consultas por día durante 30 días, el presupuesto es USD 25 de Supabase Pro, USD 20 de Vercel Pro y unos USD 0,20 de OpenRouter. Excluye impuestos, equipos, conectividad y personal. Los cuatro cálculos locales consumen cero tokens del proveedor. [Precios, fecha y condiciones](VIABILIDAD.md)

**¿Qué pasa sin internet?** Tras el primer ingreso conectado, el puesto puede recargar su última vista. Caja conserva los pedidos en IndexedDB. El servidor confirma stock, número y comandas cuando regresa la conexión. Los borradores de compra se calculan en el dispositivo y administración los guarda o aprueba en línea.

**¿Qué datos son sintéticos?** Las jornadas para probar demanda y compras y los 20 casos de anomalías. Menú, recetas, costos, existencias e historial de muestra proceden del paquete oficial. La elasticidad y las jornadas mensuales son supuestos editables. El ahorro de tiempo requiere cronometrar a personas. [Casos y protocolo](../tests/fixtures/casos-ia/) · [Impacto](IMPACTO.md)

**¿Por qué aparecen dos clásicos en la regla de demanda?** El 27/11 la fuente solo recoge tres pedidos entre las 13:10 y las 13:40. Dos clásicos figuran en el #98. Para comparar métodos en una serie completa, abre **IA vs tradicional**. [Registro oficial](sources/datos-oficiales.txt)

**¿Cómo pruebo un pedido manual?** Comienza en la jornada inicial. En caja selecciona mesa o retiro, añade platos y bebidas y confirma. Cocina y barra reciben solo sus líneas. Si repites el caso oficial por caja, usa la tabla siguiente. El atajo de la demo conserva los horarios del paquete y los pedidos ingresados manualmente usan su hora efectiva.

| Pedido | Modalidad | Productos | Importe |
| --- | --- | --- | ---: |
| #101 | Mesa 3 | 6 clásicos + 4 jugos | Bs 208,00 |
| #102 | Para llevar | 4 clásicos + 4 trancapechos + 2 sodas | Bs 216,00 |
| #103 | Mesa 1 | 2 trancapechos + 2 jugos + 2 sodas | Bs 80,00 |
