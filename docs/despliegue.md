# Despliegue de Jobly en un VPS Ubuntu 24.04

Esta guía publica el frontend y el API Gateway detrás de Caddy. Caddy termina TLS y obtiene/renueva certificados automáticamente. MySQL, RabbitMQ, Mailpit y los servicios internos no publican puertos del host en el perfil de producción.

## Requisitos

- Un VPS Ubuntu 24.04 con Docker Engine y Docker Compose 2.24 o posterior (el override usa la etiqueta `!reset`).
- Un dominio cuyo registro DNS `A` apunte a la IP pública del VPS. Si existe un registro `AAAA`, también debe apuntar a una IPv6 que llegue al servidor.
- Los puertos TCP 80 y 443 abiertos en el firewall del VPS y del proveedor.
- Acceso al repositorio y espacio suficiente para las imágenes y los volúmenes persistentes.

## Configurar el dominio y los secretos

En el repositorio, crea `.env` a partir de `.env.example`. No subas `.env` al repositorio. Asigna claves únicas y fuertes a `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD`, `RABBITMQ_PASSWORD` y `JWT_KEY`; usa una contraseña sintética diferente para `MODERATOR_SEED_PASSWORD` si habilitas la cuenta moderadora.

Configura también las variables de producción:

```dotenv
APP_DOMAIN=empleos.example.com
CORS_ALLOWED_ORIGINS=https://empleos.example.com
VITE_API_URL=https://empleos.example.com
FRONTEND_URL=https://empleos.example.com/acceso
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_FROM_ADDRESS=no-reply@example.com
SMTP_FROM_NAME=Jobly
SMTP_ENABLE_SSL=true
SMTP_USERNAME=usuario-smtp
SMTP_PASSWORD=secreto-del-proveedor
```

`CORS_ALLOWED_ORIGINS` acepta varios orígenes separados por coma y no debe incluir rutas. `VITE_API_URL` y `FRONTEND_URL` deben usar el dominio HTTPS público. El SMTP configurado se usa para recuperación de contraseñas; las alertas de vacantes todavía envían únicamente a Mailpit local.

La cookie se estandariza como `jobly_session` con `Path=/`; después de la primera actualización, los usuarios deberán iniciar sesión otra vez para recibir la cookie nueva.

## Levantar el stack

Desde la raíz del repositorio, construye y arranca Compose con el perfil web y ambos archivos:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile web up -d --build
```

El build del frontend incorpora `VITE_API_URL`, por lo que vuelve a construir `frontend` cuando cambies el dominio o la URL del API. Caddy sirve el sitio en `https://APP_DOMAIN`, envía `/api/*` al Gateway y conserva las demás rutas para el frontend de una sola página.

## Comprobar el despliegue

- Visita `https://APP_DOMAIN` y comprueba que el navegador muestre un certificado TLS válido.
- Revisa `https://APP_DOMAIN/api/identity/ping` para comprobar el recorrido Caddy → Gateway → Identity y los logs de los contenedores para confirmar su inicio.
- Prueba registro, inicio/cierre de sesión y el envío de recuperación de contraseña con el proveedor SMTP configurado.
- Verifica que las cookies de sesión aparezcan como `Secure`, `HttpOnly`, `SameSite=Lax` y con `Path=/`.
- Confirma desde otra máquina que solo 80/443 están publicados; las bases de datos, el broker y las APIs internas deben quedar accesibles únicamente dentro de la red de Compose.

Para revisar el proxy, consulta `docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f caddy`. Conserva los volúmenes `mysqldata`, `caddy_data` y `caddy_config`: contienen la base de datos y el estado/certificados de Caddy. Configura copias de seguridad periódicas antes de actualizar o reemplazar el VPS.

## Actualizar la aplicación

Trae los cambios aprobados al VPS y vuelve a ejecutar el comando de Compose anterior. Antes de actualizar el esquema MySQL, aplica las migraciones pendientes siguiendo el orden y las instrucciones de `database/README.md`. Haz una copia de seguridad de la base de datos antes de cualquier migración.
