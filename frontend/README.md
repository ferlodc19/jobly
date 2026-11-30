# Frontend de Jobly

Aplicaci&oacute;n de demostraci&oacute;n construida con React, TypeScript, Vite y Tailwind CSS. Las pantallas usan datos locales de muestra; el frontend todav&iacute;a no consume la API ni ofrece autenticaci&oacute;n real.

## Requisitos

- Node.js LTS y npm.

## Desarrollo

Desde esta carpeta:

```powershell
npm ci
npm run dev
```

Vite muestra la URL local, normalmente `http://localhost:5173`.

## Comandos disponibles

```powershell
npm run lint
npm run build
```

`lint` ejecuta ESLint. `build` comprueba TypeScript y genera el sitio est&aacute;tico en `dist/`.

## Rutas

| Ruta | Estado |
|---|---|
| `/` | Inicio con vacantes y empresas de muestra |
| `/empleos` | Exploraci&oacute;n y detalle de vacantes de muestra |
| `/guardados` | Pestañas de vacantes guardadas y postulaciones de demostración (almacenamiento local) |
| `/alertas` | Activación local de alertas de demostración; no envía avisos |
| `/empresas` | Buscador y listado de empresas de muestra |
| `/empresas/:slug` | Perfil de empresa de muestra |
| `/empresas/:slug/resenas` | Reseñas de muestra y formulario demostrativo en `/resenas/nueva` |
| `/empresas/:slug/entrevistas` | Experiencias y preguntas de entrevista de muestra |
| `/sueldos` y `/sueldos/:puesto` | Búsqueda y reportes salariales ficticios; formulario en `/sueldos/agregar` |
| `/acceso` | Interfaz de inicio, registro y recuperaci&oacute;n; sin servicio de cuentas |
| `/privacidad` | Aviso de prototipo con datos institucionales ficticios; sustituir antes de publicar |
| `/terminos` | T&eacute;rminos de la versi&oacute;n prototipo |
| `/ayuda` | Preguntas frecuentes del prototipo |
| Cualquier ruta no reconocida | Página 404 con accesos a las secciones principales |

El acceso y las postulaciones todav&iacute;a son demostraciones: el clic de postularse se registra solo en el navegador y no se env&iacute;a a la empresa. Las vacantes guardadas tambi&eacute;n usan almacenamiento local. No introduzcas datos personales reales. Antes de activar cuentas, CV o postulaciones reales, se deben conectar los servicios y revisar los documentos legales.

## Variables de entorno

`.env.example` incluye `VITE_API_URL` para el gateway. `src/services/apiClient.ts` centraliza solicitudes JSON, cookies de sesi&oacute;n y errores; `jobsApi.ts`, `companiesApi.ts` y `savedJobsApi.ts` preparan las consultas de vacantes, empresas y guardados. Estas funciones a&uacute;n no se usan desde las pantallas porque el gateway solo expone endpoints de salud y ping; la interfaz sigue trabajando con datos de muestra.

## Contenedor

Desde la ra&iacute;z del repositorio, el frontend opcional se puede iniciar con:

```powershell
docker compose --profile web up --build
```

Luego abre `http://localhost:3000`.
