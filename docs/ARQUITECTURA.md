# Arquitectura de El Valle

## Del pedido a la comanda

La PWA de Vercel identifica al puesto con Supabase Auth. Caja cotiza los productos y confirma el pedido mediante una RPC. Postgres bloquea los insumos en orden, comprueba la disponibilidad, guarda el precio y costo exactos de ese instante, descuenta las recetas y crea las comandas en una sola transacción. Cada reenvío lleva la misma clave de idempotencia. Reutilizarla para otro contenido produce un rechazo. Cancelar devuelve exactamente el consumo guardado. [RPC y esquema](../supabase/migrations/) · [Cliente tipado](../web/src/data/)

| Puesto | Lectura y operación |
| --- | --- |
| Caja | Carta, pedidos, seguimiento, cobro y entrega |
| Cocina | Platos de sus comandas y transiciones de preparación |
| Barra | Bebidas de sus comandas y transiciones de preparación |
| Administración | Inventario, costos, órdenes, compras, mermas, supuestos y revisión de propuestas |

Las tablas de dominio usan RLS. Las funciones comprueban `auth.uid()` y el rol en `personal`, con permisos de ejecución restringidos y `search_path` vacío en las funciones privilegiadas. Realtime publica el número de versión. Cada puesto solicita su propia vista mediante `obtener_estado`. Para probar sesiones simultáneas en la misma computadora, abre perfiles de navegador independientes.

## La jornada de referencia

El 28/11/2026, hora de Bolivia, el proveedor pasa la carne de Bs 48,00 a Bs 56,00/kg. Los pedidos 101–103 suman Bs 504,00. El pedido para llevar consume ocho envases, uno por plato. Los saldos posteriores son 440 g de carne, 500 g de naranja, 44 sodas y 92 envases. Los tres pedidos y las seis mermas del historial previo ya están incluidos en los saldos iniciales. El importe vendido y los cobros recibidos se registran por separado. [Paquete oficial](sources/datos-oficiales.txt)

| Plato | Costo tras el alza | Margen base | Margen actual | Cambio |
| --- | ---: | ---: | ---: | ---: |
| Clásico | Bs 12,52 | 59,3 % | 55,3 % | −4,0 pp |
| Especial | Bs 17,00 | 56,0 % | 51,4 % | −4,6 pp |
| Trancapecho | Bs 10,43 | 56,6 % | 52,6 % | −4,0 pp |

El costo exacto del trancapecho pasa de Bs 9,545 a Bs 10,425. Postgres calcula antes de redondear. La aplicación formatea cantidades, importes y horarios en español o inglés.

## La PWA sin conexión

Después del primer ingreso en línea, el service worker conserva los recursos y la aplicación guarda la última vista autorizada por cuenta y dispositivo en IndexedDB. Caja puede encolar pedidos, incluso si se recarga la página. Al recuperar la red, los envía en orden con sus claves originales. El número definitivo y las comandas se generan al confirmar en Postgres. Ante un rechazo, caja ve el motivo y puede reintentar o descartar la entrada. Cocina y barra consultan la copia con su hora de sincronización. Los modelos y el plan local pueden seguir calculándose. Guardar o aprobar una propuesta requiere conexión. El operador elige cuándo aplicar una actualización de la PWA. [Cola y persistencia](../web/src/data/) · [Configuración PWA](../web/vite.config.ts)

## Cálculo local y revisión

| Módulo | Cálculo en el navegador | Comparación |
| --- | --- | --- |
| Demanda | Gamma–Poisson por producto, cierres y fracción transcurrida de hoy. Media e intervalo predictivo P10–P90. | Ventas de la jornada anterior. El paquete oficial solo aporta una muestra de esa jornada. |
| Compras | Consumo proyectado por receta y cuantil *newsvendor*, con costo de faltante, vida útil y pedidos en camino. | Reponer hasta el mínimo. |
| Precios | Ganancia esperada a distintos precios, con costo exacto, elasticidad y tope de alza. | Recuperar el porcentaje de margen base. |
| Anomalías | Mediana, desviación absoluta mediana y tolerancia del conteo o la merma. | Desviación superior al 10 %. |

Administración puede editar los supuestos con unidad, origen y justificación y estudiar la sensibilidad antes de guardar. La aprobación se registra con motivo. Postgres comprueba la vigencia de la propuesta. Una compra aprobada queda pendiente hasta su recepción, que solo suma las existencias una vez. Los precios aprobados rigen para pedidos futuros y los ajustes de inventario dejan un movimiento auditable. [Modelos](../web/src/ai/) · [Supuestos](../web/src/ai/assumptions.json) · [Protocolo y casos](../tests/fixtures/casos-ia/)

## Copiloto

La función verifica el JWT y el rol de administración, consulta el estado autorizado y coteja los importes, stock y márgenes. OpenRouter recibe la pregunta y hechos con referencias permitidas. La respuesta solo reemplaza al plan local visible desde el envío si pasa la validación de esquema, referencias y cifras. El navegador inserta los valores verificados. Se registran modelo, causa, latencia, uso de tokens y costo comunicado por intento. [Contrato](../supabase/functions/copiloto/contract.ts) · [Prompt](../supabase/functions/copiloto/prompt.ts)

La Edge intenta primero `deepseek/deepseek-v4.1-flash` con razonamiento `none`, y después `z-ai/glm-5.3-flash` con `low`. Envía un modelo por intento. Cuando hay un rechazo corregible, el reintento identifica la referencia o cifra rechazada y enumera las referencias válidas. La Edge dispone de 20 s en total y reserva al menos 7 s para GLM. El navegador permite hasta 22 s. Cada intento admite como máximo 1.200 tokens de salida, con topes de USD 0,30/1,20 por millón de tokens de entrada/salida. Se exigen rutas con ZDR y sin recolección, y la clave tiene límite de crédito. Los identificadores ajenos a la lista se registran como errores. El cupo es de 20 consultas por administrador y hora. [Política del proveedor](../supabase/functions/copiloto/provider.ts) · [Evidencia por intento](evidence/copiloto-modelos.json)

La fase 4 comparó cada modelo por separado sobre diez preguntas. DeepSeek logró 8/10 y mediana de 1,692 s frente a 4/10 y 2,832 s de GLM. En fase 4B la ruta combinada validó 7/10 con el plazo histórico de 12 s, por USD 0,010457636 en total. En fase 5 la ruta combinada validó 10/10 por USD 0,008960211 en total. La mediana desde el navegador fue 6,609 s y el p90, 11,399 s. Los tres ensayos conservan sus registros independientes y distinguen el plan local de una respuesta remota validada.

## Instalación y configuración

La aplicación publicada utiliza exclusivamente el proyecto de demostración **llajta-pass**, referencia `mwubilvziwyuvlnpvred`. Las dos variables `VITE_` son públicas, se incorporan al build y requieren recompilar cuando cambian. [Instalación del frontend](../README.md#instalación) · [Configuración Vercel](../vercel.json)

| Variable | Dónde se configura | Uso |
| --- | --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Vite local o Vercel en el entorno correspondiente | Cliente público del proyecto y RPC |
| `SUPABASE_SECRET_KEY` | Equipo local que aprovisiona las cuentas | `npm run usuarios`, fuera de Git y del frontend |
| `OPENROUTER_API_KEY`, `COPILOT_ORIGIN` | Secretos de Supabase Edge | Proveedor y origen exacto `https://el-valle-cba.vercel.app` |

Para preparar un entorno autorizado, coteja primero el proyecto y las migraciones. El seed y las reglas se mantienen en migraciones versionadas.

```sh
npx supabase link --project-ref mwubilvziwyuvlnpvred
npx supabase migration list --remote
npx supabase db push --dry-run
```

Si corresponde aplicar los cambios comprobados, `npx supabase db push` usa el proyecto vinculado. Con el esquema disponible, `npm run usuarios` crea los puestos ausentes y vincula cada cuenta con su rol. Una instalación que apunta a la demo ya aprovisionada solo necesita las dos variables públicas. [Aprovisionamiento de los puestos](../scripts/supabase-usuarios.mjs)

## Verificación y operación

- `npm test` comprueba los modelos, el validador y los formatos. `npm run evaluate` regenera el informe con la semilla y los casos versionados. `npm run build` comprueba TypeScript y genera `web/dist/`.
- `npm run test:db`, `npm run test:ui` y `npm run test:offline` **restauran la demo remota compartida**. Coordina una ventana, sincroniza primero las colas y ejecútalos en serie. Cubren permisos, concurrencia, reintentos, saldos, transiciones, modo sin conexión y recepción única. Para el recorrido de navegador, instala Chrome o Chromium de Playwright y sirve el build.
- `npm run evaluate:copiloto` consume crédito de OpenRouter y restaura el escenario. El ensayo de fase 5 usa las diez preguntas del corte oficial a las 12:25, seis ES y cuatro EN, con presupuesto inferior a USD 0,02. [Script de medición](../scripts/evaluate-copilot.mjs)
- La publicación se compila desde la raíz. Vercel sirve `web/dist/` con su CSP y la PWA. Para una nueva publicación o Preview, verifica proyecto, equipo y entorno antes de configurar las dos variables públicas. [Costos, respaldo y responsables del piloto](VIABILIDAD.md)
