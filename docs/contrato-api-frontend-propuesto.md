# Contrato de API del frontend

**Estado:** Companies, Jobs, Identity, guardados, CV estructurado y postulaciones internas implementados. La carga privada de archivos CV y las funciones restantes quedan para fases posteriores.

## Reglas compartidas

- El frontend llama únicamente al gateway, usando `VITE_API_URL` (en desarrollo, `http://localhost:5000`).
- Rutas con prefijo `/api/` y JSON en `camelCase`, compatible con los tipos TypeScript actuales.
- Las listas usan paginación: `{ "items": [], "page": 1, "pageSize": 20, "total": 0 }`.
- Los errores usan una respuesta uniforme: `{ "code": "validation_error", "message": "Revisa los datos enviados.", "fieldErrors": { "email": "El correo no es válido." } }`.
- Nunca devolver ni registrar contrasenas. La sesion se transporta en cookie HttpOnly; el frontend no la lee ni guarda el token en localStorage.

## Identity — acceso y cuentas

| Método y ruta propuesta | Uso | Entrada principal |
|---|---|---|
| `POST /api/identity/register` | Crear cuenta | `name`, `email`, `password`, `legalConsent` |
| `POST /api/identity/login` | Verificar credenciales e iniciar sesion | `email`, `password` |
| `POST /api/identity/password/forgot` | Solicitar recuperacion por correo | `email`; siempre responde `200` generico |
| `POST /api/identity/password/reset` | Cambiar contrasena con token | `token`, `newPassword`; token de un uso y 20 minutos |
| `GET /api/identity/me` | Consultar sesion actual | Cookie de sesion |
| `GET /api/identity/cv` | Consultar el CV propio; devuelve `null` cuando no existe | Cookie de sesión |
| `PUT /api/identity/cv` | Crear o actualizar el CV estructurado | `title`, `summary`, `phone`, `skills`, `experience`, `education` |
| `POST /api/identity/logout` | Cerrar sesion y revocar el token | Sin cuerpo |

Registro devuelve `201`; login devuelve `200` si la contrasena coincide y `401` con un mensaje generico si no coincide. Registro e inicio de sesion emiten la cookie `jobly.session` con flags HttpOnly, Secure y SameSite=Lax, alcance `/api` y vencimiento de siete dias. MySQL guarda solo el SHA-256 del token en `sesiones_usuario`; `/me` valida la sesion y `/logout` la revoca. Jobs reenvia la cookie a Identity por una solicitud HTTP interna a `/api/identity/me` antes de cualquier operacion de guardados; el identificador de usuario siempre proviene de esa respuesta, no de un campo del cliente. Los demas servicios aun no tienen flujos autenticados. Las respuestas contienen solo `id`, `name` y `email`. El hash de la contrasena se genera con `PasswordHasher<Account>` (Identity V3, PBKDF2 con 210,000 iteraciones). Los perfiles de muestra tienen el hash `NULL` y no pueden iniciar sesion. El cliente usa `credentials: include`; no debe intentar leer la cookie ni guardar el token en `localStorage`.
`password/forgot` devuelve siempre el mismo `200` para evitar revelar si el correo tiene cuenta; el enlace se entrega por SMTP local Mailpit. El endpoint depende de `IPasswordResetEmailSender`, cuya implementación actual es `SmtpPasswordResetEmailSender`; se puede reemplazar por una implementación que use la API HTTP del proveedor cuando este se elija. El token aleatorio de 32 bytes solo se incluye en el enlace y nunca en la respuesta HTTP ni en los logs. `password/reset` compara SHA-256, marca `usado_en`, cambia el hash de contraseña e invalida todas las sesiones activas del usuario en una transacción.


| Metodo y ruta implementados | Uso | Parametros |
|---|---|---|
| `GET /api/companies` | Buscar empresas | `q`, `l`, `page`, `pageSize` |
| `GET /api/companies/{slug}` | Ver perfil | `slug` de la ruta |

Tanto el listado como el detalle devuelven el modelo `Company` en camelCase: `id`, `slug`, `name`, `logoUrl`, `industry`, `hq`, `size`, `founded`, `type`, `website`, `rating`, `recommendPct`, `ceoApprovalPct`, `subratings` y `counts`. `description` no existe en SQL y se omite; los campos opcionales nulos se serializan como `null`. Las claves de `subratings` y `counts` coinciden con los tipos TypeScript. Companies tambien expone los endpoints internos `GET /internal/companies/summaries?ids=...` y `GET /internal/companies/search-ids?q=...` para que Jobs resuelva empresas por HTTP.

## Jobs — búsqueda, detalle y guardados

| Metodo y ruta implementados | Uso | Parametros |
|---|---|---|
| `GET /api/jobs` | Buscar vacantes | `q`, `l`, `modality`, `companyId`, `status`, `page`, `pageSize` |
| `GET /api/jobs/{id}` | Ver detalle de vacante | `id` |
| `GET /api/jobs/saved` | Listar guardados de la sesión | `page`, `pageSize` opcionales |
| `PUT /api/jobs/{id}/saved` | Guardar vacante (idempotente) | Sin cuerpo |
| `DELETE /api/jobs/{id}/saved` | Quitar guardado | Sin cuerpo |

Los tres endpoints de guardados requieren una sesiÃ³n vÃ¡lida. Jobs valida la cookie de sesiÃ³n consultando `/api/identity/me`; el usuario siempre se obtiene de esa sesiÃ³n y nunca de un `userId` enviado por el cliente. Los guardados se guardan en `vacantes_guardadas` y el listado usa paginaciÃ³n.

La respuesta de vacantes usa un DTO normalizado a camelCase: `id`, `title`, `location`, `company` (`id`, `slug`, `name`, `logoUrl`, `rating`, `industry`, `hq`, `size`), `modality`, `salaryMin`, `salaryMax`, `salarySource`, `quickApply`, `externalUrl`, `skills`, `lookingFor`, `responsibilities`, `postedAt` y `status`. Los salarios admiten `null`; `status` se limita a `open` o `closed`. El frontend deriva `applyMethod`: una URL externa HTTP/HTTPS valida prevalece sobre `quickApply`. `q` busca en titulo, habilidades, requisitos, funciones y empresas; `l` busca en la ubicacion, y `modality` acepta `presencial`, `hibrido` o `remoto`.

Jobs no consulta directamente la tabla `empresas`: solicita los resumenes requeridos al endpoint interno `GET /internal/companies/summaries?ids=...` y ensambla la respuesta. El frontend usa `GET /api/companies` y `GET /api/companies/{slug}`.

### Mapeo aplicado entre `Job` y MySQL

Los endpoints de Jobs devuelven el DTO de frontend normalizado en camelCase con las reglas de traduccion siguientes:

| SQL (`vacantes`) | Campo de API / frontend | Regla aplicada |
|---|---|---|
| `id`, `empresa_id` | `id`, `company.id` | IDs opacos y consistentes con las respuestas de empresas, reseñas y salarios. `company.slug` debe coincidir con `empresas.slug` para construir el enlace al perfil. |
| API interna de Companies | `company` | Jobs obtiene el resumen por HTTP para no consultar directamente la tabla `empresas`. |
| `modalidad` (`presencial`, `hibrido`, `remoto`) | `modality` y `remote` en el modelo de UI | El API devuelve la modalidad explicita. El mapper conserva `remote` como dato derivado (`true` solo para `remoto`); el filtro usa `modality`. |
| No hay columnas | `schedule`, `experienceLevel` del modelo de UI | No se incluyen en el DTO inicial y el mapper los deja como `null`; agregar filtros reales cuando exista fuente acordada. |
| `sueldo_min`, `sueldo_max` nullable | `salaryMin`, `salaryMax` nullable | Devolver nulos y mostrar sueldo parcial o no especificado. |
| `fuente_sueldo` (`empleador`, `estimacion`) | `salarySource` (`employer`, `estimate`) | El backend traduce el enum SQL al enum inglés de API/TypeScript. |
| `candidatura_rapida`, `url_postulacion_externa` | `quickApply`, `externalUrl` | En el frontend, URL externa válida prevalece y define `applyMethod: external`; si no, `applyMethod: quick`. |
| `publicada_en`, `estado` (`abierta`, `cerrada`) | `postedAt`, `status` (`open`, `closed`) | Serializar fecha como ISO 8601 y traducir estado. `postedDaysAgo` y la etiqueta corta se calculan en el mapper. |
| JSON `habilidades`, `buscamos`, `funciones` | `skills`, `lookingFor`, `responsibilities` | Devolver arreglos JSON, no cadenas con JSON escapado. |

### Mapeo de `Company` y MySQL

| SQL (`empresas`) | API / frontend | Regla |
|---|---|---|
| `id`, `slug`, `nombre` | `id`, `slug`, `name` | Conservar IDs y slug; `name` traduce el nombre de columna. El slug es la clave de la ruta de detalle. |
| `url_logo` | `logoUrl` | `null` cuando no hay logo. |
| `sector`, `sede`, `tamano` | `industry`, `hq`, `size` | Renombrar; no inferir valores de otros campos. |
| `anio_fundacion`, `tipo_empresa`, `sitio_web` | `founded`, `type`, `website` | Renombrar; respetar SQL `NULL`. |
| No existe | `description` | Omitir o enviar `null`; no generar una descripción en el mapper. |
| `calificacion`, `pct_recomienda`, `pct_aprueba_director` | `rating`, `recommendPct`, `ceoApprovalPct` | Convertir decimales de MySQL a números JSON. Conservar escala/unidad porcentual de 0 a 100 para porcentajes. |
| `cal_cultura`, `cal_diversidad`, `cal_conciliacion`, `cal_direccion`, `cal_sueldo`, `cal_carrera` | `subratings.cultura`, `diversidad`, `conciliacion`, `direccion`, `sueldo`, `carrera` | Agrupar las seis columnas con sus nombres estables. |
| `total_resenas`, `total_vacantes`, `total_sueldos`, `total_entrevistas` | `counts.reviews`, `jobs`, `salaries`, `interviews` | Agrupar y renombrar. Mientras SQL sea la fuente, devolver esos conteos almacenados; acordar su actualización con backend. |
| `color_avatar` | Sin campo en `Company` | No forma parte del modelo de UI actual; el resumen visual de vacante genera una insignia de respaldo en el mapper. |

`GET /api/companies` y `GET /api/companies/{slug}` usan este mismo DTO; el listado también devuelve `{ items, page, pageSize, total }`. Los IDs de los mocks actuales no coinciden con los IDs semilla de MySQL; al activar la API, no se deben mezclar registros mock con registros API en una misma relación.

## CV y postulaciones

| Método y ruta implementados | Uso | Entrada principal |
|---|---|---|
| `GET /api/identity/cv` | Consultar el CV propio; devuelve `null` cuando no existe | Cookie de sesión |
| `PUT /api/identity/cv` | Crear o actualizar titular, resumen, teléfono opcional, habilidades, experiencia y educación | `title`, `summary`, `phone`, `skills`, `experience`, `education` |
| `GET /api/jobs/applications` | Listar postulaciones propias enriquecidas con vacante y empresa | `page`, `pageSize` |
| `POST /api/jobs/{id}/apply` | Registrar candidatura a vacante interna abierta | `phone` opcional y `coverLetter` opcional |

El CV pertenece a Identity y se consulta por la cookie de sesión. Jobs valida esa misma sesión con Identity, obtiene internamente el CV y guarda el correo de la cuenta más un `cv_snapshot` en la postulación. El cliente no puede enviar `userId`, `email` ni una copia arbitraria del CV. Para postularse es necesario tener un CV guardado; el teléfono puede dejarse vacío. Los duplicados, vacantes cerradas y externas responden `409`. Las vacantes externas se abren en el sitio de la empresa y no se registran como candidaturas de Jobly.

El snapshot conserva la versión enviada aunque se edite después el CV del perfil. El CV no tiene una URL pública y las candidaturas todavía no se entregan a empresas porque falta el portal de empleadores. No se almacenan PDF en esta fase.
## Códigos HTTP

- `200`: consulta o actualización con cuerpo.
- `201`: recurso creado.
- `204`: operación exitosa sin cuerpo, por ejemplo quitar un guardado.
- `400`: validación fallida; incluir `fieldErrors` cuando aplique.
- `401`: sesión ausente o inválida.
- `404`: recurso inexistente.
- `409`: conflicto, por ejemplo correo ya registrado.

## Siguientes fases

1. Definir almacenamiento privado y límites de PDF antes de habilitar cargas.
2. Crear el portal de empresas con autorización para consultar candidaturas y snapshots.
3. Implementar moderación administrativa y votos de utilidad para reseñas; conectar entrevistas y sueldos.
4. Publicar ejemplos de respuesta para los endpoints que siguen en desarrollo.

## Reseñas

| Método y ruta implementados | Uso | Entrada |
|---|---|---|
| `GET /api/reviews?companyId=&page=&pageSize=` | Lista reseñas aprobadas de una empresa | ID de empresa y paginación |
| `GET /api/reviews/mine?page=&pageSize=` | Lista reseñas propias, incluidos sus estados | Cookie de sesión y paginación |
| `POST /api/reviews` | Envía una reseña para moderación | `companyId`, `rating`, `title`, `pros`, `cons`, `jobTitle`, `location`, `employmentStatus`, `recommends`, `approvesCeo`, `outlook` |

Identity valida la cookie HttpOnly; el autor nunca se acepta desde el cuerpo de la solicitud. La API traduce los enums de SQL al modelo camelCase en inglés. Las nuevas filas quedan en `pendiente`; el listado público solo consulta `aprobada`, y el listado privado permite al autor ver el estado. El DTO público no incluye identidad del autor. La moderación administrativa y la votación de utilidad siguen pendientes; por ahora el flujo no ofrece una acción de aprobación.
