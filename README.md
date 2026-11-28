# El Valle · Silpanchería Cochabambina

[Abrir la aplicación](https://el-valle-cba.vercel.app) · [Código de la aplicación](web/)

[Créditos de las fotos de la carta](docs/CREDITOS_IMAGENES.md)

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

1. Justo antes de presentar, sincroniza las cajas, ejecuta `npm run restaurar` y confirma con `RESTAURAR`. Comprueba que la jornada del 28/11/2026 muestre Bs 0 en ventas.
2. En Administración abre **Costos y márgenes → Actualizar precio de insumo**. Selecciona carne de res y registra **Bs 56 por kg**. Abre **Centro de mando** en la laptop del proyector.
3. En otra laptop, inicia **Caja** y toma los tres pedidos. Usa las teclas **1–5** para añadir Silpancho Clásico, Silpancho Especial, Trancapecho, jugo y soda, respectivamente.

   | Pedido | Modalidad | Productos | Total |
   | --- | --- | --- | ---: |
   | #101 | Mesa 3 | 6 clásicos y 4 jugos | Bs 208 |
   | #102 | Para llevar | 4 clásicos, 4 trancapechos y 2 sodas | Bs 216 |
   | #103 | Mesa 1 | 2 trancapechos, 2 jugos y 2 sodas | Bs 80 |

4. En **Cocina** y **Barra**, inicia las comandas del #102 y marca listas las del #103 tras iniciarlas. Deja el #101 pendiente. En **Centro de mando**, señala el recorrido del #103 y su descuento de stock.
5. Coteja **Bs 504 en ventas, 440 g de carne, 500 g de naranja, 44 sodas y 92 envases**. En **Costos y márgenes**, comprueba Bs 12,52 / 17,00 / 10,43 de costo y 55,3 / 51,4 / 52,6 % de margen para clásico, especial y trancapecho. Abre **Inteligencia → Plan del día** y pregunta a Chefcito por el #103. [Guion de tres minutos y plan de respaldo](docs/DEMO.md)

## Mantenimiento

Ejecuta `npm run restaurar` desde la raíz cuando los puestos estén libres y sus colas estén sincronizadas. El comando verifica que `.env.local` apunte a **llajta-pass** (`mwubilvziwyuvlnpvred`) y pide escribir `RESTAURAR` antes de reiniciar la jornada compartida. Al terminar comprueba Bs 0 en ventas, el precio inicial de la carne y los 13 saldos del paquete. El mismo comando se usa después del ensayo.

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

La organización suministró menú, recetas, proveedores, precios, stock, pedidos y mermas. Las jornadas de simulación y los casos de anomalía están identificados como sintéticos. El prompt, los límites del proveedor y las preguntas de evaluación se conservan junto al código. [Paquete oficial en PDF](docs/sources/paquete-datos-hackathon-cochabamba.pdf) · [Transcripción del paquete](docs/sources/datos-oficiales.txt) · [Reglamento](docs/sources/reglamento.txt) · [Casos y preguntas](tests/fixtures/casos-ia/) · [Prompt del copiloto](supabase/functions/copiloto/prompt.ts) · [Configuración](supabase/functions/copiloto/provider.ts)

## Estructura

| Ruta | Contenido |
| --- | --- |
| `web/src/` | Puestos, administración, modelos locales, comunicaciones y textos ES/EN |
| `supabase/` | Migraciones, permisos, transacciones y copiloto |
| `tests/`, `scripts/` | Casos, pruebas, evaluación y aprovisionamiento |
| `public/`, `output/pdf/` | Presentación HTML, referencia y PDF para proyección |
| `docs/` | Guion, arquitectura, fuentes, declaración y evidencia |
