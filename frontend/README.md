# Frontend de Jobly

Aplicaci&oacute;n construida con React, TypeScript, Vite y Tailwind CSS. Inicio, empleos y empresas consultan sus cat&aacute;logos mediante la API; el acceso y las operaciones autenticadas a&uacute;n son demostrativos.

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
| `/` | Vacantes destacadas y empresas consultadas desde la API; sueldos y otras secciones siguen siendo de muestra |
| `/empleos` | B&uacute;squeda, detalle y filtros por modalidad conectados a la API de Jobs; guardados y postulaciones se mantienen locales |
| `/guardados` | Pestañas de vacantes guardadas y postulaciones de demostración (almacenamiento local) |
| `/alertas` | Activación local de alertas de demostración; no envía avisos |
| `/empresas` | Buscador y listado conectados a la API de Companies |
| `/empresas/:slug` | Perfil conectado a Companies y lista de vacantes desde Jobs; resenas y salarios siguen de muestra |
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

`.env.example` incluye `VITE_API_URL` para el gateway. `apiClient.ts` centraliza JSON, cookies de sesion y errores; `jobsApi.ts` y `companiesApi.ts` alimentan las pantallas de empleos y empresas. `savedJobsApi.ts` queda preparado, pero Guardados espera los endpoints autenticados. Inicio, empleos y empresas usan `jobsApi.ts` y `companiesApi.ts`; sueldos, rese&ntilde;as, alertas, acceso y otras secciones a&uacute;n contienen datos de muestra.

## Contenedor

Desde la ra&iacute;z del repositorio, el frontend opcional se puede iniciar con:

```powershell
docker compose --profile web up --build
```

Luego abre `http://localhost:3000`.
