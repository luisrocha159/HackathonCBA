# Impacto en Silpanchería El Valle

Para la jornada oficial del 28 de noviembre a las 12:25 de Bolivia, el modelo proyecta **Bs 781,29 de margen mensual en riesgo** si se mantiene el precio de los tres platos después del alza de la carne. Con un aumento máximo de Bs 2 y una elasticidad supuesta de −1,35, el ajuste recuperaría **Bs 336,96 al mes**. La regla tradicional produciría Bs 6,67 más de ganancia bruta en la próxima jornada bajo esa misma elasticidad. Estas estimaciones requieren validación con ventas posteriores a una decisión del dueño. [Resultados reproducibles](evidence/evaluacion-ia.json)

El caso del reto comprende un restaurante de Cochabamba con tres platos, dos bebidas, atención en mesa y pedidos para llevar. La evidencia oficial incluye recetas, costos y una muestra de pedidos en hora pico. El desafío local es sostener el servicio y decidir qué hacer con los precios cuando cambia el costo de un ingrediente compartido. [Paquete oficial](sources/datos-oficiales.txt) · [Reglamento y criterio C](sources/reglamento.txt)

## Precios y margen

**Datos.** La carne pasa de Bs 48 a Bs 56 por kg. Cada clásico usa 140 g, cada especial 200 g y cada trancapecho 110 g. Las recetas encarecen Bs 1,12, Bs 1,60 y Bs 0,88 por plato. La aplicación usa el costo exacto de Postgres, incluido el paso de Bs 9,545 a Bs 10,425 del trancapecho. [Datos y recetas](sources/datos-oficiales.txt)

**Supuestos.** Se repite la demanda de la próxima jornada durante 24 jornadas al mes. Una variación del precio transforma las unidades esperadas mediante `Q₁ = Q₀ × (P₁ / P₀)^elasticidad`. La elasticidad central es −1,35 y el intervalo de evaluación es de −2,40 a −0,50. El dueño puede editar el tope de Bs 2 con la justificación «subidas graduales para no afectar la fidelidad de los clientes; editable por el dueño». [Tabla de supuestos](../web/src/ai/assumptions.json)

| Plato | Precio vigente → propuesto | Sin tope, mismos saltos de Bs 1 | Precio tradicional | Margen base | Margen al precio propuesto | Margen tradicional |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Clásico | Bs 28 → 30 | Bs 48 | Bs 31 | 59,3 % | 58,3 % | 59,6 % |
| Especial | Bs 35 → 37 | Bs 66 | Bs 39 | 56,0 % | 54,1 % | 56,4 % |
| Trancapecho | Bs 22 → 24 | Bs 40 | Bs 25 | 56,6 % | 56,6 % | 58,3 % |

El tope define las tres recomendaciones. El óptimo sin tope es una extrapolación de la curva a precios que el caso nunca observó. Para elasticidades de −1 a 0, la ganancia de esa curva carece de un máximo finito. En la tarjeta se identifican ambos casos. [Cálculo de precios](../web/src/ai/prices.ts)

**Proyección de margen.** El margen en riesgo es `(costo vigente − costo base) × Q₀ × jornadas`. El recuperado es `[(P₁ − costo vigente) × Q₁ − (P₀ − costo vigente) × Q₀] × jornadas`. El ajuste contempla que se venderían menos platos al subir el precio. Los totales se calculan antes de redondear. [Cálculo de impacto](../web/src/ai/impact.ts)

| Plato | Unidades/jornada al precio vigente | Unidades/jornada al sugerido | Margen en riesgo/mes | Recuperado/mes |
| --- | ---: | ---: | ---: | ---: |
| Clásico | 14,84 | 13,52 | Bs 398,84 | Bs 158,62 |
| Especial | 4,45 | 4,13 | Bs 170,93 | Bs 59,24 |
| Trancapecho | 10,02 | 8,91 | Bs 211,53 | Bs 119,10 |
| **Total** | | | **Bs 781,29** | **Bs 336,96** |

| Elasticidad supuesta | Ganancia IA por jornada | Ganancia tradicional | IA menos tradicional |
| --- | ---: | ---: | ---: |
| −2,40 | Bs 408,0312 | Bs 397,7114 | +Bs 10,3198 |
| −1,35 | Bs 439,7804 | Bs 446,4539 | −Bs 6,6734 |
| −0,50 | Bs 467,3270 | Bs 490,3036 | −Bs 22,9766 |

## Faltantes, caducidad y conteos

**Simulación sintética de compras.** Ambas políticas enfrentan los mismos pedidos y fechas de entrega, con semilla 20261128 y 28 jornadas simuladas. Se valora cada venta perdida al margen de contribución del producto y cada lote vencido a su costo. La diferencia mensual es `(tradicional − IA) × 24 / 28`. La pestaña recalcula las dos políticas con los supuestos vigentes. [Serie de pedidos](../tests/fixtures/casos-ia/demanda.json) · [Protocolo de compras](../tests/fixtures/casos-ia/compras.json)

| Medida | Tradicional en 28 jornadas | IA en 28 jornadas | Diferencia en 24 jornadas |
| --- | ---: | ---: | ---: |
| Platos sin servir | 638 | 219 | 359,14 platos |
| Margen perdido por faltantes de platos y bebidas | Bs 11.514,035 | Bs 3.146,020 | Bs 7.172,58 |
| Pérdida por caducidad | Bs 315,68 | Bs 45,60 | Bs 231,50 |

**Conteo.** La pantalla toma el último conteo físico vigente de la jornada y su costo registrado. En ausencia de un conteo muestra el caso sintético marcado como tal. En ese caso, 440 g teóricos frente a 300 g físicos producen `140 g × Bs 0,056/g = Bs 7,84`. Con una frecuencia supuesta de dos diferencias similares al mes, el valor investigable es **Bs 15,68 al mes**. Una diferencia dentro de la tolerancia aporta cero a la proyección de alertas. Confirmar la causa y registrar su corrección permite investigar cuánto se recupera realmente. [Caso de conteo](../tests/fixtures/casos-ia/anomalias.json)

El **total mensual proyectado de Bs 568,46** suma Bs 336,96 de recuperación por precio y Bs 231,50 de menor caducidad. El margen por faltantes se presenta aparte porque precios y faltantes dependen de las mismas ventas y se evaluaron en escenarios distintos. El inventario cuantifica valor por investigar. El tiempo se mide en segundos. La validación conjunta de precios y disponibilidad requiere observar ambos en el mismo piloto.

## Sensibilidad y piloto

Cada fila cambia un supuesto de forma independiente y mantiene el corte de las 12:25. Las variaciones de elasticidad se aplican a su magnitud. El precio siempre avanza en saltos de Bs 1. Con un límite simulado de Bs 1,50 solo cabe un salto y con Bs 2,50 caben dos. En la aplicación también se exploran la demanda base, el perfil horario, el plazo por proveedor y la vida útil por insumo. [Resultados sin redondear](evidence/evaluacion-ia.json)

| Supuesto | Vigente | Total con −25 % | Total con +25 % |
| --- | ---: | ---: | ---: |
| Jornadas por mes | 24 | Bs 426,34 | Bs 710,57 |
| Tope comercial | Bs 2 | Bs 411,47 | Bs 568,46 |
| Elasticidad central | −1,35 | Bs 826,05 | Bs 317,14 |
| Venta base del clásico en jornada laborable | 14 platos | Bs 539,67 | Bs 596,22 |
| Diferencias similares por mes | 2 | Bs 568,46 | Bs 568,46 |
| Hipótesis de registro | 60 s/pedido | Bs 568,46 | Bs 568,46 |

**Medición de tiempo pendiente.** El objetivo inicial de 60 s por pedido es editable. En caja, una persona cronometra desde que empieza a ingresar el pedido hasta la confirmación. Administración carga los segundos observados en **Inteligencia → Impacto → Registrar medición**. La pantalla muestra fecha, hora y diferencia frente a la hipótesis. Para estimar ahorro de tiempo habría que repetir pedidos comparables con el procedimiento anterior, conservando las mediciones de ambos métodos.

La pestaña usa el estado del restaurante al abrirla. Para reproducir el corte documentado se ejecuta `npm run evaluate` desde la raíz. Los campos `priceCases` e `impact` de la evidencia conservan los resultados y el corte usados. [Evidencia de evaluación](evidence/evaluacion-ia.json)
