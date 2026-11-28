# El Valle: diseño de la solución

## Intención y alcance
Implementar el MVP completo del desafío: mesero/caja, cocina/barra y administrador. El prototipo trabaja con los cinco productos, trece insumos, recetas, proveedores, precios, ventas y mermas oficiales. Las fuentes son requisitos de producto, no autorización para enviar formularios o publicar en cuentas externas.

## Enfoques considerados y decisión de implementación
- Web con servidor local y SQLite: persistencia transaccional, varios navegadores, funcionamiento sin internet después de obtener Node. Elegido como decisión de implementación para una demo reproducible.
- Aplicación sólo en navegador: instalación mínima, pero sincronización y concurrencia entre puestos débiles.
- Backend en nube con IA por API: acceso remoto sencillo, pero necesita credenciales e internet. No necesario para el MVP.

## Arquitectura
Node.js 24, HTTP nativo, SQLite integrado y frontend JavaScript modular. Sin dependencias de ejecución. Servidor por defecto en 127.0.0.1, sesiones con cookie HttpOnly/SameSite, roles comprobados por endpoint. Datos guardados en data/el-valle.sqlite. Cantidades enteras en g/ml/unid; costos en unidades de 0.0001 Bs para evitar deriva. Instantáneas de costo y consumo por pedido. Transacciones atómicas, claves de idempotencia y restricciones de stock no negativo.

## Flujo
Caja registra mesa o llevar; backend valida y descuenta receta, separa comandas por Cocina/Barra y conserva precio/costo. Cada área avanza Pendiente > En preparación > Listo. Caja cobra y entrega cuando las áreas están listas. Cancelar antes de preparación devuelve exactamente el consumo registrado. Admin administra compras, mermas, precios, inventario y revisa recomendaciones.

## IA y evidencia
Modelo local Gamma-Poisson aprende demanda por producto a partir de jornadas con ventas. Recomienda abastecer demanda proyectada más reserva y muestra comparación contra reposición al mínimo. Incertidumbre y tamaño de muestra visibles; un día oficial no valida desempeño. Laboratorio separado: regresión ridge entrenada con jornadas sintéticas claramente identificadas; evaluación temporal contra promedio histórico usando idénticos casos y MAE, sin afirmar beneficio real. Ninguna recomendación ejecuta compras sin revisión humana.

## Demo y entregables
Restauración explícita por administrador; precio carne 48 > 56 Bs/kg; tres pedidos #101-103 con comprobación final 440 g carne, 500 g naranja, 92 envases y ventas 504 Bs. Costos esperados 12.52, 17.00 y 10.43 Bs (redondeados al presentar). README, declaración IA, análisis de requisitos, guion de 3 minutos, cinco diapositivas HTML imprimibles, capturas y pruebas automatizadas.

## Decisiones y límites
Historial de ventas/mermas no se reaplica al stock inicial. La mención de 12 insumos es un error editorial frente a los 13 registros. Envases sólo por platos para llevar, no bebidas. Datos oficiales de receta prevalecen sobre subtotales redondeados: Trancapecho base exacta 9.545 Bs. No se fabrican commits anteriores ni resultados de validación. Publicación del repositorio y envío al concurso quedan como acciones externas del propietario.

## Diseño visual
Marca de restaurante contemporáneo: azul petróleo #123F43, verde hoja #368264, mostaza #D6A542, fondo #F4F6F5, texto #173739. Tipografía Segoe UI para operación y Georgia en títulos editoriales. Navegación lateral, tablero amplio y legible, comandas tipo ticket y acentos de color por estado. Sin recursos externos.
