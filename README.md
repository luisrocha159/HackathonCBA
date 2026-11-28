# El Valle · Silpanchería Cochabambina

[Abrir la aplicación](https://el-valle-cba.vercel.app) · [Código de la aplicación](web/)

| Entregable | Ver en el dominio de la demo | Copia en el repositorio |
| --- | --- | --- |
| Presentación | [Abrir PDF](https://el-valle-cba.vercel.app/entregables/El-Valle-presentacion.pdf) | [PDF](output/pdf/El-Valle-presentacion.pdf) |
| Video de respaldo | [Ver MP4](https://el-valle-cba.vercel.app/entregables/El-Valle-demo.mp4) · [Ver WebM](https://el-valle-cba.vercel.app/entregables/El-Valle-demo.webm) | [MP4](docs/evidence/El-Valle-demo.mp4) · [WebM](docs/evidence/El-Valle-demo.webm) |
| Declaración de IA | [Abrir declaración](https://el-valle-cba.vercel.app/entregables/DECLARACION_IA.md) | [Markdown](docs/DECLARACION_IA.md) |

**PIN públicos de la demo** · Administración `1234` · Mesero / Caja `1111` · Cocina `2222` · Barra `3333`

## Problema

En hora pico, caja toma pedidos para mesa y para llevar mientras cocina y barra preparan partes de la misma venta. Cuando sube la carne, el dueño necesita saber cuántos platos puede servir y cuánto margen le queda en cada uno.

## Solución

Al confirmar un pedido, El Valle envía las comandas y descuenta los ingredientes según la receta. Administración ve los saldos, compara precios y revisa las propuestas de compra. Si se corta internet, caja conserva los pedidos en el dispositivo hasta que Postgres pueda confirmarlos.

## Usuario objetivo

El dueño de una silpanchería de Cochabamba y sus equipos de caja, cocina y barra. Cada puesto accede a la información que necesita para atender el servicio.

## Tecnologías

PWA bilingüe ES/EN con React, TypeScript, Vite e IndexedDB. Vercel sirve la aplicación. Supabase proporciona Auth, Postgres, Realtime y una Edge Function que consulta OpenRouter para redactar explicaciones. [Arquitectura y permisos](docs/ARQUITECTURA.md)

## Instalación

Con Node.js 24 o superior, ejecuta `npm install` desde la raíz. Copia [.env.example](.env.example) a `.env.local` y completa `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` con los valores públicos de la demo Supabase **llajta-pass**. El primer ingreso necesita conexión.

## Ejecución

Ejecuta `npm run dev` y abre la dirección que muestra Vite. Para probar la PWA instalable y el modo sin conexión, ejecuta `npm run build` y después `npm start`. [Abrir el build local](http://127.0.0.1:3000)

## Cómo probar la demo

1. Entra en **Administración → Demo del jurado** con el PIN `1234`. Empieza en la jornada restaurada del 28/11/2026.
2. Pulsa **Aplicar alza de la carne** y luego **Cargar solo #101 y #102**. Abre **Centro de mando** en la laptop. Desde caja en el celular, confirma el #103 para mesa 1 con dos trancapechos, dos jugos y dos sodas por Bs 80. Sigue las comandas en la laptop.
3. Comprueba **Bs 504,00 en ventas, 440 g de carne, 500 g de naranja, 44 sodas y 92 envases**. En **Costos y márgenes**, el clásico cuesta Bs 12,52 y rinde 55,3 %.
4. Abre **Inteligencia → Plan del día**. Pregunta por un pedido, compara una sugerencia con la regla tradicional y revisa qué tendría que aprobar el dueño. Al terminar y con las cajas sincronizadas, restaura el escenario compartido desde **Demo del jurado**. [Guion de tres minutos y plan de respaldo](docs/DEMO.md)

## IA y evaluación

| Métrica y origen de los casos | Modelo local | Regla tradicional |
| --- | ---: | ---: |
| Demanda, error absoluto medio en 280 pronósticos sintéticos | 3,03 unidades | 4,94 unidades |
| Compras, platos sin servir en 28 jornadas sintéticas | 219 | 638 |
| Precios, ganancia esperada de tres platos oficiales con elasticidad supuesta de −1,35 | **Bs 439,78** | **Bs 446,45** |
| Anomalías, aciertos entre 9 anomalías de 20 casos sintéticos | 6 de 9 | 4 de 9 |

En precios, la propuesta con tope de Bs 2 pierde Bs 6,67 por jornada frente a conservar el margen base. En anomalías, ambos métodos dieron dos falsas alarmas. La muestra oficial del 27/11 solo cubre tres pedidos entre las 13:10 y las 13:40. La tabla usa la serie sintética para comparar demanda. Reproduce los resultados con `npm run evaluate` y las pruebas locales con `npm test`. [Evaluación por caso](docs/evidence/evaluacion-ia.json) · [Ensayos del copiloto](docs/evidence/copiloto-modelos.json)

**Copiloto.** La Edge desplegada, probada desde el navegador local en fase 5, validó 10/10 consultas, nueve con DeepSeek y una con GLM. Tres pasaron al primer intento. Hubo ocho intentos rechazados en total. La mediana desde el navegador fue 6,609 s y el percentil 90 fue 11,399 s. El ensayo completo costó USD 0,008960211. La respuesta a la pregunta en inglés sobre el #103 mezcló idiomas, aunque citó los productos y las cantidades correctos. [Resultados por pregunta y por intento](docs/evidence/copiloto-modelos.json)

## Impacto y costos

Para un local, el presupuesto comercial es **USD 45,20 al mes** bajo el supuesto de cinco consultas remotas diarias. Con 24 jornadas y la elasticidad central, la propuesta de precios recuperaría **Bs 336,96 de margen mensual** frente a mantener los precios después del alza. La validación de ese beneficio con ventas reales queda pendiente. [Impacto, fórmulas y sensibilidad](docs/IMPACTO.md) · [Costos, condiciones y mantenimiento](docs/VIABILIDAD.md)

## Datos y prompts utilizados

La organización suministró menú, recetas, proveedores, precios, stock, pedidos y mermas. Las jornadas de simulación y los casos de anomalía están identificados como sintéticos. El prompt, los límites del proveedor y las preguntas de evaluación se conservan junto al código. [Paquete oficial](docs/sources/datos-oficiales.txt) · [Reglamento](docs/sources/reglamento.txt) · [Casos y preguntas](tests/fixtures/casos-ia/) · [Prompt del copiloto](supabase/functions/copiloto/prompt.ts) · [Configuración](supabase/functions/copiloto/provider.ts)

## Estructura

| Ruta | Contenido |
| --- | --- |
| `web/src/` | Puestos, administración, modelos locales, comunicaciones y textos ES/EN |
| `supabase/` | Migraciones, permisos, transacciones y copiloto |
| `tests/`, `scripts/` | Casos, pruebas, evaluación y aprovisionamiento |
| `public/`, `output/pdf/` | Presentación HTML, referencia y PDF para proyección |
| `docs/` | Guion, arquitectura, fuentes, declaración y evidencia |
