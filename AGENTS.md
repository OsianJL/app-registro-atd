# Directrices del proyecto

- Trabaja en el checkout de `app-registro-atd` y usa una rama de trabajo. Evita merges directos a `main`.
- Usa React, Vite y TypeScript para la interfaz en `src/`, y Cloudflare Workers para la API en `worker/`. Mantén Wrangler como fuente de configuración del Worker y ejecuta frontend y backend en el mismo origen.
- Conserva `/api/health` como comprobación autenticada del Worker independiente de D1. Mantén las rutas de API bajo `/api/` y las respuestas de error en JSON. Verifica Access antes de servir cualquier ruta de producción.
- Mantén los tipos del navegador y del Worker en sus configuraciones de TypeScript respectivas. Añade dependencias solo si aportan funcionalidad necesaria y actualiza `package-lock.json` cuando cambien.
- Usa HTML semántico, navegación por teclado, foco visible y contraste suficiente. Comprueba el diseño en escritorio y en pantallas estrechas. Escribe la interfaz en español.
- Conserva las definiciones de campos y las reglas en `src/domain/`. Mantén estables los IDs de catálogo y conserva los literales y el orden oficiales de exportación. Cualquier cambio en las métricas, las opciones, la validación del Excel o sus 24 columnas requiere autorización.
- Reutiliza el dominio desde `src/form/`. Usa `npm run dev` para probar el formulario con datos ficticios, en memoria y con validación local. Mantén el perfil de demostración aislado de la compilación habitual y del futuro acceso de agentes.
- Usa las variables CSS de los temas para los estados de los controles y comprueba el contraste en ambos temas. Guarda en el navegador solo la preferencia visual del tema.
- Reutiliza `ConfirmDialog`, `useToasts` e `InlineNotice` desde `src/components/ui/`. Mantén las confirmaciones asíncronas abiertas durante la petición, anuncia el éxito tras la respuesta y muestra los errores que requieren acción junto al control.
- Define los límites de longitud en el dominio para compartirlos con la interfaz y la validación. Representa los trámites como un array ordenado y usa `serializeProcedures` al incorporar futuras escrituras a D1.
- Usa `npm ci`, `npm run check`, `npm test`, `npm run test:profiles` y `npm run test:smoke` contra `npm run preview` para validar cambios. Comprueba también las rutas afectadas en un navegador cuando cambie la interfaz.
- Versiona las migraciones SQL en `migrations/` y pruébalas primero en local. Cuando se habilite la persistencia, usa un binding específico del proyecto y conserva en cada actuación la instantánea del código ATD y de la oficina.
- Mantén credenciales y variables privadas fuera de Git. Usa datos sintéticos y evita registrar indicadores de vulnerabilidad o textos libres en logs. Usar datos reales requiere autorización y revisión de privacidad.
- Obtén el correo de los claims de Access verificados. Comprueba permisos en el Worker y el origen de las mutaciones. Mantén la identidad simulada en la entrada local separada.
- Incorpora persistencia de actuaciones y estadísticas cuando se defina su alcance. Solicita autorización antes de desplegar o aprovisionar recursos remotos.
