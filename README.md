# Jobly

Jobly es una bolsa de trabajo web con perfiles para candidatos y reclutadores. El repositorio reúne una aplicación React y un backend dividido en servicios .NET, con MySQL como almacenamiento principal.

## Funcionalidades

- Búsqueda y consulta de vacantes, empresas, salarios, reseñas y experiencias de entrevista.
- Registro e inicio de sesión con correo y contraseña, sesión mediante cookie `HttpOnly` y recuperación de contraseña por correo.
- Perfil profesional con CV estructurado, vacantes guardadas, postulaciones con copia del CV enviada (`cvSnapshot`) y alertas de empleo.
- Portal de reclutadores para registrar una empresa, publicar vacantes, administrar su estado y consultar postulantes.
- Moderación de reseñas, salarios y entrevistas; votos de utilidad en reseñas.

## Arquitectura y tecnologías

| Componente | Tecnología y responsabilidad |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS y React Router |
| Gateway | ASP.NET Core y YARP; enruta las solicitudes y valida la sesión |
| Identity | .NET 10; cuentas, sesiones, recuperación de contraseña y CV |
| Companies | .NET 10; catálogo y perfiles de empresas |
| Jobs | .NET 10; vacantes, guardados, postulaciones, alertas y notificaciones |
| Reviews | .NET 10; reseñas, votos y experiencias de entrevista |
| Salaries | .NET 10; reportes salariales y moderación |
| Persistencia | MySQL 8.0, base `jobly_db` |
| Infraestructura local | Docker Compose, RabbitMQ y Mailpit |

Cada servicio mantiene su dominio de datos. La comunicación entre dominios se realiza mediante HTTP interno y, cuando está configurado, mensajería. Mailpit captura los correos del entorno local.

## Requisitos

- Node.js y npm.
- .NET SDK 10 para compilar los servicios.
- Docker Desktop o Docker Engine con Docker Compose para ejecutar el stack completo.

## Configuración local

Desde la raíz, crea `.env` a partir de la plantilla y configura claves y contraseñas locales:

```powershell
Copy-Item .env.example .env
```

Para habilitar la cuenta moderadora, establece `MODERATOR_SEED_PASSWORD` en `.env`. Identity crea o actualiza esa cuenta al iniciar.

Las empresas, vacantes y reseñas iniciales se cargan desde `database/init/`. Para probar el rol candidato, regístrate en `/acceso` con un correo ficticio, por ejemplo `candidate@jobly.test`. Para probar el portal, registra otra cuenta ficticia y crea su empresa desde `/para-empresas`. La cuenta moderadora usa el correo definido por `MODERATOR_SEED_EMAIL` (por defecto `moderator@jobly.test`) y la contraseña configurada localmente.

Los scripts de `database/migrations/` son cambios incrementales. En bases existentes, revisa qué migraciones ya se aplicaron antes de ejecutar las pendientes. Las instalaciones nuevas usan los scripts de `database/init/`.

## Ejecutar

Para iniciar los servicios:

```powershell
docker compose up -d --build
```

El frontend de Compose usa el perfil `web` y queda disponible en `http://localhost:3000`. Mailpit se consulta en `http://localhost:8025`; su servidor SMTP local usa el puerto `1025`. Para trabajar con Vite desde `frontend/`:

```powershell
npm ci
npm run dev
```

Vite normalmente queda en `http://localhost:5173`; el Gateway local escucha en `http://localhost:5000`.

## Rutas principales

- Candidatos: `/`, `/empleos`, `/guardados`, `/alertas`, `/acceso` y `/perfil`.
- Empresas: `/empresas`, `/empresas/:slug`, `/empresas/:slug/resenas`, `/empresas/:slug/resenas/nueva` y `/empresas/:slug/entrevistas`.
- Salarios: `/sueldos`, `/sueldos/:puesto` y `/sueldos/agregar`.
- Reclutadores: `/para-empresas` y `/empresa/panel`.
- Cuenta y comunidad: `/mis-resenas`, `/moderacion`, `/privacidad`, `/terminos` y `/ayuda`.

Las rutas privadas requieren una sesión válida. El Gateway valida la cookie y establece el encabezado interno `X-User-Id` para los servicios.

## Comprobaciones locales

```powershell
dotnet build backend/Jobly.slnx --no-restore
npm --prefix frontend run lint
npm --prefix frontend run build
git diff --check
```

## Documentación

- [Arquitectura](docs/arquitectura.md)
- [Esquema y reglas de base de datos](docs/base-de-datos.md)
- [Migraciones y datos iniciales](database/README.md)
- [Guía de despliegue](docs/despliegue.md)
- [Flujo de trabajo con Git](docs/flujo-de-trabajo.md)
- [Diseño de interfaz](docs/design/README.md)
- [Contrato propuesto para frontend](docs/contrato-api-frontend-propuesto.md)
- [Diagrama entidad-relación](docs/erd/README.md)
