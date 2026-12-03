# Frontend de Jobly

Aplicación web de Jobly construida con React, TypeScript, Vite, Tailwind CSS y React Router. Las solicitudes de datos pasan por el API Gateway y los servicios HTTP definidos en `src/services/`.

## Requisitos y desarrollo

Se requiere Node.js y npm. Desde esta carpeta:

```powershell
npm ci
npm run dev
```

Vite muestra la dirección local, normalmente `http://localhost:5173`. La variable `VITE_API_URL` configura la URL del Gateway; en el entorno local de Compose se usa `http://localhost:5000`.

## Comandos

```powershell
npm run lint
npm run build
npm run preview
```

`lint` ejecuta ESLint. `build` comprueba TypeScript y genera el sitio en `dist/`. `preview` sirve localmente el último build.

## Rutas

| Ruta | Funcionalidad |
|---|---|
| `/` | Inicio con vacantes y empresas destacadas |
| `/empleos` | Búsqueda, filtros, detalle, guardado y postulación |
| `/guardados` | Pestañas de empleos guardados, postulaciones y alertas |
| `/alertas` | Administración de alertas de empleo |
| `/empresas` | Catálogo de empresas |
| `/empresas/:slug` | Perfil, vacantes, reseñas, salarios y entrevistas de la empresa |
| `/empresas/:slug/resenas` | Reseñas de la empresa |
| `/empresas/:slug/resenas/nueva` | Envío de una reseña |
| `/empresas/:slug/entrevistas` | Experiencias de entrevista |
| `/mis-resenas` | Reseñas enviadas por la cuenta activa |
| `/sueldos`, `/sueldos/:puesto`, `/sueldos/agregar` | Búsqueda, detalle y envío de reportes salariales |
| `/acceso` | Registro, inicio de sesión y recuperación de contraseña |
| `/perfil` | Información de cuenta y CV estructurado |
| `/para-empresas`, `/empresa/panel` | Registro de empresa y administración de vacantes y postulaciones |
| `/moderacion` | Revisión de reseñas, salarios y entrevistas pendientes |
| `/privacidad`, `/terminos`, `/ayuda` | Información y ayuda |
| Cualquier ruta desconocida | Página 404 |

Las vistas privadas requieren una sesión. Los formularios de reseñas, salarios y entrevistas envían aportes a revisión; el contenido pendiente no se publica hasta ser aprobado. El CV se guarda como información estructurada y se conserva una copia en cada postulación.

## Contenedor

Desde la raíz del repositorio, el frontend de Compose se inicia con:

```powershell
docker compose --profile web up --build
```

Abre `http://localhost:3000`.
