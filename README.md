# Jobly

Jobly es un prototipo de plataforma de empleo. Reúne una interfaz para explorar vacantes y empresas, y una arquitectura backend preparada para crecer hacia reseñas, sueldos, entrevistas y candidaturas.

> **Estado:** el frontend ya consulta Jobs y Companies a traves del gateway; el resto de servicios y los flujos de sesion y escritura siguen en preparacion.

## Funcionalidades actuales

- Inicio con vacantes y empresas desde la API; busqueda y detalle de empleos tambien consultan la API. Guardados y postulaciones siguen en el navegador.
- Pestañas para vacantes guardadas y postulaciones de demostración; ambas se conservan en el navegador y no se envían a empresas.
- Listado y perfiles de empresas desde la API; resenas y entrevistas aun usan datos de muestra.
- Consulta de sueldos y alertas como demostraciones locales.
- Pantallas de inicio de sesión, registro y recuperación sin autenticación conectada.
- Páginas de privacidad, términos, ayuda y una página 404.

El frontend consume el gateway para vacantes y empresas. No ingreses contraseñas ni datos personales reales en las pantallas de demostración: el acceso y las operaciones de escritura aún no están conectados.

## Tecnologías

| Capa | Tecnología |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS y React Router |
| Backend | ASP.NET Core Web API con .NET 10 y C# |
| Gateway | YARP (reverse proxy) |
| Persistencia prevista | MySQL 8.0 y Entity Framework Core (`Pomelo.EntityFrameworkCore.MySql` / `MySql.EntityFrameworkCore`) |
| Mensajería prevista | RabbitMQ |
| Contenedores | Docker y Docker Compose |
| CI | GitHub Actions |

## Estructura

```text
proyecto-web/
├── backend/        Gateway y cinco servicios .NET
├── frontend/       Aplicación React y TypeScript
├── database/       Scripts de inicialización de MySQL 8.0
├── docs/           Arquitectura, datos, Git y diseño
├── .github/        CI y plantilla de Pull Request
└── docker-compose.yml
```

Los servicios previstos son Identity, Companies, Jobs, Reviews y Salaries. Cada uno tiene una ruta propia en el gateway bajo `/api/`.

## Requisitos

- Node.js LTS y npm para el frontend.
- Docker Desktop con Docker Compose para levantar el entorno completo.
- .NET SDK 10 si vas a ejecutar servicios directamente en tu equipo.

## Ejecutar el frontend

Desde PowerShell, en la raíz del proyecto:

```powershell
cd frontend
npm ci
npm run dev
```

Vite muestra normalmente `http://localhost:5173`. Para que empleos y empresas carguen desde la API, inicia tambien Companies, Jobs, MySQL y el gateway.

## Ejecutar backend e infraestructura con Docker

Desde la raíz del proyecto:

```powershell
Copy-Item .env.example .env
```

Edita `.env` y define contraseñas propias antes de levantar los servicios. Después:

```powershell
docker compose up --build
```

El Compose inicia MySQL 8.0, RabbitMQ, Mailpit, los servicios de backend, el gateway y sus dependencias. Mailpit captura en local los mensajes SMTP de recuperacion de contrasena; no los envia a correo externo. Las comprobaciones disponibles son:

| Servicio | Dirección |
|---|---|
| Salud del gateway | http://localhost:5000/health |
| Listado de empresas | http://localhost:5000/api/companies |
| Listado de vacantes | http://localhost:5000/api/jobs |
| Prueba del servicio Jobs a través del gateway | http://localhost:5000/api/jobs/ping |
| Panel de RabbitMQ | http://localhost:15672 |
| Bandeja de Mailpit | http://localhost:8025 |

El frontend en contenedor es opcional y se activa con el perfil `web`:

```powershell
docker compose --profile web up --build
```

Luego abre http://localhost:3000. El contenedor consulta los catalogos de Companies y Jobs a traves del gateway.

## Desarrollo del backend sin contenedores de aplicación

Puedes dejar MySQL y RabbitMQ en Docker y ejecutar Companies, Jobs y el gateway con .NET. Inicia cada comando `dotnet run` en una terminal separada:

```powershell
docker compose up mysql rabbitmq -d
dotnet run --project backend/src/Services/Companies/Jobly.Companies.Api
dotnet run --project backend/src/Services/Jobs/Jobly.Jobs.Api
dotnet run --project backend/src/Gateway/Jobly.Gateway
```

Ejecuta Companies, Jobs y el gateway en terminales separadas. Companies y Jobs requieren ConnectionStrings__Default; Jobs consulta los resumenes de empresa por HTTP al servicio Companies. Los otros servicios siguen principalmente con /health y /api/<servicio>/ping.

> Si cambias las credenciales de MySQL después de inicializar su volumen, Docker conservará los datos y la configuración anterior. `docker compose down -v` elimina ese volumen junto con sus datos; úsalo solo si quieres reiniciar la base desde cero.

## Estado del backend

- El gateway enruta `/api/identity`, `/api/companies`, `/api/jobs`, `/api/reviews` y `/api/salaries` a sus servicios.
- Companies y Jobs consultan MySQL 8.0 en modo de solo lectura. Jobs obtiene los resumenes de empresas mediante el API de Companies.
- Identity ofrece registro, login, sesion con cookie HttpOnly, consulta y cierre de sesion, y recuperacion/cambio de contrasena con correo local en Mailpit. Reviews y Salaries siguen limitados a salud y ping; JWT, RabbitMQ y operaciones de escritura para otras funciones siguen pendientes.
- Inicio, empleos y empresas consumen sus servicios HTTP para vacantes y empresas; acceso usa Identity. Guardados, postulaciones, resenas, sueldos y otras secciones aun incluyen datos locales o de muestra.

## Documentación

- [Arquitectura](docs/arquitectura.md)
- [Reglas de base de datos](docs/base-de-datos.md)
- [Flujo de trabajo con Git](docs/flujo-de-trabajo.md)
- [Diseño de interfaz](docs/design/README.md)
- [Base de datos](database/README.md)
- [Propuesta de contrato API para frontend](docs/contrato-api-frontend-propuesto.md)
