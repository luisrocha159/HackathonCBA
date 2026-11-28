# Guion de tres minutos y defensa técnica

## Preparación

Ten a mano la [aplicación](https://el-valle-cba.vercel.app), la [presentación PDF](../output/pdf/El-Valle-presentacion.pdf) y el video local en [MP4 H.264](evidence/El-Valle-demo.mp4) o [WebM](evidence/El-Valle-demo.webm). Guárdalos antes de presentar.

Luis maneja **Administración en la laptop del proyector**. Carla toma los pedidos en **Caja desde una segunda laptop** y tiene listos **Cocina y Barra** en dos celulares o en perfiles de navegador separados. Mantén un perfil por puesto para conservar la sesión. Los PIN públicos son Administración `1234`, Caja `1111`, Cocina `2222` y Barra `3333`.

Justo antes de presentar, confirma que las colas estén sincronizadas, ejecuta `npm run restaurar` en la terminal y escribe `RESTAURAR`. Comprueba la jornada del 28/11/2026, ventas de Bs 0 y carne de res a Bs 48/kg. Los pedidos se registran durante el pitch y usan la hora real de la venta.

En la laptop de Caja, las teclas **1**, **2**, **3**, **4** y **5** añaden, respectivamente, clásico, especial, trancapecho, jugo y soda. Pulsa cada tecla las veces indicadas. Selecciona primero la modalidad y mesa, y confirma cada pedido una sola vez.

## Pitch cronometrado

| Tiempo | Quién y dónde | Qué mostrar o decir |
| --- | --- | --- |
| 0:00–0:20 | Luis · laptop del proyector · **Costos y márgenes → Actualizar precio de insumo** | Selecciona carne de res y guarda Bs 56/kg. Muestra el costo y el margen del clásico antes y después. |
| 0:20–0:40 | Carla · laptop de Caja | Registra **#101, mesa 3**, con 6 clásicos y 4 jugos. Confirma **Bs 208**. Luis abre **Centro de mando → Pantalla completa**. |
| 0:40–1:00 | Carla · laptop de Caja | Registra **#102, para llevar**, con 4 clásicos, 4 trancapechos y 2 sodas. Confirma **Bs 216**. |
| 1:00–1:20 | Carla · laptop de Caja | Registra **#103, mesa 1**, con 2 trancapechos, 2 jugos y 2 sodas. Confirma **Bs 80**. Luis señala cómo aparece el pedido y sus descuentos en **Últimos movimientos**. |
| 1:20–1:40 | Carla · Cocina y Barra · celulares o perfiles separados | Inicia las dos comandas del #102 y deja así el pedido. Inicia las dos del #103 y márcalas listas. Luis muestra **Caja ✓ → Cocina → Barra → Entrega** en el proyector. |
| 1:40–2:00 | Luis · proyector · **Centro de mando** y **Costos y márgenes** | Sal de pantalla completa para volver a navegar. «Son Bs 504 de ventas. Quedan 440 g de carne, 500 g de naranja, 44 sodas y 92 envases. El margen del clásico bajó a 55,3 %.» |
| 2:00–2:30 | Luis · proyector · **Inteligencia → Plan del día** | Pregunta a Chefcito qué se vendió en el #103. Muestra la respuesta con el número de pedido y los productos. |
| 2:30–2:45 | Luis · proyector · **diapositiva 3** | Compara el modelo con la regla tradicional. Señala los tres módulos que mejoran y la pérdida de **Bs 6,67** en precios en el escenario central. |
| 2:45–3:00 | Luis · proyector · **diapositiva 4** | Distingue las ventas observadas de las proyecciones y cierra con el presupuesto de **USD 45,20 al mes** para un local. |

Después del pitch, reconecta los puestos, deja que se envíen sus colas y vuelve a ejecutar `npm run restaurar`. Comprueba Bs 0 en ventas y los saldos iniciales que enumera el comando.

## Preguntas del copiloto para la demostración

Estas tres preguntas validaron al **primer intento en fase 5**, sobre el mismo corte oficial de las 12:25. Usa una en vivo. La pregunta del #103 también pasó al primer intento en fase 4B.

- **EN, la del pitch.** “What was sold at table 1 in order #103?”
- **ES, inventario.** «¿Qué stock queda de Soda botella 500 ml y qué se puede comprobar antes de reponerla?»
- **EN, revisión humana.** “Should I approve the beef purchase now? Explain the stock and the risk of waiting.”

La fase 5 validó 10/10 consultas en total, nueve con DeepSeek y una con GLM. Hubo ocho intentos rechazados y el costo total fue USD 0,008960211. La mediana desde el navegador fue 6,609 s y el percentil 90, 11,399 s. En esta medición la respuesta del #103 combinó español e inglés. El validador comprueba referencias y cifras. Una ejecución en vivo puede volver al plan local. [Registro por consulta, fase 5 y ensayos anteriores](evidence/copiloto-modelos.json)

## Plan B

1. **Un solo equipo.** Abre Caja desde el menú de Administración para usar las teclas 1–5 o usa **Nuevo pedido** desde Centro de mando con el panel lateral. Abre Cocina y Barra desde el mismo menú para actualizar las comandas.
2. **Sin red.** Si la sesión de Caja ya se sincronizó, confirma el pedido una vez y enseña la cola local. Usa el hotspot, espera que se vacíe la cola y comprueba que el pedido aparezca en el proyector. Si el servidor lo rechaza, muestra el motivo antes de reintentar.
3. **Video y PDF locales.** Si la conexión sigue caída, conserva el pedido en cola y muestra el recorrido en el video de respaldo. Para las cifras y los supuestos, usa el PDF descargado.

## Preguntas probables del jurado

**¿Por qué pierde Precios en el caso central?** Con elasticidad supuesta de −1,35 y tope de alza de Bs 2, la propuesta obtiene Bs 439,78 por jornada. La regla tradicional sube más el precio y alcanza Bs 446,45. Con elasticidad de −2,40 el orden cambia. Harían falta ventas reales con distintos precios para estimar esa respuesta. [Sensibilidad por escenario](IMPACTO.md)

**¿Cómo se evita que el modelo invente cifras?** La Edge obtiene el estado autorizado. El modelo recibe hechos con referencias y el validador comprueba esquema, referencias y cifras antes de mostrar el texto. Si se rechaza o vence el plazo, el operador conserva el plan local. [Contrato del copiloto](../supabase/functions/copiloto/contract.ts)

**¿Cuánto cuesta operar?** Para un local con cinco consultas por día durante 30 días, el presupuesto es USD 25 de Supabase Pro, USD 20 de Vercel Pro y unos USD 0,20 de OpenRouter. Excluye impuestos, equipos, conectividad y personal. Los cuatro cálculos locales consumen cero tokens del proveedor. [Precios, fecha y condiciones](VIABILIDAD.md)

**¿Qué pasa sin internet?** Tras el primer ingreso conectado, el puesto puede recargar su última vista. Caja conserva los pedidos en IndexedDB. El servidor confirma stock, número y comandas cuando regresa la conexión. Los borradores de compra se calculan en el dispositivo y administración los guarda o aprueba en línea.

**¿Qué datos son sintéticos?** Las jornadas para probar demanda y compras y los 20 casos de anomalías. Menú, recetas, costos, existencias e historial de muestra proceden del paquete oficial. La elasticidad y las jornadas mensuales son supuestos editables. El ahorro de tiempo requiere cronometrar a personas. [Casos y protocolo](../tests/fixtures/casos-ia/) · [Impacto](IMPACTO.md)

**¿Por qué aparecen dos clásicos en la regla de demanda?** El 27/11 la fuente solo recoge tres pedidos entre las 13:10 y las 13:40. Dos clásicos figuran en el #98. La diapositiva 3 compara los métodos sobre las series de evaluación. [Registro oficial](sources/datos-oficiales.txt)

**¿Cómo pruebo un pedido manual?** Comienza en la jornada inicial. En caja selecciona mesa o retiro, añade platos y bebidas y confirma. Cocina y barra reciben solo sus líneas. Si repites el caso oficial por caja, usa la tabla siguiente. Los pedidos ingresados durante la presentación usan su hora efectiva de registro.

| Pedido | Modalidad | Productos | Importe |
| --- | --- | --- | ---: |
| #101 | Mesa 3 | 6 clásicos + 4 jugos | Bs 208,00 |
| #102 | Para llevar | 4 clásicos + 4 trancapechos + 2 sodas | Bs 216,00 |
| #103 | Mesa 1 | 2 trancapechos + 2 jugos + 2 sodas | Bs 80,00 |
