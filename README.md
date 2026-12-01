# Jobly

Jobly es un prototipo de plataforma de empleo. Reúne una interfaz para explorar vacantes y empresas, y una arquitectura backend preparada para crecer hacia reseñas, sueldos, entrevistas y candidaturas.

> **Estado:** el frontend consulta Jobs y Companies a través del gateway; Identity ya ofrece registro, inicio y cierre de sesión, consulta de sesión y recuperación de contraseña en local.

## Funcionalidades actuales

- Inicio, busqueda y detalle de empleos consultan la API. Vacantes guardadas y postulaciones a vacantes internas se asocian a la cuenta y se persisten en MySQL.
- Pestañas de guardados y postulaciones conectadas con Jobs; `/perfil` permite crear y reutilizar un CV estructurado. La carga privada de PDF y el portal de empresas quedan para fases posteriores.
- Listado y perfiles de empresas desde la API; Reviews guarda reseñas autenticadas en estado pendiente y publica únicamente las aprobadas. Entrevistas aún usan datos de muestra.
- Consulta de sueldos y alertas como demostraciones locales.
- Registro e inicio de sesión con cookie HttpOnly; recuperación de contraseña con enlaces enviados a Mailpit en local.
- Páginas de privacidad, términos, ayuda y una página 404.

El frontend consume Identity para el acceso y el CV, y Companies y Jobs para empresas, vacantes, guardados y postulaciones internas. En una postulación, el correo de la cuenta es el contacto principal, el teléfono y la carta son opcionales, y Jobs conserva un snapshot del CV. El registro todavía no entrega los datos a las empresas. Otras funciones indicadas como demostraciones siguen usando datos locales o de muestra.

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
- Companies consulta MySQL 8.0 para lectura. Jobs consulta vacantes y persiste guardados; obtiene los resumenes de empresas mediante el API de Companies y valida cada sesion consultando Identity por HTTP.
- Identity ofrece registro, login, sesion con cookie HttpOnly, consulta/cierre de sesion, recuperacion de contrasena y CRUD del CV estructurado. Jobs valida la sesion mediante Identity, persiste guardados y postulaciones internas con snapshot del CV. Reviews ofrece consulta paginada de reseñas aprobadas, creación autenticada pendiente de moderación y listado privado de reseñas propias. Salaries sigue limitado a salud y ping; votos de utilidad, entrevistas, JWT y eventos RabbitMQ siguen pendientes.
- Inicio, empleos y empresas consumen sus servicios HTTP; guardados y postulaciones internas se asocian a la cuenta en MySQL. Sueldos, entrevistas, alertas y otras secciones aún incluyen datos locales o de muestra.

## Documentación

- [Arquitectura](docs/arquitectura.md)
- [Reglas de base de datos](docs/base-de-datos.md)
- [Flujo de trabajo con Git](docs/flujo-de-trabajo.md)
- [Diseño de interfaz](docs/design/README.md)
- [Base de datos](database/README.md)
- [Propuesta de contrato API para frontend](docs/contrato-api-frontend-propuesto.md)
