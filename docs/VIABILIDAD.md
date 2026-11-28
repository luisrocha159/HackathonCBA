# Viabilidad y sostenibilidad

## Costo de operar

La PWA calcula demanda, compras, precios y anomalías en el dispositivo. Postgres confirma las operaciones del negocio. La consulta remota del administrador es la operación que consume tokens en OpenRouter. El plan redactado enteramente en el dispositivo consume cero tokens del proveedor.

**Medición.** Para presupuestar una consulta se suman los `usage.cost` de sus intentos, incluso cuando la respuesta se rechaza. La media divide el total conocido por el número de consultas con costo completo. Una consulta que carece del importe de algún intento facturable queda fuera de la media. En **Inteligencia → Uso del copiloto**, el numerador y el denominador muestran cuántas consultas de la muestra aportan costo. El presupuesto usa el costo medio de DeepSeek medido en fase 4. Se eligió como principal por su tasa de validación del 80 % y mediana de 1,692 s, frente al 40 % y 2,832 s de GLM. Cuando la ruta recurre a GLM, sus intentos también forman parte de la factura. [Mediciones por modelo y consulta](evidence/copiloto-modelos.json)

**Escenarios comerciales.** El supuesto inicial es de **5 consultas remotas por día y local**, editable por administración en **Supuestos**. El mes presupuestado tiene 30 días. Se comparte un proyecto Supabase con una instancia Micro y un despliegue Vercel Pro con un asiento para quien despliega. Los empleados del restaurante son usuarios de la PWA. La proyección de cinco locales requiere desarrollar el aislamiento por sucursal y comprobar la capacidad con carga representativa.

En el ensayo fijo, GLM validó 4/10 respuestas. OpenRouter informó el costo completo en 10/10, con una media de USD 0,00063161 por consulta. La latencia mediana fue 2,832 s. DeepSeek validó 8/10, con mediana de 1,692 s y costo medio de USD 0,00131773. Las plantillas locales pasaron 10/10. Las veinte consultas remotas costaron **USD 0,019493418** en total, incluidos los reintentos.

GLM quedó por debajo del objetivo del 90 %. Tras el reintento persistieron dos rechazos de esquema y cuatro por cifras no permitidas. En DeepSeek persistieron un rechazo de esquema y una justificación o resumen sin referencia. Ninguno de los dos modelos tuvo una respuesta truncada en este ensayo. El registro conserva la clasificación de cada intento; la categoría de esquema agrupa varias comprobaciones estructurales. La prueba fija cada modelo para atribuirle el resultado y la factura. La medición del flujo combinado se registra por separado en `combinedFlow` con sus costos, rechazos y normalizaciones.

En fase 4B, las diez consultas combinadas costaron **USD 0,010457636** (media USD 0,0010457636 con los reintentos). Seis obtuvieron respuesta validada de DeepSeek y una de GLM. En las otras tres el proveedor agotó el plazo. Para cinco intentos cancelados, la Edge conservó el costo como desconocido y se recuperó el cargo exacto del registro de generaciones de OpenRouter. La tabla mensual usa la media histórica de DeepSeek indicada arriba. [Medición combinada](evidence/copiloto-modelos.json)

| Locales | Consultas (5 × 30 × locales) | OpenRouter (media × consultas) | Supabase Pro | Vercel Pro | Total mensual USD |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 150 | 0,1977 | 25,00 | 20,00 | **45,20** |
| 5 | 750 | 0,9883 | 25,00 | 20,00 | **45,99** |

Los totales usan la media sin redondear. Los USD 45 de infraestructura son una base compartida dentro de las cuotas. Impuestos, comisiones de compra de créditos, equipos, internet y horas del personal quedan fuera de la estimación. El presupuesto del piloto debe registrar esos importes y el volumen real de consultas. Las cifras de impacto del restaurante se expresan por separado en bolivianos. [Cálculos y supuestos de impacto](IMPACTO.md)

### Planes y límites consultados el 28/11/2026

| Servicio | Precio mensual USD | Capacidad relevante para el piloto |
| --- | ---: | --- |
| Supabase Free | 0 | Hasta dos proyectos activos, base de 500 MB y 5 GB de egreso. Los proyectos pueden pausarse tras una semana de inactividad. [Precios de Supabase](https://supabase.com/pricing) |
| Supabase Pro | Desde 25 | El crédito mensual de cómputo de USD 10 cubre una instancia Micro. Incluye 8 GB de disco por proyecto, 250 GB de egreso y copias diarias durante siete días. Un proyecto Micro adicional parte de USD 10/mes. [Precios y cómputo](https://supabase.com/pricing) |
| Vercel Hobby | 0 | Reservado para uso personal o no comercial. La guía mensual incluye los primeros 100 GB de transferencia. [Condiciones, sección 4](https://vercel.com/legal/terms) · [Límites de uso](https://vercel.com/docs/limits/fair-use-guidelines) |
| Vercel Pro | Desde 20 | Incluye un asiento de despliegue, USD 20 de crédito de infraestructura y el nivel CDN de 1 millón de solicitudes y 1 TB de transferencia al mes. Los asientos de despliegue adicionales cuestan USD 20/mes cada uno. [Plan Pro](https://vercel.com/docs/plans/pro-plan) |

Los créditos de Vercel y Supabase se aplican dentro de cada plataforma. El gasto de OpenRouter se paga aparte. El precio máximo por millón de tokens y el crédito asignado a la clave limitan el uso del copiloto. Ante falta de saldo, administración recibe el plan local. El responsable técnico revisará las facturas y alertas de consumo de cada proveedor antes de ampliar el piloto.

## Escalabilidad a varias sucursales

El prototipo opera una silpanchería. Para compartir proyecto entre sucursales, se propone añadir `restaurante_id` a existencias, pedidos, comandas, movimientos, recomendaciones y auditoría. Una tabla de pertenencia vincularía cada cuenta con sus locales y roles. RLS y cada RPC comprobarían esa pertenencia en Postgres. Las claves de idempotencia, el cierre de jornada, las notificaciones de versión y la caché y cola offline tendrían ámbito por sucursal. El copiloto recibiría solo hechos del local seleccionado.

Antes de incorporar otro local, ensayar dos cajas concurrentes por sucursal, reconexiones con pedidos pendientes y cambios de cuenta o local en el mismo dispositivo. Comprobar que cada caja recibe sus propias comandas y que una cuenta sin pertenencia carece de acceso incluso si conoce el identificador. Medir esperas de bloqueo al descontar stock, latencia de las RPC, conexiones pico, disco, egreso y consumo de la Edge. Si una Micro resulta insuficiente, actualizar el presupuesto con el tamaño probado.

## Adopción y mantenimiento después del evento

| Responsable por completar | Práctica mínima antes del piloto | Tarea durante la operación |
| --- | --- | --- |
| Caja · [nombre] | Registrar un pedido en mesa y uno para llevar. Confirmar uno en la cola offline y comprobar su sincronización. | Cobrar, entregar y revisar rechazos de la cola. |
| Cocina y barra · [nombres] | Identificar la comanda del puesto, iniciarla y marcarla lista. | Mantener estados al ritmo del servicio y comunicar faltantes a caja. |
| Administración · [nombre] | Revisar recetas, stock inicial y proveedores. Comparar ambas propuestas, aprobar una compra y registrar su recepción. | Conciliar movimientos, cerrar la jornada, revisar supuestos y registrar mediciones reales del piloto. |
| Soporte técnico y suplencia · [nombres y contacto] | Reproducir la instalación, validar los cuatro roles y recuperar una copia en un entorno aislado. | Mantener dependencias y migraciones, custodiar accesos, atender fallas y revisar respaldo y facturación. |
| Titular del presupuesto · [nombre] | Aceptar alcance, base mensual y disparadores de revisión. | Revisar facturas, aprobar cambios de capacidad y asignar tiempo de soporte. |

**Respaldo y recuperación.** En la demo Free, el responsable técnico debe obtener copias lógicas periódicas y guardarlas cifradas fuera del proyecto. Para el piloto Pro, revisará las copias automáticas diarias y ensayará la recuperación en un proyecto aislado antes de abrir y tras cada cambio de esquema. Administración elegirá un cierre conocido para cotejar ventas, movimientos y existencias recuperados. Registrar fecha de la copia, fecha recuperada y tiempo hasta restablecer el servicio. Un respaldo diario puede dejar hasta una jornada por reconstruir. [Copias y restauración en Supabase](https://supabase.com/docs/guides/platform/backups)

**Piloto de adopción.** Propuesta de cuatro semanas. El primer día se mide con una persona cuánto lleva registrar un pedido. Cada cierre registra quiebres, desperdicio, aprobaciones y fallas. Al final se comparan ambas estrategias en las mismas jornadas, incluidas las de peor desempeño. El dueño decide si el beneficio medido justifica los costos del servicio y del soporte. Los días ausentes del paquete oficial requieren confirmar si el restaurante abrió antes de incorporarlos como observaciones.

**Privacidad y continuidad.** La pregunta del administrador y los hechos operativos seleccionados llegan al proveedor. Mantener las preguntas libres de datos personales. La PWA conserva la última vista autorizada y la cola de caja por cuenta y dispositivo. Postgres confirma disponibilidad al recuperar conexión. Para el piloto, asignar cuentas individuales y restringir el acceso físico a los dispositivos.
