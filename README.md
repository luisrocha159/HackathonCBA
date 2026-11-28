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

**Reposición.** Gamma-Poisson aprende de las jornadas anteriores con pedidos entregados. La media posterior por producto es `(1 + unidades observadas) / (1 + jornadas observadas)`. Una reserva predictiva aproximada, las recetas y las compras en camino completan la sugerencia. La alternativa tradicional repone al mínimo con las mismas existencias. Para carne, el escenario oficial produce 2.970 g sugeridos frente a 1.060 g con la regla. Para naranja, 3.500 g frente a 1.500 g. Una sola jornada histórica da confianza baja.

**Validación humana.** El responsable justifica la aprobación o el rechazo. Al aprobar, la base contrasta el stock, los precios, la jornada y las compras pendientes con la instantánea de la propuesta. Si cambiaron, pide regenerarla.

**Laboratorio.** La regresión ridge y el promedio móvil de siete días se comparan en 140 casos sintéticos. Se empieza con 56 jornadas de entrenamiento y se evalúan las 28 siguientes para cada producto. El MAE es 1,332 unidades para ridge y 2,383 para el promedio. La evaluación de beneficios para el restaurante requiere ventas reales adicionales.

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

El guion escribe `centro-de-mando.png`, `sin-conexion.png`, `cola-pendiente.png` y, tras una ejecución completa aprobada, `verificacion-ui.json`. El informe de Supabase registra las siete migraciones, las 17 RPC, los permisos y el resultado de los advisors. En la misma carpeta se conservan el inventario anterior y el estado inmediatamente posterior a la limpieza del proyecto. [Evidencias de fase 2](docs/evidence/fase2/)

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
