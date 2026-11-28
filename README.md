# El Valle · Gestión inteligente

Aplicación funcional para el reto **Hackathon Cochabamba 2026: Silpanchería El Valle**. Conecta pedidos, caja, cocina, barra, inventario, costos y compras. Los modelos de demanda se ejecutan localmente. El servidor y la base de datos funcionan sin internet.

## Iniciar en un minuto

Requisito: **Node.js 24 o superior**, con su módulo integrado `node:sqlite`. No necesitas Python, Docker, una base de datos externa, claves de IA ni instalar paquetes para ejecutar la aplicación.

Desde esta carpeta:

```powershell
npm start
```

Abre **http://127.0.0.1:3000**. En Windows también puedes hacer doble clic en `iniciar.cmd`. Mantén el servidor encendido mientras uses la aplicación. Para detenerlo: `Ctrl+C`.

| Perfil | PIN de demostración | Acceso |
| --- | --- | --- |
| Administrador | `1234` | Todos los módulos y demo |
| Mesero / Caja | `1111` | Pedidos, cobro y entrega |
| Cocina | `2222` | Comandas de platos |
| Barra | `3333` | Comandas de bebidas |

Estos accesos son públicos para el prototipo. Configura PIN propios antes de usarlo con datos reales. El servidor verifica los permisos; cambiar el menú del navegador no concede acceso.

## Ejecutar el escenario del jurado

1. Ingresa como administrador y abre **Demo del jurado**.
2. Si ya hiciste pruebas, pulsa **Restaurar escenario** y escribe `RESTAURAR`. Se eliminan sólo los movimientos de esta instancia y se carga el paquete oficial inicial.
3. Pulsa **Aplicar alza de la carne**: pasa de 48 a 56 Bs/kg.
4. Pulsa **Ingresar los tres pedidos**. El lote #101–103 se registra en una transacción; platos van a Cocina y bebidas a Barra.
5. Comprueba las existencias y abre **Costos y márgenes**.
6. En **Sugerencias de compra**, genera una propuesta y compárala con reponer al mínimo. Aprobar exige una justificación y crea una compra pendiente. **No** aumenta existencias ni envía mensajes al proveedor. Confirma la recepción desde Compras cuando corresponda.

| Resultado | Esperado |
| --- | ---: |
| Carne de res | 440 g |
| Naranja fresca | 500 g |
| Soda personal | 44 unid. |
| Envases disponibles | 92 unid. (8 consumidos) |
| Ventas confirmadas | 504,00 Bs |
| Costo actual del clásico | 12,52 Bs |
| Costo actual del especial | 17,00 Bs |
| Costo actual del trancapecho | 10,43 Bs |

Las ventas confirmadas incluyen pedidos pendientes de cobro. **Cobrado** es una métrica separada. Los márgenes son brutos de ingredientes y envases; no son utilidad neta y no incluyen salarios, alquiler, impuestos ni otros gastos.

## Trabajar sin internet

En la computadora que ejecuta El Valle, abre `http://127.0.0.1:3000`. Caja, cocina, inventario y sugerencias pueden trabajar sin salida a internet. Para varios puestos en Windows, cierra la instancia local si está abierta y ejecuta `iniciar-en-red.cmd` en el equipo que aloja la base. Desde la misma Wi-Fi o red cableada, abre la dirección que la consola muestra para esa red. Si Windows pide acceso de red, usa la red privada del restaurante. La conexión entre los puestos y ese equipo debe mantenerse disponible.

Si se pierde el servidor mientras la pantalla está abierta, un aviso indica cómo reconectar. Puedes seguir armando el pedido en la misma pestaña. Al volver la conexión, revisa el pedido y confírmalo. El navegador conserva el borrador durante las recargas de esa pestaña. En localhost o HTTPS, después de haber abierto la aplicación con el servidor disponible, también puede mostrar una página de recuperación si recargas mientras el servidor está apagado. Las ventas, cobros y movimientos requieren confirmación del servidor.

## Uso cotidiano

- **Pedidos y caja:** selecciona los cinco productos oficiales, cantidades y mesa o llevar. Confirma, registra pago recibido y entrega cuando ambas áreas estén listas. QR y tarjeta son registros de un cobro recibido; no integran una pasarela bancaria.
- **Cocina / Barra:** avance por área `Pendiente → En preparación → Listo`. Cambiar estado no vuelve a descontar inventario. Las pantallas consultan novedades cada tres segundos.
- **Cancelación:** sólo antes de preparar y cobrar. Devuelve exactamente los consumos guardados, una sola vez.
- **Inventario:** existencias, mínimos, proveedores y movimientos. Las mermas nuevas descuentan stock y conservan motivo y costo.
- **Costos:** desglose de recetas y cambios del proveedor en Bs/kg, Bs/litro o Bs/unidad. Las ventas anteriores conservan su precio y costo originales.
- **Compras:** órdenes manuales o aprobadas desde IA; la recepción suma existencias una sola vez. Las cantidades se ingresan en g, ml o unidades, según el insumo.
- **Cerrar jornada:** desde Inicio, con todos los pedidos terminados o cancelados. Avanza la fecha operativa, conserva el historial y permite que el modelo aprenda de las ventas entregadas del día anterior. El prototipo inicia el 28/11/2026 para reproducir el caso oficial.
- **Respaldo:** descarga el JSON de consulta desde Demo del jurado. Para recuperar íntegramente la instancia, detén el servidor y copia `data/el-valle.sqlite`; con el servidor detenido no quedan escrituras activas. El JSON exportado no es un importador automático ni sustituye la copia de SQLite.

## Qué usa IA

**Operación:** modelo local **Gamma-Poisson**. Por producto aprende una distribución de demanda a partir de jornadas históricas entregadas. Prior explícito `Gamma(1,1)`, posterior `Gamma(1 + unidades, 1 + jornadas)`. Se muestra la media, el número de observaciones y una advertencia de confianza. Para compras se utiliza una reserva predictiva aproximada, las recetas y el inventario, descontando órdenes pendientes.

**Alternativa tradicional:** `máximo(0, mínimo − existencia − compras pendientes)`, con exactamente el mismo stock y los mismos precios. La diferencia de cantidades es visible por insumo. Una propuesta que cambia por nuevos pedidos, precios, jornada o compras debe regenerarse antes de aprobarse.

**Límite real:** el paquete oficial sólo contiene **una jornada anterior de ventas** (#98–100). No permite afirmar que el modelo mejora compras o predice correctamente fines de semana. No se usan los pedidos futuros #101–103 para entrenar el pronóstico anterior ni se consideran jornadas sin registros como días de venta cero. Se recomienda recoger al menos cuatro semanas completas, incluyendo cierres sin ventas, y validar error, desperdicio y quiebres de stock antes de confiar en cantidades sugeridas.

**Laboratorio separado:** regresión ridge que aprende tendencia y estacionalidad sobre **84 jornadas sintéticas**, con semilla fija. Evalúa por origen móvil: 56 días iniciales y 28 días posteriores por cada uno de los cinco productos. Se compara contra promedio móvil de 7 días. Los 140 casos, coeficientes y resultados se guardan con `npm run evaluate`. El ensayo da MAE 1,3319 unidades para el modelo y 2,3827 para la referencia; estos resultados sintéticos no son evidencia de beneficios reales en El Valle. Ambos modelos funcionan sin APIs ni tokens.

Descontar recetas, calcular costos, enrutamiento, alertas y estados son reglas deterministas. Se identifican como tales.

## Verificación

```powershell
npm test
npm run check
npm run evaluate
```

`node:test` comprueba escenario oficial, validación, rollback, idempotencia, estados, cancelación, mermas, recepción, cierre de jornada, permisos por HTTP, concurrencia, protección de origen, datos privados, modelos y propuestas desactualizadas. `check` valida sintaxis de JavaScript y balance de llaves CSS; no sustituye pruebas visuales ni es un linter completo.

Las pruebas crean bases aisladas; no alteran los datos de tu aplicación. Evidencias visuales y resultado de IA están en [`docs/evidence`](docs/evidence). La revisión de escritorio y móvil utiliza el navegador, con flujos de usuario reales.

## Configuración

Variables opcionales leídas por el proceso. El archivo `.env.example` es una guía: el servidor **no** carga archivos `.env` automáticamente.

```powershell
$env:PORT = '3001'
$env:ADMIN_PIN = 'cambia-este-pin'
$env:CAJA_PIN = 'otro-pin'
$env:COCINA_PIN = 'otro-pin-para-cocina'
$env:BARRA_PIN = 'otro-pin-para-barra'
npm start
```

Para varios dispositivos en una red local de confianza, configura `$env:HOST = '0.0.0.0'`, permite el puerto elegido en el firewall y abre `http://IP-DEL-EQUIPO:3000` desde los otros dispositivos. Todos deben llegar al mismo servidor. No necesita internet, pero sí esa conexión local y el equipo anfitrión encendido. No se encolan escrituras si se pierde conexión al servidor para evitar ventas que no hayan reservado stock.

Para despliegue público se necesita un host Node 24 con **disco persistente**, HTTPS mediante proxy, PIN propios, `COOKIE_SECURE=1` y copias de seguridad. SQLite local no debe desplegarse en un sistema de archivos efímero ni compartirse entre múltiples servidores. El prototipo utiliza perfiles compartidos con PIN y sesiones en memoria de ocho horas; no sustituye un sistema de cuentas individuales para producción.

## Arquitectura

```text
public/                 Interfaz y presentación offline
server/http.js          Rutas HTTP, sesiones, validación de origen y permisos
server/store.js         Dominio y transacciones SQLite
server/seed.js          Datos oficiales y escenario de demostración
server/reference.js     Lectura de las tablas del documento oficial incluido en docs/sources/
server/intelligence.js  Gamma-Poisson, recomendaciones, ridge y evaluación
tests/                  Pruebas de dominio, IA y HTTP
scripts/                Verificación y evaluación reproducible
docs/                   Análisis, guía de defensa, fuentes y evidencias
data/el-valle.sqlite    Datos locales de ejecución (excluidos de Git)
```

Importes internos en diezmilésimas de boliviano y cantidades enteras normalizadas. `BEGIN IMMEDIATE` agrupa cada operación; restricciones evitan stock negativo. Una clave única identifica cada pedido y permite reintentar sin duplicar consumos. SQLite WAL conserva datos entre reinicios. Las sesiones se invalidan al reiniciar; los pedidos permanecen.

## Entregables y fuentes

- [Análisis y trazabilidad de requisitos](docs/REQUISITOS.md).
- En **Demo del jurado → Consultar paquete oficial** se pueden cotejar las siete tablas sin internet. **Ingresar los tres pedidos** reproduce la llegada a cocina y barra. **Ingresar con los estados del paquete** reproduce el corte publicado a las 12:15, 12:20 y 12:25. Cada modalidad aplica el consumo una sola vez.
- [Guion de 3 minutos y defensa técnica](docs/DEMO.md).
- [Declaración de uso de IA](docs/DECLARACION_IA.md).
- [Presentación de cinco diapositivas](http://127.0.0.1:3000/presentation.html), imprimible y disponible localmente en `public/presentation.html`.
- [Presentación PDF para respaldo](output/pdf/El-Valle-presentacion.pdf), cinco páginas verificadas.
- [Video de respaldo de la aplicación](docs/evidence/El-Valle-demo.webm), 48 segundos desde el cambio de precio hasta la revisión de la compra. Se puede reproducir sin internet.
- [Viabilidad y plan de adopción](docs/VIABILIDAD.md).
- [Datos oficiales](https://docs.google.com/document/d/101Ppich2-ihLZGy35lj7LO6UvwGwXWLHfP6CC2SGboU/edit) y [reglamento](https://docs.google.com/document/d/1bSqyQmUu3POTQRNZLrNkJIHCr6jijMFFxgH5A6tNgjU/edit), con copias textuales atribuidas en `docs/sources/`.

El jurado puede consultar el [repositorio público y su historial](https://github.com/luisrocha159/HackatonCBA), el [video de la demo](https://github.com/luisrocha159/HackatonCBA/blob/main/docs/evidence/El-Valle-demo.webm) y la [presentación en PDF](https://github.com/luisrocha159/HackatonCBA/blob/main/output/pdf/El-Valle-presentacion.pdf). Para completar la entrega, el equipo debe registrar sus nombres y aportaciones en la declaración de IA y enviar el formulario de la organización.
