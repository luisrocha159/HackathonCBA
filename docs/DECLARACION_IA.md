# Declaración de uso de inteligencia artificial

**Proyecto:** El Valle · Gestión inteligente para Silpanchería El Valle.

**Equipo y participantes:** completar por los participantes antes de entregar. Este documento describe el trabajo asistido observable y no atribuye aportaciones humanas sin confirmar.

## Herramientas y finalidades

Se utilizó **OpenAI Codex** como asistente para leer y analizar el PDF, consultar fuentes oficiales enlazadas, proponer arquitectura, generar y revisar código, desarrollar pruebas, crear ilustraciones SVG mediante código, elaborar documentación y apoyar la preparación del pitch. Se utilizó una segunda instancia de revisión de código como parte del proceso de verificación. Las capturas proceden de la aplicación ejecutada en el navegador.

El Plan del día combina Gamma–Poisson, compras newsvendor, escenarios con elasticidad y un detector robusto de discrepancias. Los cuatro módulos se ejecutan en TypeScript en el dispositivo. El copiloto usa OpenRouter desde una Edge Function de Supabase y se limita a redactar recomendaciones con referencias verificadas. El prompt que utiliza, las pruebas de rechazo y el uso real del proveedor están versionados. [Prompt](../supabase/functions/copiloto/prompt.ts) · [Pruebas del validador](../tests/copiloto.test.ts) · [Costos observados](evidence/copiloto-modelos.json)

Para la demo de fase 4B, la Edge consulta primero DeepSeek V4.1 Flash (razonamiento `none`) y usa GLM 5.3 Flash (`low`) de respaldo. En las diez preguntas fijas de fase 4, DeepSeek validó 8 con una latencia mediana de 1,692 s. GLM validó 4 con una mediana de 2,832 s. Las pruebas automatizadas miden conformidad con el contrato de hechos y aprobación. El dueño evalúa la pertinencia de las explicaciones antes de actuar. [Evidencia por pregunta e intento](evidence/copiloto-modelos.json)

## Aportaciones del equipo

En la revisión del paquete, Codex cotejó las siete tablas con los registros operativos, preparó las pruebas adicionales y automatizó la grabación del navegador con los datos del caso. El video muestra una ejecución del prototipo.

La solicitud inicial y el documento del desafío fueron proporcionados por el usuario. La implementación y sus decisiones técnicas se generaron con asistencia de Codex. Los participantes deben revisar, comprender y explicar las reglas de negocio, la arquitectura, las pruebas y las limitaciones antes de presentar el proyecto.

Registrar aquí, de forma veraz, nombres, pruebas realizadas personalmente, decisiones modificadas y componentes trabajados por cada integrante. No afirmar que código generado fue implementado manualmente.

## Datos y recursos

- Datos del reto aportados por la organización, con fuentes preservadas en `docs/sources/`.
- Menú, recetas, proveedores, inventario, ventas y mermas oficiales.
- Datos del laboratorio generados artificialmente con semilla `20261128`, señalados como sintéticos en interfaz y documentación.
- Ilustraciones vectoriales creadas para el proyecto; no son fotografías del restaurante.
- No se recopilaron datos de clientes, cuentas bancarias ni información personal. Mesas y pedidos usan identificadores operativos.

## Riesgos identificados y mitigación

| Riesgo | Medida |
| --- | --- |
| Código incorrecto generado por IA | Pruebas de dominio y HTTP, caso oficial y revisión en navegador |
| Confundir reglas con IA | Descuento de stock, cálculo de costos y estados identificados como deterministas |
| Inferencias con pocos datos | Tamaño de muestra y baja confianza visibles; no se afirma mejora real |
| Presentar un ensayo artificial como éxito real | Laboratorio separado, datos sintéticos etiquetados y métricas contextualizadas |
| Uso de datos futuros al evaluar | Corte temporal y entrenamiento sólo con observaciones anteriores |
| Compras innecesarias o caducidad | Aprobación humana con motivo; reserva y plazos declarados como supuestos |
| Propuesta antigua después de nuevos movimientos | Validación de stock, precio, compras pendientes y jornada antes de aprobar |
| Doble descuento o cobro | Idempotencia, transacciones y validación de estados |
| Uso indebido de perfiles | Supabase Auth, rol de personal verificado en Postgres, RLS y PIN de demo |

## Supervisión humana y límites

La propuesta no compra, paga ni contacta a proveedores. El administrador revisa y decide; la recepción de insumos requiere una segunda acción. Una predicción es una estimación, no una garantía. Los datos oficiales no permiten validar estadísticamente el comportamiento en varias semanas; se requiere un piloto real.

El equipo debe mantener un historial real de desarrollo y respetar los horarios del evento. No se han alterado fechas de commits ni inventado atribuciones o métricas de negocio.
