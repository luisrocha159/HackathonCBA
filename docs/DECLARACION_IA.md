# Declaración de uso de inteligencia artificial

Proyecto **El Valle**, Hackathon Cochabamba 2026.

## 1. Herramientas utilizadas

El equipo trabajó con **OpenAI Codex** y **Claude Code con Claude Opus 5.5** durante el desarrollo. La aplicación utiliza **OpenRouter** con **DeepSeek V4.1 Flash** y **GLM 5.3 Flash** para el copiloto de administración.

## 2. Qué hizo cada herramienta

| Herramienta | Uso en el proyecto |
| --- | --- |
| OpenAI Codex | Implementación y revisión de código, pruebas reproducibles, documentación, capturas de navegador y trabajo de despliegue asistido con los MCP de Supabase y Vercel. |
| Claude Code con Claude Opus 5.5 | Análisis del reglamento y la rúbrica, plan por fases, redacción de las órdenes para Codex y revisión independiente de pruebas, código y evidencia de cada fase. |
| OpenRouter con DeepSeek y GLM | Redacción del copiloto en producción a partir de hechos identificados. Los saldos y costos proceden de Postgres. Los pronósticos y las propuestas se calculan en cuatro módulos locales. |

El repositorio conserva el prompt, las restricciones del proveedor, las preguntas de prueba y las respuestas de validación por intento. [Prompt del copiloto](../supabase/functions/copiloto/prompt.ts) · [Configuración](../supabase/functions/copiloto/provider.ts) · [Preguntas](../tests/fixtures/casos-ia/copiloto.json) · [Registro de evaluación](evidence/copiloto-modelos.json)

## 3. Decisiones y aportes humanos

El equipo eligió una PWA con Supabase y Vercel, y decidió reutilizar y limpiar el proyecto de demo **llajta-pass**. Una primera versión de un integrante fue reemplazada. El trabajo se organizó por fases, con revisión antes de cada push.

El equipo escogió los cuatro módulos de demanda, compras, precios y anomalías. Fijó un tope editable de Bs 2 por alza para cuidar la relación con el cliente. Para el copiloto, limitó el gasto con una clave de crédito acotado y una lista de dos modelos económicos. Tras el ensayo individual pasó a DeepSeek como primera opción. DeepSeek validó 8 de 10 respuestas y GLM, 4 de 10. [Supuestos editables](../web/src/ai/assumptions.json) · [Medición individual de fase 4](evidence/copiloto-modelos.json)

Cada integrante completa su fila con su nombre y su aportación real. Omitir las filas que no correspondan al equipo.

| Nombre del integrante | Decisión, diseño, implementación o prueba que realizó personalmente |
| --- | --- |
| [completar] | [completar] |
| [completar] | [completar] |
| [completar] | [completar] |

## 4. Riesgos y mitigaciones

| Riesgo | Medida adoptada |
| --- | --- |
| Cifras o referencias inventadas | La Edge verifica el rol y coteja hechos con el estado autorizado. El validador rechaza cifras o referencias ajenas. El plan local sigue visible si falla la respuesta remota. |
| Gasto inesperado | Dos modelos permitidos, precio máximo de USD 0,30/1,20 por millón de tokens de entrada/salida, 1.200 tokens de salida por intento, cupo horario y límite de crédito de la clave. |
| Privacidad | Se envían preguntas operativas y hechos del caso. La demo utiliza datos sin información personal de clientes. El proveedor debe aceptar retención cero (ZDR) y recolección desactivada. Los casos sintéticos se etiquetan y se publican por separado de los oficiales. |
| Pocos datos o supuestos inciertos | El administrador consulta el origen y la justificación de cada supuesto, puede editar su valor y examinar la sensibilidad. La evaluación usa cortes temporales e incluye las pérdidas frente a la regla tradicional. |
| Aplicación de una recomendación incorrecta | Una persona revisa la propuesta. Postgres valida su vigencia y registra la decisión en una transacción. Una compra aprobada queda pendiente de recepción. |
| Falta de internet | La PWA conserva la última vista autorizada. Caja encola pedidos con su clave, informa rechazos al reconectar y el plan local sigue disponible. Guardar y aprobar requieren conexión. |

[Fuentes del caso](sources/) · [Casos sintéticos](../tests/fixtures/casos-ia/) · [Pruebas de referencias y cifras](../tests/copiloto.test.ts)
