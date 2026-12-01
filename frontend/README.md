# Frontend de Jobly

Aplicación construida con React, TypeScript, Vite y Tailwind CSS. Inicio, empleos, empresas, acceso, perfil, postulaciones y reseñas consumen los servicios disponibles mediante el API Gateway.

## Requisitos y desarrollo

Se requiere Node.js LTS y npm. Desde esta carpeta:

```powershell
npm ci
npm run dev
```

Vite muestra la URL local, normalmente `http://localhost:5173`. El gateway local usa `http://localhost:5000` (`VITE_API_URL` en `.env.example`).

## Comandos

```powershell
npm run lint
npm run build
```

`lint` ejecuta ESLint. `build` comprueba TypeScript y genera el sitio estático en `dist/`.

## Rutas

| Ruta | Estado |
|---|---|
| `/` | Inicio conectado con vacantes y empresas de la API; secciones de salarios permanecen de muestra |
| `/empleos` | Búsqueda, detalle, filtros, guardados y postulación interna conectados con Jobs |
| `/guardados` | Vacantes guardadas y postulaciones de la cuenta |
| `/alertas` | Demo local; no envía notificaciones |
| `/empresas` | Catálogo conectado con Companies |
| `/empresas/:slug` | Perfil conectado con Companies y Jobs |
| `/empresas/:slug/resenas` | Reseñas aprobadas desde Reviews |
| `/empresas/:slug/resenas/nueva` | Formulario autenticado; envía reseñas a revisión |
| `/mis-resenas` | Reseñas propias y su estado de moderación |
| `/empresas/:slug/entrevistas` | Experiencias de entrevista de muestra |
| `/sueldos`, `/sueldos/:puesto`, `/sueldos/agregar` | Datos y formulario de muestra |
| `/acceso` | Registro, inicio, recuperación y cambio de contraseña conectados con Identity |
| `/perfil` | CV estructurado conectado con Identity |
| `/privacidad`, `/terminos`, `/ayuda` | Páginas informativas del prototipo |
| Cualquier ruta no reconocida | Página 404 |

## Notas de prototipo

Las reseñas nuevas se guardan como pendientes y no aparecen públicamente hasta ser aprobadas. La votación de utilidad aún no está conectada. Usa únicamente contenido ficticio para probar y no incluyas nombres, correos, teléfonos ni otros datos que identifiquen a una persona. Alertas, entrevistas y salarios todavía usan datos de muestra.

El CV no tiene carga de PDF y las postulaciones aún no se entregan a empresas. Antes de publicar el producto, sustituye los datos institucionales ficticios y revisa los textos legales.

## Contenedor

Desde la raíz del repositorio, el frontend opcional se puede iniciar con:

```powershell
docker compose --profile web up --build
```

Luego abre `http://localhost:3000`.
