# Directrices del proyecto

- Trabaja en el checkout de `app-registro-atd` y usa una rama de trabajo. Evita merges directos a `main`.
- Usa React, Vite y TypeScript para la interfaz en `src/`, y Cloudflare Workers para la API en `worker/`. Mantén Wrangler como fuente de configuración del Worker y ejecuta frontend y backend en el mismo origen.
- Conserva `/api/health` como comprobación del Worker independiente de D1. Mantén las rutas de API bajo `/api/` y las respuestas de error en JSON.
- Mantén los tipos del navegador y del Worker en sus configuraciones de TypeScript respectivas. Añade dependencias solo si aportan funcionalidad necesaria y actualiza `package-lock.json` cuando cambien.
- Usa HTML semántico, navegación por teclado, foco visible y contraste suficiente. Comprueba el diseño en escritorio y en pantallas estrechas. Escribe la interfaz en español.
- Usa `npm ci`, `npm run check` y `npm run test:smoke` contra `npm run preview` para validar cambios. Comprueba también las rutas afectadas en un navegador cuando cambie la interfaz.
- Cuando se incorpore D1, usa un binding específico del proyecto, migra primero en local y versiona las migraciones SQL. Mantén credenciales y variables privadas fuera de Git y usa datos sintéticos en desarrollo y pruebas.
- Incorpora autenticación, formularios, persistencia y estadísticas cuando su alcance esté definido. Solicita autorización antes de desplegar o aprovisionar recursos remotos.
