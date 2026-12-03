# Base de datos de Jobly

Jobly utiliza MySQL 8.0 y la base de datos `jobly_db`. Una instalación nueva ejecuta, en orden, `init/01-jobly.sql` y `init/02-empleos-demostracion.sql`.

El primer archivo crea el esquema principal y sus datos iniciales. El segundo agrega empresas y vacantes de distintos sectores, vacantes remotas y reseñas de demostración aprobadas. Los datos de empresas, vacantes y cuentas de ejemplo son sintéticos. Las cifras de reseñas mostradas por las empresas son métricas de muestra y no corresponden necesariamente al número de filas de reseña cargadas.

## Propiedad de datos por servicio

| Servicio | Tablas |
|---|---|
| Identity | `usuarios`, `sesiones`, tokens de recuperación y `curriculos` |
| Companies | `empresas` |
| Jobs | `vacantes`, `vacantes_guardadas`, `postulaciones`, `alertas_empleo` y `notificaciones` |
| Reviews | `resenas`, `votos_utiles_resenas` y `entrevistas` |
| Salaries | `sueldos` |

Cada servicio accede a las tablas de su dominio. Los datos de otros dominios se obtienen mediante las APIs internas, sin consultas cruzadas ni `JOIN` entre servicios.

## Migraciones

Los scripts incrementales se encuentran en `migrations/` y sus nombres indican el orden y el cambio que introducen. En una base de datos existente, compara el esquema actual con cada script y aplica solo los cambios pendientes, respetando las dependencias. No ejecutes de nuevo una migración que ya se aplicó si no comprueba previamente la existencia de sus objetos.

Las migraciones cubren, entre otros cambios, sesiones y contraseñas, recuperación de cuenta, modalidad de vacantes, perfil y CV, postulaciones, portal de reclutadores, moderación, salarios, entrevistas, alertas y notificaciones. Para una base vacía, utiliza los archivos de `init/` en vez de aplicar también todas las migraciones históricas.

## Cuentas de prueba

Las cuentas de ejemplo usan direcciones del dominio reservado `.test`. Puedes crear una cuenta candidata o reclutadora desde la aplicación. La cuenta moderadora usa `MODERATOR_SEED_EMAIL` (por defecto `moderator@jobly.test`); define `MODERATOR_SEED_PASSWORD` en el archivo local `.env` para habilitarla. Identity administra su contraseña y guarda el hash, no la contraseña en texto claro.

## Referencias

- [Modelo y reglas de datos](../docs/base-de-datos.md)
- [Diagrama entidad-relación](../docs/erd/README.md)
