# Arquitectura

```
Navegador (React) ──► API Gateway (YARP :5000) ──► Identity   :5101
                                                ├─► Companies  :5102
                                                ├─► Jobs       :5103
                                                ├─► Reviews    :5104
                                                └─► Salaries   :5105
                          MySQL 8.0 (una BD por servicio) · RabbitMQ (eventos)
```

| Servicio | Responsabilidad | Ruta por el gateway | Basea de datos |
|---|---|---|---|
| Identity | registro, login, perfil, habilidades | `/api/identity` | `jobly_identity` |
| Companies | perfil de empresa, sector, ubicación, seguidores | `/api/companies` | `jobly_companies` |
| Jobs | vacantes, búsqueda, guardadas, candidaturas | `/api/jobs` | `jobly_jobs` |
| Reviews | reseñas, calificaciones, votos, entrevistas | `/api/reviews` | `jobly_reviews` |
| Salaries | sueldos reportados y estimaciones | `/api/salaries` | `jobly_salaries` |

## Reglas

- El frontend solo llama al gateway.
- Un servicio **nunca** lee la base de datos de otro. Si necesita datos ajenos, usa su API REST o guarda solo el ID (`empresa_id`).
- Cambios que deben propagarse en segundo plano (p. ej. reseña publicada → recalcular calificación de la empresa) se envían como eventos por RabbitMQ (carpeta `Events/` de cada servicio).
- Identity emite la cookie opaca `jobly.session` con flags HttpOnly, Secure y SameSite=Lax. El gateway conserva la cookie al enrutar; Jobs consulta a Identity por HTTP para validar las operaciones protegidas y nunca confia en un `userId` enviado por el cliente.
- El alcance de la cookie es `/api` para que el navegador la envie a `/api/identity` y `/api/jobs`, pero no a las rutas de la interfaz web. Los demas servicios aun no tienen flujos autenticados.
- Comprobación de salud: `GET /health` en cada servicio.

## Estructura interna de cada servicio

`Domain/` entidades · `Data/` DbContext y migraciones · `Endpoints/` rutas de la API · `Events/` publicación y consumo de eventos.

## Reviews conectado

Reviews valida sesiones consultando Identity y obtiene nombres/slugs de empresas mediante el endpoint interno de Companies. Solo Reviews consulta `resenas`. Las reseñas nuevas quedan pendientes; el listado público incluye únicamente filas aprobadas y `/api/reviews/mine` muestra las propias con su estado. La interfaz no expone la identidad del autor. La moderación de contenido se debe habilitar antes de operar una comunidad pública.
