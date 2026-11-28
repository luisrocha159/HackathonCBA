# Declaración de uso de inteligencia artificial

**Proyecto:** El Valle · Gestión inteligente para Silpanchería El Valle.

**Equipo y participantes:** completar por los participantes antes de entregar. Este documento describe el trabajo asistido observable y no atribuye aportaciones humanas sin confirmar.

## Herramientas y finalidades

Se utilizó **OpenAI Codex** como asistente para leer y analizar el PDF, consultar fuentes oficiales enlazadas, proponer arquitectura, generar y revisar código, desarrollar pruebas, crear ilustraciones SVG mediante código, elaborar documentación y apoyar la preparación del pitch. Se utilizó una segunda instancia de revisión de código como parte del proceso de verificación. Las capturas proceden de la aplicación ejecutada en el navegador.

El software incorpora dos modelos estadísticos locales: Gamma-Poisson para aprendizaje de demanda y propuestas de compras, y regresión ridge para un laboratorio de evaluación. No se utiliza una API de modelos generativos en el funcionamiento del restaurante. No hay prompts de generación en producción ni consumo de tokens.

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
| Uso indebido de perfiles | Permisos en servidor, sesión HttpOnly y PIN configurables |

## Supervisión humana y límites

La propuesta no compra, paga ni contacta a proveedores. El administrador revisa y decide; la recepción de insumos requiere una segunda acción. Una predicción es una estimación, no una garantía. Los datos oficiales no permiten validar estadísticamente el comportamiento en varias semanas; se requiere un piloto real.

El equipo debe mantener un historial real de desarrollo y respetar los horarios del evento. No se han alterado fechas de commits ni inventado atribuciones o métricas de negocio.
