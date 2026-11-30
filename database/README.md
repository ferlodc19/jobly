# Base de Datos — Jobly (MySQL)

- Motor: **MySQL 8.0**.
- Se utiliza una base de datos centralizada (`jobly_db`), inicializada automáticamente desde `init/01-jobly.sql`.
- El diagrama entidad-relación en 3FN va en `docs/erd/` (exportado en PNG y en el formato fuente).
- Reglas de 3FN y de diseño: ver `docs/base-de-datos.md`.


## Modalidad de vacantes

`vacantes.modalidad` identifica `presencial`, `hibrido` o `remoto`. En una base existente, ejecuta una sola vez `migrations/20261130-vacantes-modalidad.sql` antes de reconstruir el servicio Jobs. La migracion conserva las vacantes remotas, clasifica las demas como presenciales y marca las dos vacantes semilla (`vac-01` y `vac-02`) como hibridas.
