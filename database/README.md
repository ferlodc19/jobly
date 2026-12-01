# Base de datos de Jobly

Jobly utiliza MySQL 8.0 en la base `jobly_db`. Una instalación nueva carga `init/01-jobly.sql` (esquema y datos iniciales) y después `init/02-empleos-demostracion.sql` (36 empresas, 36 vacantes variadas y tres reseñas aprobadas de muestra por empresa, incluidas seis vacantes remotas de tecnología). Los contadores de reseñas son agregados sintéticos y pueden representar más opiniones que las filas de muestra guardadas. No incluyas datos personales reales ni contraseñas en los scripts SQL.

## Dominios

- **Identity:** `usuarios`, sesiones, tokens de recuperación y `curriculos`.
- **Companies:** `empresas`.
- **Jobs:** `vacantes`, `vacantes_guardadas`, `postulaciones`, `alertas_empleo` y `notificaciones`.
- **Reviews:** `resenas`, `votos_utiles_resenas` y `entrevistas`.
- **Salaries:** `sueldos`.

Los servicios conservan la propiedad de sus tablas. Para obtener datos de otro dominio, usan las APIs internas; no deben consultar esas tablas directamente ni hacer `JOIN` entre dominios.

## Migraciones

Los scripts incrementales están en `migrations/` y comienzan con la fecha `20261130`. Algunas migraciones antiguas no son idempotentes, por lo que no se deben ejecutar en bloque sobre una base ya existente. Comprueba primero el esquema y aplica únicamente los scripts que todavía no se hayan ejecutado, respetando sus dependencias. Para bases nuevas, usa `init/01-jobly.sql` en lugar de repetir las migraciones.

Las migraciones recientes agregan:

- modalidad y filtros de vacantes;
- CV estructurado, contacto y `cv_snapshot` de postulaciones;
- relación reclutador-empresa y soporte para administrar vacantes y candidaturas;
- roles de moderación, votos útiles, estados de moderación para reseñas, sueldos y entrevistas;
- alertas de empleo y notificaciones.
- empresas y vacantes de demostración para sectores diversos.

Si el proyecto se ejecuta con Docker, la aplicación de migraciones y la reconstrucción de servicios deben realizarse de forma coordinada. Usa solo el usuario de base de datos local definido en `.env`; ese archivo está ignorado por Git.

## Datos de prueba

Las cuentas semilla usan el dominio reservado `jobly.test`. La cuenta moderadora sintética es `moderator@jobly.test`; para habilitar su acceso, configura `MODERATOR_SEED_PASSWORD` localmente en `.env`. No pongas esa contraseña en el repositorio. La contraseña se almacena como hash por Identity.

Las empresas y vacantes semilla también son ficticias. La tabla `postulaciones` conserva el CV enviado como JSON para mantener la versión que vio el reclutador aunque el candidato edite su perfil después.

## Documentación del modelo

- [Reglas de base de datos](../docs/base-de-datos.md)
- [Diagrama entidad-relación](../docs/erd/)
