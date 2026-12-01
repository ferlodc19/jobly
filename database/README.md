# Base de Datos — Jobly (MySQL)

- Motor: **MySQL 8.0**.
- Se utiliza una base de datos centralizada (`jobly_db`), inicializada automáticamente desde `init/01-jobly.sql`.
- El diagrama entidad-relación en 3FN va en `docs/erd/` (exportado en PNG y en el formato fuente).
- Reglas de 3FN y de diseño: ver `docs/base-de-datos.md`.


## Modalidad de vacantes

`vacantes.modalidad` identifica `presencial`, `hibrido` o `remoto`. En una base existente, ejecuta una sola vez `migrations/20261130-vacantes-modalidad.sql` antes de reconstruir el servicio Jobs. La migracion conserva las vacantes remotas, clasifica las demas como presenciales y marca las dos vacantes semilla (`vac-01` y `vac-02`) como hibridas.



## Mejoras de búsqueda: ubicación y salario

La migración `20261130-vacantes-filtros.sql` complementa la migración de modalidad y agrega información para mejorar los filtros de búsqueda de empleo.

### Ubicación estructurada
- `ciudad`: ciudad donde se encuentra la vacante.
- `estado_region`: estado o región.
- `pais`: país de la vacante.

Estos campos permiten realizar búsquedas geográficas más precisas sin depender únicamente del texto de `ubicacion`.

### Información salarial
- `moneda`: moneda del salario (por defecto MXN).
- `periodo_sueldo`: periodo de pago (`mensual`, `anual` o `por_hora`).

### Integridad de datos
- `chk_vacantes_rango_salarial`: evita registrar un sueldo máximo menor que el sueldo mínimo, cuando ambos valores están definidos.

### Índices
- `idx_vacantes_estado_sueldo_min`: facilita consultas de vacantes por estado y salario mínimo.

### Orden de migraciones

En bases de datos existentes, ejecutar en este orden:

1. `migrations/20261130-vacantes-modalidad.sql`
2. `migrations/20261130-vacantes-filtros.sql`

Las migraciones deben ejecutarse una sola vez sobre la base de datos correspondiente.

## CV y postulaciones internas

`curriculos` guarda un CV estructurado por cuenta: titular, resumen, teléfono opcional, habilidades, experiencia y educación. Identity es dueño de esos datos. `postulaciones` registra el correo de la cuenta, teléfono opcional, carta opcional y un snapshot JSON del CV enviado, para que futuras ediciones del perfil no alteren candidaturas anteriores. El CV no tiene URL pública y todavía no se cargan archivos PDF.

Para bases existentes, aplica primero las migraciones de usuarios y vacantes y la migración `migrations/20261130-postulaciones-contacto.sql` si aún no está aplicada. Luego ejecuta `migrations/20261130-cv-perfil.sql` desde la raíz del repositorio:

```powershell
Get-Content -Raw .\database\migrations\20261130-cv-perfil.sql | docker compose exec -T mysql sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" jobly_db'
```

La migración crea `curriculos`, agrega `correo_contacto` y `cv_snapshot` si faltan, completa el correo de postulaciones existentes desde `usuarios` y asegura que el teléfono sea opcional. En instalaciones nuevas, `init/01-jobly.sql` incluye el esquema completo y no se necesita aplicar esta migración.