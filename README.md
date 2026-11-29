# Jobly

Jobly es un prototipo de plataforma de empleo. Reúne una interfaz para explorar vacantes y empresas, y una arquitectura backend preparada para crecer hacia reseñas, sueldos, entrevistas y candidaturas.

> **Estado:** la interfaz usa datos de muestra. Los servicios backend y el gateway tienen endpoints básicos de salud y prueba; todavía no implementan persistencia, autenticación ni las funciones completas del producto.

## Funcionalidades actuales

- Inicio y exploración de empleos, con datos de muestra.
- Guardado de vacantes en el navegador.
- Listado de empresas y páginas de perfil.
- Pantalla de acceso en desarrollo.
- Secciones de reseñas, entrevistas y sueldos marcadas como próximas.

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
