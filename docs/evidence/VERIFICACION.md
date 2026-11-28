# Verificación de El Valle

| Comprobación | Evidencia |
| --- | --- |
| Pronósticos, compras, precios y anomalías | [IA frente a la regla tradicional](evaluacion-ia.json) |
| Diez preguntas fijas del copiloto, con costos e intentos | [Mediciones por fase](copiloto-modelos.json) |
| Plan local inmediato, cuatro puestos y cola persistente de caja | [Fase 5](fase5/verificacion-ui.json) · [Fase 6](fase6/verificacion-ui.json) |
| Acceso público, operación y modo sin conexión en el dominio del jurado | [Pruebas de producción](produccion/verificacion.json) |
| Descarga pública del PDF, el video y la declaración, con su tamaño y SHA-256 | [Cotejo de fase 5](produccion/publicacion.json) |
| Pedido #103 desde caja móvil, comandas, márgenes, CORS y navegación con el service worker activo | [Prueba de fase 6 en producción](fase6/produccion/verificacion.json) |
| Contenido de los archivos publicados frente a sus originales en Git | [Archivos y SHA-256 de fase 6](fase6/produccion/archivos-publicados.json) |
| Grabación del pitch de fase 5 en producción | [WebM](El-Valle-demo.webm) · [MP4](El-Valle-demo.mp4) |

Los ensayos de la base reproducen los pedidos oficiales 101–103, comprueban el descuento de existencias, el costo de los platos y los márgenes. Tanto las pruebas de la base como las de navegador restauran la demo compartida al terminar. [Guion de la demo](../DEMO.md)
