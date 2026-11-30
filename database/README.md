# Base de Datos — Jobly (MySQL)

- Motor: **MySQL 8.0**.
- Se utiliza una base de datos centralizada (`jobly_db`), inicializada automáticamente desde `init/01-jobly.sql`.
- El diagrama entidad-relación en 3FN va en `docs/erd/` (exportado en PNG y en el formato fuente).
- Reglas de 3FN y de diseño: ver `docs/base-de-datos.md`.


## Modalidad de vacantes

`vacantes.modalidad` identifica `presencial`, `hibrido` o `remoto`. En una base existente, ejecuta una sola vez `migrations/20261130-vacantes-modalidad.sql` antes de reconstruir el servicio Jobs. La migracion conserva las vacantes remotas, clasifica las demas como presenciales y marca las dos vacantes semilla (`vac-01` y `vac-02`) como hibridas.


## Credenciales de usuario

`usuarios.hash_contrasena` queda reservado para guardar el hash codificado que el backend generara y verificara con `PasswordHasher<TUser>`; no guarda contrasenas ni sales por separado. La columna admite `NULL` para perfiles semilla sin credenciales. En una base existente, ejecuta una sola vez `migrations/20261130-usuarios-hash-contrasena.sql`.

Las sesiones usan tokens aleatorios en cookie `HttpOnly`. MySQL guarda solo el SHA-256 del token en `sesiones_usuario`, con vencimiento de siete dias; nunca se guarda el token original. En una base existente, ejecuta una sola vez `migrations/20261130-sesiones-usuario.sql`.

En el mismo registro se guardan las versiones del Aviso de privacidad y los Terminos aceptadas, junto con la fecha UTC del consentimiento. Los perfiles de muestra dejan estos campos en `NULL`.

La recuperacion usa `tokens_recuperacion_contrasena`: conserva unicamente SHA-256 en `CHAR(64)` ASCII binario, vence a los 20 minutos y registra `usado_en`. En una base existente, ejecuta una sola vez `migrations/20261130-recuperacion-contrasena.sql`.
