# El Valle · Reglas del proyecto

## Trabajo y permisos

- Inspeccionar el repositorio y leer `docs/sources/` antes de cambiar el dominio. Mantener la arquitectura de la fase y limitar cada cambio a su propósito.
- Trabajar en la rama acordada y registrar hitos autorizados con commits Conventional Commits pequeños, en español. Conservar el historial y la configuración de Git. El push y el despliegue requieren autorización expresa.
- La demo de Supabase corresponde exclusivamente al proyecto **llajta-pass** (`mwubilvziwyuvlnpvred`). Verificar la referencia antes de cualquier operación remota. Para una limpieza, inventariar primero, mostrar el alcance y obtener aprobación antes de borrar. Preservar los esquemas administrados.
- Excluir `.env*.local`, credenciales, datos personales y sesiones de Git y de los artefactos. Vite y Vercel Preview reciben únicamente `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. Reservar `SUPABASE_SECRET_KEY` al script de aprovisionamiento local.
- Usar el paquete oficial y marcar los datos sintéticos como tales. Mantener revisión humana de las compras. Incorporar nuevos módulos de IA cuando la fase los solicite.

## Contrato del restaurante

- Postgres es la autoridad de stock, precios, costos, márgenes, alertas, totales y transiciones. Reproducir las reglas en migraciones versionadas. Leer los resultados desde RPC tipadas y limitar la interfaz a presentarlos y formatearlos.
- Mantener RLS en todas las tablas del dominio, validación del rol desde `personal` y `auth.uid()`, permisos mínimos de ejecución y `search_path` vacío en funciones privilegiadas. Realtime publica únicamente la versión. Cada puesto obtiene su estado filtrado por RPC.
- Crear el pedido, descontar insumos y generar comandas en una sola transacción. Bloquear los insumos en orden, conservar precio y costo instantáneos y validar la huella de cada clave de idempotencia. Una cancelación devuelve exactamente el consumo guardado y una recepción se aplica una sola vez.
- Registrar y mostrar la hora de Bolivia (`America/La_Paz`). La jornada inicial es el 28/11/2026. Las comandas conservan la llegada efectiva a cocina o barra. Los pedidos y mermas del historial oficial ya están reflejados en los saldos iniciales.
- Tras el alza de carne a Bs 56,00/kg y los pedidos 101–103 deben quedar **440 g de carne, 500 g de naranja, 44 sodas, 92 envases y Bs 504,00 en ventas**. Clásico, especial y trancapecho deben costar **Bs 12,52 / 17,00 / 10,43** y rendir **55,3 % / 51,4 % / 52,6 %**. Sus caídas son **−4,0 / −4,6 / −4,0 pp**. El costo exacto de trancapecho pasa de 9,545 a 10,425.
- Mantener los PIN públicos de la demo. Administración usa `1234`, caja `1111`, cocina `2222` y barra `3333`. Cada rol ve solo los datos que necesita.
- Mantener textos ES/EN en el sistema i18n, cantidades agrupadas en es-BO/en-US, foco visible, contraste y objetivos táctiles de 44 px. Empaquetar las fuentes y los iconos, y usar ilustraciones propias o fotos con licencia libre acreditada.
- Para usar fotos en la carta, verificar que representen el producto oficial, que estén libres de logotipos y marcas de agua y que su fuente identifique autor y licencia. Empaquetarlas como WebP de menos de 80 KB, mantener los créditos en la app y en `docs/CREDITOS_IMAGENES.md` y conservar la ilustración propia como respaldo.
- La PWA conserva por cuenta y dispositivo el último estado recibido y la cola de caja en IndexedDB. Conservar el orden y las claves al reenviar. Comunicar rechazos al operador. Permitir propuestas locales offline y exigir conexión para guardar o aprobar. Ofrecer la actualización del service worker a petición del operador.

## Estructura y comprobaciones

| Ruta | Responsabilidad |
| --- | --- |
| `supabase/migrations/` | Esquema, seguridad, seed, RPC y sincronización |
| `web/src/data/` | Cliente Supabase, modelos de datos, RPC con nombre, Auth, Realtime y persistencia local |
| `web/src/operations/`, `web/src/admin/` | Puestos de servicio y administración |
| `web/src/ai/`, `web/src/i18n/` | Pronóstico, sugerencia de compras, laboratorio, textos y formatos |
| `public/`, `web/dist/` | Recursos públicos y build generado de la PWA |
| `scripts/`, `tests/` | Aprovisionamiento y pruebas reproducibles |
| `docs/sources/`, `docs/evidence/` | Fuentes y pruebas del escenario por fase |

Usar Node 24+. Instalar con `npm install`, desarrollar con `npm run dev`, compilar con `npm run build` y servir el build localmente con `npm start`. Para un Preview autorizado, usar la cuenta de Vercel acordada y las instrucciones del README.

Ejecutar `npm test` para IA y formatos. **`npm run test:db`, `npm run test:ui` y `npm run test:offline` restauran los datos de la demo remota compartida.** Coordinar la ventana y ejecutar esos comandos en serie. Cada fase termina con compilación y verificación real en navegador. Comprobar los cuatro roles, la consola, la CSP y la recarga offline. Guardar en `docs/evidence/` las capturas y resultados de la versión probada.

## Recomendaciones y evaluación de IA

- Guardar los parámetros de negocio ajenos al paquete oficial como supuestos editables por administración, con unidad, origen y justificación. Mostrar la sensibilidad de la decisión ante sus cambios.
- Calcular demanda, compras, precios y anomalías en el dispositivo. Acompañar cada recomendación con el cálculo, la regla tradicional sobre el mismo caso y la diferencia. Toda acción sobre el negocio requiere la aprobación humana y una transacción autorizada en Postgres.
- Evaluar con el historial disponible en el instante de predicción. Versionar las semillas y los casos, identificar los sintéticos y publicar los resultados de ambos métodos, incluidas las pérdidas.
- El copiloto solo redacta a partir de hechos identificados. La función verifica el JWT, el rol y los datos del negocio. Validar las referencias antes de mostrar texto generado y registrar el uso real del proveedor.

- Mantener la lista cerrada del copiloto. La Edge intenta primero `deepseek/deepseek-v4.1-flash` con `reasoning.effort=none` y después `z-ai/glm-5.3-flash` con `reasoning.effort=low`. La fase 4 midió 8/10 y 1,692 s de mediana para DeepSeek, frente a 4/10 y 2,832 s para GLM. Enviar un solo `model` por intento. Ignorar y registrar como error los identificadores ajenos en `OPENROUTER_MODELS`.
- Respetar el plazo común de 20 segundos en la Edge, con al menos 7 segundos reservados para GLM, y de 22 segundos en el navegador, el máximo de 1.200 tokens de salida por intento y los topes de USD 0,30/1,20 por millón de tokens de entrada/salida. La clave de la Edge tiene límite de crédito. Registrar causa, costo comunicado, tokens, modelo y latencia de cada intento. Mostrar el plan local de la pregunta desde el envío. Solo una respuesta validada puede reemplazarlo. Ante falta de crédito o tiempo, conservarlo.
- El ensayo de fase 4B recorre la ruta desplegada con las diez preguntas de fase 4 (6 ES y 4 EN) sobre el corte oficial de las 12:25. Conservar la medición individual original. Respetar el presupuesto total del ensayo combinado inferior a USD 0,03 y los 20 turnos por cuenta y hora. Publicar los rechazos y conservar la demo restaurada.
- En la fase 5 repetir una sola vez las diez preguntas sobre la Edge desplegada con un gasto total inferior a USD 0,02. Conservar los resultados de fases 4 y 4B y respetar el mismo cupo horario. El reintento indica la referencia o cifra rechazada y las referencias válidas del contexto. Nombrar cada producto junto a su cantidad y omitir explicaciones sobre la ausencia de recomendaciones.
- En Impacto, separar los datos del caso, los resultados sintéticos y las hipótesis. Guardar por separado las mediciones hechas con personas. Para cifras de operación, documentar precios oficiales en USD con fecha y condiciones comerciales.
