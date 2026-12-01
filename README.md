# Jobly

Jobly es un proyecto académico de bolsa de trabajo. El repositorio usa exclusivamente cuentas, empresas, vacantes y postulaciones sintéticas de prueba. No agregues datos personales reales ni secretos a Git.

## Funciones disponibles en el código

- **Candidatos:** registro e inicio de sesión con cookie `HttpOnly`, recuperación local de contraseña con Mailpit, CV estructurado en `/perfil`, vacantes guardadas, postulaciones con copia congelada del CV (`cvSnapshot`) y alertas de empleo.
- **Reclutadores:** alta de una empresa por cuenta en `/para-empresas`, publicación y administración de vacantes en `/empresa/panel`, revisión de postulantes y actualización del estado de cada candidatura.
- **Comunidad:** reseñas, votos útiles, salarios y experiencias de entrevista. Los aportes nuevos esperan moderación; `/moderacion` permite revisar los elementos pendientes.
- **Exploración:** inicio, empleos, empresas, perfiles de empresa y sueldos consumen los servicios HTTP a través del Gateway.

El registro y el inicio de sesión se realizan con correo electrónico y contraseña. La carga privada de PDF, el envío real del CV a empresas y el envío de correo fuera del entorno local aún no forman parte del flujo configurado. Mailpit captura los correos de desarrollo.

## Arquitectura

| Servicio | Dominio de datos |
|---|---|
| Identity | cuentas, sesiones y CV |
| Companies | empresas |
| Jobs | vacantes, guardados, postulaciones, alertas y notificaciones |
| Reviews | reseñas, votos útiles y entrevistas |
| Salaries | reportes salariales |
| Gateway | validación de sesión y proxy HTTP YARP |

Los servicios usan .NET 10, MySQL 8.0 y YARP. RabbitMQ está disponible en Compose para mensajería. El frontend usa React, TypeScript, Vite y Tailwind CSS.

## Requisitos

- Node.js y npm.
- .NET SDK 10 para compilar el backend localmente.
- Docker Desktop con Docker Compose para ejecutar la aplicación completa.

## Configuración y ejecución local

Desde la raíz del repositorio, crea `.env` a partir del ejemplo y define contraseñas ficticias para el entorno local. `.env` está excluido de Git.

```powershell
Copy-Item .env.example .env
```

Para habilitar el usuario moderador sintético, define `MODERATOR_SEED_PASSWORD` en `.env` con una contraseña de desarrollo. Identity crea o actualiza esa cuenta al iniciar; la contraseña no se guarda en el repositorio.

### Cuentas sintéticas de prueba

- **Candidato:** regístrate en `/acceso` con un correo ficticio nuevo, por ejemplo `candidate.local@jobly.test`, y una contraseña de desarrollo. Los usuarios semilla `candidate@jobly.test` y `reviewer@jobly.test` solo aportan datos de demostración y no tienen contraseña configurada.
- **Reclutador:** regístrate con otro correo ficticio nuevo, por ejemplo `recruiter.local@jobly.test`; después abre `/para-empresas` para registrar la empresa sintética que administrará esa cuenta.
- **Moderador:** configura `MODERATOR_SEED_PASSWORD` en `.env` y accede con `moderator@jobly.test`. Identity crea o actualiza esta cuenta al iniciar. No compartas ni guardes la contraseña en Git.

Los correos de ejemplo usan el dominio reservado `.test`. Usa contraseñas ficticias, únicas para el proyecto, y no incluyas información personal real.

Aplica en MySQL las migraciones pendientes de `database/migrations/` en orden numérico antes de iniciar las versiones nuevas de los servicios. Los scripts de una base ya existente deben aplicarse según su estado actual; evita ejecutar dos veces migraciones que no comprueben previamente si sus cambios existen.

```powershell
docker compose up -d --build
```

El frontend web de Compose se activa con el perfil `web` y se sirve en `http://localhost:3000`. Para desarrollo con Vite, usa otra terminal:

```powershell
npm --prefix frontend ci
npm --prefix frontend run dev
```

Vite normalmente sirve en `http://localhost:5173`. El Gateway está en `http://localhost:5000`; Mailpit en `http://localhost:8025` y su SMTP local en el puerto `1025`.

## Rutas de la aplicación

- `/`, `/empleos`, `/empresas`, `/empresas/:slug`, `/sueldos`
- `/guardados` (pestañas Guardados, Postulaciones y Alertas)
- `/acceso`, `/perfil`, `/para-empresas`, `/empresa/panel`, `/moderacion`
- `/terminos`, `/privacidad`, `/ayuda` y la página 404

Las rutas privadas requieren una sesión válida. El Gateway elimina cualquier `X-User-Id` recibido desde el navegador y lo deriva de la cookie de sesión validada con Identity. Los endpoints de servicio a servicio no deben exponerse como rutas públicas.

## Verificaciones locales

```powershell
dotnet build backend/Jobly.slnx --no-restore
npm --prefix frontend run lint
npm --prefix frontend run build
git diff --check
```

La compilación y el lint comprueban el código, pero la validación funcional completa requiere que MySQL y los contenedores actualizados estén activos. Usa solamente cuentas `@jobly.test` y datos inventados durante las pruebas.

## Documentación adicional

- [Arquitectura](docs/arquitectura.md)
- [Reglas y esquema de base de datos](docs/base-de-datos.md)
- [Guía de migraciones](database/README.md)
- [Flujo de trabajo con Git](docs/flujo-de-trabajo.md)
- [Diseño de interfaz](docs/design/README.md)
- [Contrato de API frontend](docs/contrato-api-frontend-propuesto.md)
