# Viabilidad y sostenibilidad

## Recursos y costo

La PWA ejecuta los cuatro modelos locales en el navegador. Postgres y Auth se ejecutan en Supabase. El copiloto consume tokens únicamente cuando el administrador hace una consulta remota. Cada registro conserva modelo, tokens, latencia, resultado del validador y costo declarado por OpenRouter en USD.

En las mismas tres preguntas, DeepSeek V4.1 Flash validó 1/3 respuestas, con 12,748 s de latencia mediana y USD 0,008037 por consulta. GLM 5.3 Flash validó 2/3, tardó 4,576 s y costó USD 0,000948 por consulta. Los costos medios incluyen intentos rechazados y reintentos facturados. El modo local validó 3/3 por USD 0, con menos de 1 ms de generación y validación de plantillas en Node. La muestra favorece usar GLM como principal por su tasa de validación, latencia y costo. La configuración acordada sigue dando prioridad a DeepSeek. [Mediciones por caso](evidence/copiloto-modelos.json)

## Modelo de adopción

1. El administrador verifica recetas, proveedores, precios y existencias iniciales.
2. Caja aprende a registrar, cobrar y entregar; cocina y barra avanzan sus comandas.
3. Al finalizar el día, se revisan mermas, compras recibidas y pedidos cerrados. Se cierra la jornada para alimentar el historial.
4. El administrador prueba la exportación del estado y acuerda una política de copias y recuperación para la base en Supabase.
5. Durante cuatro semanas se compara la propuesta de IA con la regla al mínimo sin automatizar compras.

Responsable operativo: administrador del restaurante. Responsable técnico inicial: equipo participante, que debe comprender y poder mantener código y pruebas. La asignación de personas y compromisos posevento debe acordarse con ellas; esta propuesta no inventa disponibilidad de integrantes.

## Medición de impacto

Hipótesis para validar: si registrar un pedido ahorra 30 segundos en 30 pedidos por jornada, se recuperan **15 minutos diarios**. No se ha medido ese ahorro en un restaurante real.

Métricas del piloto:

- Mediana y percentil 90 del tiempo de toma de pedido.
- Errores de entrega y diferencias entre caja y comandas.
- Veces y duración de quiebres de stock por insumo.
- Merma por unidad vendida y valor de desperdicio.
- Error absoluto medio del pronóstico por producto y jornada.
- Costo y volumen de compras, con registro de caducidad.
- Diferencia de ambas estrategias sobre las mismas jornadas, sin excluir días desfavorables.

Para evaluar demanda se necesita un registro de días abiertos y cerrados, incluso jornadas sin ventas; el paquete actual sólo muestra jornadas con pedidos. No es válido llenar días ausentes con ceros y llamarlos observaciones reales.

## Escalabilidad

La confirmación de ventas, ajustes y aprobaciones se serializa en Postgres. Antes de ampliar el piloto, medir tiempos de espera, concurrencia y crecimiento del registro de movimientos. Para varias sucursales hacen falta aislamiento por local y cuentas individuales.

## Privacidad y continuidad

La consulta al proveedor contiene la pregunta del administrador y un conjunto acotado de hechos operativos. Mantener libres de datos personales las preguntas. El puesto conserva localmente la última vista autorizada y la cola de caja. Solo Postgres puede confirmar disponibilidad cuando vuelve la conexión. Para el piloto, sustituir los PIN compartidos por cuentas individuales y restringir el acceso físico a los dispositivos.
