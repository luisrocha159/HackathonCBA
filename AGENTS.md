# El Valle · Reglas del proyecto

- Trabajar en la rama acordada, con un commit pequeño en español por hito y estilo Conventional Commits. No cambiar la configuración de Git, reescribir el historial ni hacer push sin autorización.
- Leer el reglamento y los datos oficiales de docs/sources antes de cambiar el dominio. Mantener el contrato por rol y la revisión humana de las propuestas. Incorporar módulos nuevos de IA solo en la fase que los solicite.
- Conservar los cálculos deterministas y las pruebas existentes. Tras aplicar el alza e ingresar los pedidos 101–103 deben quedar carne 440 g, naranja 500 g, soda 44 unidades, envases 92 unidades y ventas Bs 504,00. Clásico, especial y trancapecho cuestan Bs 12,52, Bs 17,00 y Bs 10,43 y rinden márgenes de 55,3 %, 51,4 % y 52,6 %.
- Empaquetar fuentes e iconos localmente. Después de instalar y compilar, la demo debe funcionar sin internet. Usar SVG propios y evitar datos personales.
- Mantener componentes cortos, tipos comprensibles, textos ES/EN, objetivos táctiles de 44 px y navegación accesible. Usar America/La_Paz para fechas y respetar la jornada operativa.
- PIN públicos de demostración: admin 1234, caja 1111, cocina 2222 y barra 3333.
- Usar Node 24+. Ejecutar npm install para instalar, npm run dev para desarrollar, npm run build para compilar web/dist, npm start para servir la demo y npm test para probar.
- web/ contiene la interfaz React/TypeScript. server/ contiene la API, SQLite y el modelo local. public/ conserva la presentación y el paquete de referencia. tests/ y scripts/ contienen pruebas y verificaciones. docs/sources/ contiene las fuentes y docs/evidence/ las evidencias.
- Cada fase termina con pruebas, compilación y verificación real en navegador. Para cambios visuales, revisar escritorio, tablet y móvil con la red externa bloqueada.
