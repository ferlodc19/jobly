# Contrato de API propuesto para el frontend

**Estado:** borrador para revisar con el equipo. Define el intercambio HTTP entre React y el gateway; no selecciona ni modifica el esquema de base de datos.

## Reglas compartidas

- El frontend llama únicamente al gateway, usando `VITE_API_URL` (en desarrollo, `http://localhost:5000`).
- Rutas con prefijo `/api/` y JSON en `camelCase`, compatible con los tipos TypeScript actuales.
- Las listas usan paginación: `{ "items": [], "page": 1, "pageSize": 20, "total": 0 }`.
- Los errores usan una respuesta uniforme: `{ "code": "validation_error", "message": "Revisa los datos enviados.", "fieldErrors": { "email": "El correo no es válido." } }`.
- Nunca devolver ni registrar contraseñas. El equipo debe acordar el mecanismo de sesión y almacenamiento seguro antes de implementar autenticación.

## Identity — acceso y cuentas

| Método y ruta propuesta | Uso | Entrada principal |
|---|---|---|
| `POST /api/identity/register` | Crear cuenta | `name`, `email`, `password`, aceptación/versiones de privacidad y términos |
| `POST /api/identity/login` | Iniciar sesión | `email`, `password` |
| `POST /api/identity/password/forgot` | Solicitar recuperación | `email`; responder igual exista o no la cuenta |
| `POST /api/identity/password/reset` | Cambiar contraseña con token | `token`, `newPassword` |
| `GET /api/identity/me` | Consultar sesión actual | Sin cuerpo |

Respuestas esperadas: `201` al registrar, `200` al iniciar sesión/consultar perfil y `202` al solicitar recuperación. No incluir contraseñas en respuestas. Transporte de sesión (cookie segura o token) queda pendiente de acuerdo del equipo; no guardar credenciales o tokens en `localStorage`.

## Companies — listado y perfil

| Método y ruta propuesta | Uso | Parámetros |
|---|---|---|
| `GET /api/companies` | Buscar empresas | `q`, `l`, `page`, `pageSize` |
| `GET /api/companies/{slug}` | Ver perfil | `slug` de la ruta |

Tanto el listado como el detalle devuelven el mismo modelo `Company` en camelCase: `id`, `slug`, `name`, `logoUrl`, `industry`, `hq`, `size`, `founded`, `type`, `website`, `description`, `rating`, `recommendPct`, `ceoApprovalPct`, `subratings` y `counts`. Los campos que no existan en SQL (`description`) o sean nulos (`logoUrl`, `founded`, `type`, `website`) se envían como `null` o se omiten; el mapper los convierte a propiedades opcionales. `subratings` y `counts` deben conservar las claves definidas por TypeScript (`cultura`, `diversidad`, `conciliacion`, `direccion`, `sueldo`, `carrera`; `reviews`, `jobs`, `salaries`, `interviews`).

## Jobs — búsqueda, detalle y guardados

| Método y ruta propuesta | Uso | Parámetros |
|---|---|---|
| `GET /api/jobs` | Buscar vacantes | `q`, `l`, `remote`, `page`, `pageSize` |
| `GET /api/jobs/{id}` | Ver detalle de vacante | `id` |
| `GET /api/jobs/saved` | Listar guardados de la sesión | `page`, `pageSize` opcionales |
| `PUT /api/jobs/{id}/saved` | Guardar vacante (idempotente) | Sin cuerpo |
| `DELETE /api/jobs/{id}/saved` | Quitar guardado | Sin cuerpo |

La respuesta de vacantes usa un DTO de API normalizado a camelCase: `id`, `title`, `location`, `company` (`id`, `slug`, `name`, `logoUrl`, `rating`, `industry`, `hq`, `size`), `remote`, `salaryMin`, `salaryMax`, `salarySource`, `quickApply`, `externalUrl`, `skills`, `lookingFor`, `responsibilities`, `postedAt` y `status`. `salaryMin` y `salaryMax` admiten `null`; el frontend ya muestra rangos incompletos o sueldo no especificado. `status` en API se limita inicialmente a `open` o `closed`. `applyMethod` se deriva en el frontend: si hay `externalUrl` no vacío, el método es `external` y prevalece sobre `quickApply`; de lo contrario es `quick` y se conserva el valor de `quickApply`. `quickApply` describe la vía de candidatura dentro de Jobly, no determina si una vacante está abierta; la interfaz debe seguir usando `status` para eso.

El resumen `company` es necesario para las tarjetas y el detalle de vacante. Su obtención entre los servicios debe respetar la regla de arquitectura de no leer directamente la base de datos de otro servicio.

### Mapeo pendiente entre `Job` y MySQL

El JSON de la API debe representar el modelo de frontend en camelCase; no se debe serializar directamente la fila SQL. Antes de habilitar `GET /api/jobs`, el equipo debe confirmar estas reglas de traducción:

| SQL (`vacantes`) | Campo de API / frontend | Decisión pendiente |
|---|---|---|
| `id`, `empresa_id` | `id`, `company.id` | IDs opacos y consistentes con las respuestas de empresas, reseñas y salarios. `company.slug` debe coincidir con `empresas.slug` para construir el enlace al perfil. |
| Join/API de empresa | `company` | Incluir `id`, `slug`, `name`, `logoUrl`, `rating`, `industry`, `hq` y `size` que utiliza la vista. El resumen debe tener los mismos IDs y nombres que `GET /api/companies`. |
| `es_remoto` | `remote`; el mapper deriva `modality` | `true` se muestra como remoto y `false` como presencial. SQL no distingue híbrido; el API inicial no debe inventarlo. |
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

## Resume y Applications — CV y postulaciones

Estas rutas son una propuesta para acordar con el equipo de backend; no implican cambios al esquema de base de datos. Deben requerir una sesión válida y operar sobre la persona autenticada, sin aceptar un `userId` enviado por el cliente.

| Método y ruta propuesta | Uso | Entrada principal |
|---|---|---|
| `GET /api/identity/me/resume` | Consultar el CV estructurado | Sin cuerpo |
| `PUT /api/identity/me/resume` | Crear o actualizar experiencia, estudios y habilidades | `experience`, `education`, `skills` |
| `POST /api/identity/me/resume/file` | Subir un CV PDF opcional | `multipart/form-data`, archivo con límite de tamaño acordado |
| `DELETE /api/identity/me/resume/file` | Eliminar el archivo de CV | Sin cuerpo |
| `GET /api/applications` | Listar postulaciones propias | `status`, `page`, `pageSize` |
| `POST /api/jobs/{id}/applications` | Postularse a una vacante Jobly | `answers` y referencia del CV opcional |
| `GET /api/applications/{id}` | Consultar estado y detalle de una postulación propia | `id` de ruta |

La respuesta de postulación debe incluir `id`, `jobId`, `status`, `createdAt`, `channel`, `answers` y, si se adjuntó, una referencia segura al CV usado. El servidor valida que la vacante siga abierta, evita postulaciones duplicadas según la regla que acuerde el equipo y crea la postulación con estado inicial `sent`. Nunca debe exponer el archivo mediante una URL pública permanente. Para vacantes externas, el frontend dirige a la persona al sitio indicado y no debe presentarlo como una postulación recibida por Jobly.

## Códigos HTTP

- `200`: consulta o actualización con cuerpo.
- `201`: recurso creado.
- `204`: operación exitosa sin cuerpo, por ejemplo quitar un guardado.
- `400`: validación fallida; incluir `fieldErrors` cuando aplique.
- `401`: sesión ausente o inválida.
- `404`: recurso inexistente.
- `409`: conflicto, por ejemplo correo ya registrado.

## Pendiente de acuerdo antes de conectar el frontend

1. Confirmar nombres de rutas, respuestas y campos con quienes implementan los servicios.
2. Elegir el mecanismo de sesión y el flujo de renovación/cierre.
3. Acordar cómo registrar la versión aceptada de los términos y del aviso sin imponer tablas ni migraciones desde este documento.
4. Confirmar paginación, filtros y orden predeterminado.
5. Confirmar la política de tamaño, tipos de archivo, almacenamiento y retención de CV antes de habilitar subidas.
6. Publicar ejemplos de respuestas JSON para que frontend y backend puedan trabajar en paralelo.

Reseñas, entrevistas, sueldos y OAuth de Google quedan fuera del primer contrato. Las postulaciones y el CV estructurado se incluyen como propuesta para acordar con el equipo antes de implementarlos.
