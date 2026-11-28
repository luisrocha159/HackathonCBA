# El Valle · Silpanchería Cochabambina

El Valle conecta los cuatro puestos de una silpanchería durante la hora pico. Al confirmar un pedido, Postgres descuenta los ingredientes y envía una comanda a cada área. El dueño puede ver cuánto queda, cuánto cuesta cada plato y qué sugieren comprar las ventas anteriores. La aplicación React se instala como PWA y conserva la caja operativa durante un corte de internet.

## Ejecutar la aplicación

Necesitas Node.js 24 o superior, npm y conexión para la instalación y el primer ingreso de cada puesto. Desde la raíz del repositorio:

1. Ejecuta `npm install`.
2. Crea `.env.local` en la raíz a partir de `.env.example` si todavía no existe. Completa las dos variables públicas con los datos del proyecto Supabase **llajta-pass**, referencia `mwubilvziwyuvlnpvred`.
3. Ejecuta `npm run dev` y abre la dirección que indica Vite. Para probar la PWA, compila y sirve los archivos de producción con los comandos siguientes.

```sh
npm run build
npm start
```

La vista previa local se abre en [127.0.0.1:3000](http://127.0.0.1:3000). El build genera `web/dist/`, las fuentes locales, los iconos de instalación y el paquete oficial consultable desde la demo. Las escrituras se confirman en Supabase.

| Variable | Dónde se usa | Valor |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Vite y Vercel Preview | `https://mwubilvziwyuvlnpvred.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Vite y Vercel Preview | Clave publicable de **llajta-pass**, disponible en la configuración de API Keys de Supabase |
| `SUPABASE_SECRET_KEY` | Solo en el equipo que aprovisiona los puestos | Clave secreta del mismo proyecto. Mantenerla en `.env.local`, fuera de Git, Vercel, logs y variables `VITE_` |

Después de modificar una variable `VITE_`, reinicia Vite o genera un nuevo build para que la interfaz use el cambio.

## Acceso y permisos

| Puesto | PIN de demo | Datos y acciones |
| --- | --- | --- |
| Administración | `1234` | Caja, dos estaciones, inventario, costos, mermas, compras, propuestas, cierre, respaldo y controles de demo |
| Mesero / Caja | `1111` | Carta, pedidos, cobros y entrega. Crea y cancela pedidos, consulta su preparación y registra el pago recibido |
| Cocina | `2222` | Líneas de platos de sus comandas. Avanza preparación y marca listo |
| Barra | `3333` | Líneas de bebidas de sus comandas. Avanza preparación y marca listo |
| Sin sesión o sin puesto asignado | — | El dominio requiere una sesión con un rol en `personal` |

Supabase Auth autentica un usuario de demostración por puesto, con una contraseña derivada del PIN. Postgres lee el rol asociado al usuario y aplica permisos en cada operación. Solo administración recibe costos e inventario. Para probar cuatro sesiones en una computadora, usa perfiles de navegador separados. En producción corresponden cuentas individuales y credenciales privadas.

### Preparar o actualizar Supabase

El proyecto de esta demo es **llajta-pass**. Las migraciones de `supabase/migrations/` documentan el esquema, el seed, las políticas y las funciones del dominio. El seed incluye cinco productos, 30 líneas de receta, 13 insumos, ocho proveedores, diez registros de precios, tres pedidos históricos y seis mermas históricas.

Para comprobar el historial desde una cuenta con acceso al proyecto y aplicar únicamente migraciones pendientes:

```sh
npx supabase login
npx supabase link --project-ref mwubilvziwyuvlnpvred
npx supabase migration list --remote
npx supabase db push --remote --dry-run
```

Si el ensayo muestra migraciones pendientes que corresponden a este repositorio, aplícalas con `npx supabase db push --remote`. El seed viaja en las propias migraciones. El historial de un despliegue ya preparado debe coincidir con el local. [Migraciones de Supabase](https://supabase.com/docs/guides/deployment/database-migrations)

Con el esquema disponible y la clave secreta configurada localmente, ejecuta `npm run usuarios`. El script crea los puestos ausentes, vincula cada cuenta con su rol y puede repetirse. Para usar una instalación ya aprovisionada bastan las dos variables públicas.

## Operar con baja conectividad

Abre el build por HTTPS o en localhost e inicia sesión con internet en cada dispositivo. El service worker prepara los recursos para recarga offline e IndexedDB guarda la última vista autorizada del puesto. El aviso de desconexión muestra la hora de esa copia en Bolivia.

- **Caja.** Puede confirmar pedidos en una cola persistente del dispositivo. Cada uno lleva una clave única. Al reconectar, la caja los envía en orden. Stock, número definitivo y comandas se registran cuando Postgres acepta el pedido. Un rechazo muestra el motivo y deja a la caja reintentar o descartar esa entrada antes de continuar.
- **Cocina, barra y administración.** Pueden consultar los últimos datos recibidos. La preparación, los cobros y las demás escrituras requieren conexión.
- **Inteligencia.** El pronóstico, el laboratorio y la propuesta de compras se calculan en el navegador. Una propuesta generada offline muestra sus cantidades como borrador. Tras reconectar, administración puede guardarla y revisarla. La aprobación crea una compra pendiente y su recepción suma existencias.
- **Actualizaciones.** La PWA avisa cuando hay una versión nueva. El operador elige cuándo aplicarla.

## Escenario de aceptación

La jornada empieza el **28 de noviembre de 2026**, zona `America/La_Paz`. El alza lleva la carne de Bs 48,00 a Bs 56,00 por kg. En el pedido #102, los ocho platos para llevar consumen ocho envases. Tras ingresar por caja los tres pedidos oficiales, las ventas son **Bs 504,00** y quedan **440 g de carne, 500 g de naranja, 44 sodas y 92 envases**. La métrica de cobros avanza al registrar cada pago.

| Plato | Costo actual | Margen base → actual | Cambio |
| --- | ---: | ---: | ---: |
| Silpancho Clásico | Bs 12,52 | 59,3 % → 55,3 % | −4,0 pp |
| Silpancho Especial | Bs 17,00 | 56,0 % → 51,4 % | −4,6 pp |
| Trancapecho | Bs 10,43 | 56,6 % → 52,6 % | −4,0 pp |

Los márgenes son brutos de receta. Para el trancapecho se conserva la precisión de Bs 9,545 de base y Bs 10,425 tras el alza. El respaldo descargable en Demo del jurado exporta el estado visible del administrador en JSON. El guion indica los productos de cada pedido y los controles para repetir el recorrido. [Guion de tres minutos](docs/DEMO.md)

## IA local y reglas del negocio

**Plan del día.** Demanda actualiza un prior Gamma por producto con jornadas cerradas y con el ritmo de ventas de la jornada en curso. Compras transforma la distribución predictiva en consumo por receta y aplica el cuantil newsvendor. Precios compara la ganancia esperada de cada salto permitido frente al traslado del alza al cliente. Anomalías contrasta los conteos físicos y las mermas con tolerancias y con la dispersión histórica. En cada tarjeta puedes ver la regla tradicional, el cálculo y los supuestos.

**Revisión humana.** Desde **Supuestos** puedes simular cómo cambia la decisión antes de guardar un parámetro. Una compra aprobada queda pendiente de recepción. Aprobar un precio modifica los pedidos futuros. Registrar un conteo conserva los valores teórico y físico; aprobar el ajuste deja un movimiento auditable. Un cambio intermedio obliga a recalcular las propuestas pendientes.

**Evaluación reproducible.** Ejecuta `npm run evaluate` desde la raíz. El comando recrea el JSON de **IA vs tradicional** a partir de los casos oficiales y de la serie sintética versionada. Separa ambas fuentes al interpretar los resultados. [Casos de prueba](tests/fixtures/casos-ia/) · [Resultados por módulo](docs/evidence/evaluacion-ia.json)

**Copiloto.** La consulta usa la función Supabase `copiloto`. El JWT identifica al administrador. La función obtiene el estado vigente, coteja stock, costo exacto, margen y precio, y envía una lista acotada de hechos a OpenRouter. Los textos generados citan esos hechos mediante referencias. El navegador inserta sus valores después de validar la respuesta. Ante una respuesta inválida, la Edge puede reintentar una vez por modelo dentro del plazo. Para una consulta informativa acepta un resumen con los hechos solicitados y cero recomendaciones. Conserva la primera recomendación válida por módulo y exige aprobación humana en compras, precios y anomalías. El plan local está disponible durante un corte, falta de créditos o indisponibilidad del proveedor.

La clave de demo `OPENROUTER_API_KEY` se guarda en **Supabase → Edge Functions → Secrets** y tiene un límite de crédito en OpenRouter. Al agotarlo, el copiloto pasa al plan local. La Edge admite 20 consultas por administrador y hora. Para el frontend publicado, configura su origen HTTPS exacto en `COPILOT_ORIGIN`. Localhost ya está habilitado.

**Modelos permitidos.** La Edge consulta primero `deepseek/deepseek-v4.1-flash` con razonamiento `none` y usa `z-ai/glm-5.3-flash` con `low` como respaldo. Cada intento envía un modelo, prioriza throughput y exige parámetros compatibles, `data_collection: "deny"` y ZDR. Los topes son USD 0,30 de entrada y USD 1,20 de salida por millón de tokens y 1.200 tokens de salida por intento. Los intentos comparten un plazo de 12 segundos. El navegador muestra enseguida el plan local de la pregunta y espera hasta 14 segundos una respuesta validada. Los modelos ajenos en `OPENROUTER_MODELS` quedan registrados como errores de configuración. [Razonamiento](https://openrouter.ai/docs/guides/best-practices/reasoning-tokens) · [Preferencias de proveedor](https://openrouter.ai/docs/guides/routing/provider-selection#max-price)

**Elección y evaluación.** DeepSeek fue el principal elegido para la demo por sus 8/10 respuestas válidas y mediana de 1,692 s en fase 4. GLM obtuvo 4/10 y 2,832 s. El presupuesto base toma el costo medio de DeepSeek de ese ensayo. [Viabilidad](docs/VIABILIDAD.md)

Desde la demo restaurada, `npm run build` y `npm run evaluate:copiloto` recorren en navegador las mismas diez preguntas de fase 4 sobre el alza y los pedidos oficiales. Se usa la ruta desplegada con respaldo automático. El ensayo respeta el cupo de 20 consultas/hora y el límite de USD 0,03, registra los intentos y restaura la demo al cerrar. El campo `combinedFlow` se agrega al JSON que conserva la medición individual. [Prompt](supabase/functions/copiloto/prompt.ts) · [Mediciones](docs/evidence/copiloto-modelos.json)

**Resultado de fase 4B.** La ruta desplegada validó 7 de las 10 preguntas. DeepSeek respondió seis y GLM una. En tres la pantalla conservó el plan local al vencer el plazo. Desde el clic hasta la respuesta se midieron 6,612 s de mediana y 12,384 s de p90. Los 21 intentos costaron USD 0,010457636, incluidos cinco cargos conciliados con el registro de generaciones de OpenRouter. La captura del #102 muestra la hora 12:20 y el total de Bs 216,00. [Registro por pregunta](docs/evidence/copiloto-modelos.json) · [Capturas de fase 4B](docs/evidence/fase4b/)

**Impacto y viabilidad.** En Inteligencia, la pestaña Impacto recalcula el margen expuesto y recuperado, los faltantes y la caducidad simulados, las diferencias de inventario y la sensibilidad. El administrador puede registrar una medición humana del tiempo por pedido. En Uso del copiloto se ve el costo mensual estimado para uno o cinco locales. [Impacto y fórmulas](docs/IMPACTO.md) · [Costo de operar](docs/VIABILIDAD.md) · [Capturas de fase 4](docs/evidence/fase4/)

**Transacciones.** Las RPC de Postgres confirman el pedido y su consumo juntos, bloquean los insumos en orden y conservan el precio y costo históricos. Repetir una clave con el mismo pedido devuelve su identificador. La cancelación devuelve el consumo original. Realtime comunica cambios de versión y cada puesto vuelve a consultar su estado filtrado.

## Verificación y evidencias

```sh
npm test
npm run build
```

Las pruebas unitarias verifican la IA y los formatos sin acceder a Supabase. Las pruebas de integración y navegador siguientes **restauran la demo remota compartida al inicio y al final**. Eliminan los pedidos, compras, propuestas, mermas y cambios añadidos durante la jornada de demostración. Ejecútalas en serie cuando los demás puestos hayan terminado. Requieren las cuentas de demo, las dos variables públicas y acceso a **llajta-pass**.

```sh
npm run test:db
npx playwright install chromium
npm run test:ui
```

`test:db` cubre los saldos oficiales, permisos por rol, transacciones concurrentes, cancelación, reintentos idempotentes, recepción única y propuestas desactualizadas. `test:ui` sirve el build y opera los controles de caja, estaciones y administración con Playwright. También corta la red, recarga la PWA, encola una venta y comprueba su registro único al reconectar. `npm run test:offline` permite repetir solo ese último caso y también restaura la demo compartida.

Las [evidencias de fase 3](docs/evidence/fase3/) contienen las capturas del Plan del día, la comparación, la edición de supuestos, el conteo de carne y el Centro de mando. Las [evidencias de fase 2](docs/evidence/fase2/) conservan el inventario inicial y las pruebas de migración del backend.

La comprobación de rendimiento quedó sin avisos. El advisor de seguridad indica que la protección de contraseñas filtradas está desactivada. Supabase habilita esa opción desde el plan Pro. [Protección de contraseñas en Supabase](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)

## Desplegar un Preview en Vercel

Usa la raíz de este repositorio y el equipo **luis-rochas-projects-d45eb46b**. La configuración de `vercel.json` compila con `npm run build`, publica `web/dist/` y admite conexiones HTTPS y WebSocket con **llajta-pass**. La siguiente secuencia despliega en el entorno **Preview** desde una sesión con permisos en ese equipo.

```sh
npx vercel@latest login
npx vercel@latest link --scope luis-rochas-projects-d45eb46b
npx vercel@latest project inspect --scope luis-rochas-projects-d45eb46b
```

Vincula el proyecto de El Valle del equipo y verifica su nombre antes de continuar. Si hace falta crearlo para la primera vista previa, créalo allí con el directorio raíz `.`. Configura las dos variables públicas de la tabla anterior para el entorno Preview. Introduce los valores en los prompts de la CLI.

```sh
npx vercel@latest env add VITE_SUPABASE_URL --environment preview --scope luis-rochas-projects-d45eb46b
npx vercel@latest env add VITE_SUPABASE_PUBLISHABLE_KEY --environment preview --scope luis-rochas-projects-d45eb46b
npx vercel@latest deploy --environment=preview --scope luis-rochas-projects-d45eb46b
```

Si las variables ya existen, `vercel env update` permite actualizar sus valores antes de generar el nuevo Preview. El aprovisionamiento de Auth se realiza localmente. Abre la URL HTTPS que devuelve el despliegue, ingresa con el PIN del puesto y espera la primera sincronización. [Vercel Link](https://vercel.com/docs/cli/link) · [Variables de entorno](https://vercel.com/docs/cli/env) · [Vercel Deploy](https://vercel.com/docs/cli/deploy)

## Estructura y materiales del jurado

| Ruta | Contenido |
| --- | --- |
| `web/src/operations/`, `web/src/admin/` | Caja, comandas y administración |
| `web/src/data/` | Sesiones, RPC, estado, Realtime e IndexedDB |
| `web/src/ai/`, `web/src/i18n/` | Modelos locales, textos ES/EN, fechas y formatos |
| `supabase/migrations/` | Esquema, seed, reglas de negocio, RLS y RPC |
| `public/`, `scripts/prepare-web.mjs` | Presentación, referencia e iconos de la PWA |
| `tests/`, `scripts/` | Pruebas unitarias, de integración y de navegador |
| `docs/sources/`, `docs/evidence/` | Fuentes del reto y evidencias por fase |

La presentación y el paquete de referencia se abren desde **Demo del jurado**. Los archivos de la primera fase documentan el prototipo anterior. [Reglamento](docs/sources/reglamento.txt) · [Paquete oficial](docs/sources/datos-oficiales.txt) · [Declaración de uso de IA](docs/DECLARACION_IA.md) · [Viabilidad](docs/VIABILIDAD.md) · [PDF de la fase 1](output/pdf/El-Valle-presentacion.pdf) · [Video de fase 1](docs/evidence/El-Valle-demo.webm)

El jurado puede consultar también el historial del proyecto y la trazabilidad de los requisitos. [Repositorio público](https://github.com/luisrocha159/HackatonCBA) · [Análisis de requisitos](docs/REQUISITOS.md)
