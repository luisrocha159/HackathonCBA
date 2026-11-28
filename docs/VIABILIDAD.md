# Viabilidad y sostenibilidad

## Recursos y costo

La instancia se ejecuta en una computadora del restaurante con Node.js 24. El prototipo no tiene dependencias de ejecución adicionales ni consume APIs pagadas o tokens. SQLite guarda datos en disco. Esto evita un cargo externo por transacción o inferencia, pero no elimina el costo del equipo, electricidad, conexión local, respaldos y mantenimiento.

Un equipo existente y la red local permiten el piloto sin contratar infraestructura en nube. No se asigna una cifra de hosting como si fuera una cotización. Si se publica, habrá que presupuestar servidor con disco persistente, dominio, HTTPS y respaldo según proveedor y carga real.

## Modelo de adopción

1. El administrador verifica recetas, proveedores, precios y existencias iniciales.
2. Caja aprende a registrar, cobrar y entregar; cocina y barra avanzan sus comandas.
3. Al finalizar el día, se revisan mermas, compras recibidas y pedidos cerrados. Se cierra la jornada para alimentar el historial.
4. El administrador realiza un respaldo diario con el servidor detenido y prueba su recuperación semanal.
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

El servidor único y SQLite son adecuados para una demostración y un pequeño restaurante con pocos puestos en red local. Las escrituras son serializadas y transaccionales. Al crecer a varias sucursales o a alta concurrencia habría que migrar a un servidor de base de datos, autenticación individual y sincronización formal. El módulo de dominio está separado de las rutas y los modelos para facilitar esa evolución.

## Privacidad y continuidad

No se requieren nombres de clientes ni datos bancarios. La caja sólo registra método y monto cobrado. Los PIN del prototipo son de perfiles compartidos; la trazabilidad por persona requiere cuentas individuales. Los archivos de datos no se suben a Git. Una copia íntegra de SQLite y un ensayo de recuperación son parte del mantenimiento. El anfitrión encendido es un requisito de disponibilidad; no hay cola de pedidos que pueda prometer stock mientras el servidor está caído.
