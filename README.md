# Tablero de notas

Proyecto de práctica del curso de Docker: una interfaz web, una API en Node.js y una base de datos PostgreSQL. Los tres servicios están descritos en `compose.yaml` y arrancan con un solo comando.

```text
Ejecutar:       docker compose up -d
Interfaz:       http://localhost:8080
API:            http://localhost:3000
Base de datos:  sin acceso desde fuera; solo se conecta la API
```

## Ejecución

`docker compose up -d`

## Configuración

Los servicios leen su configuración de las variables de entorno:

- `DATABASE_URL` — API: la dirección de la base de datos, por ejemplo `postgresql://postgres:password@db:5432/notes`.
- `DB_PASSWORD_FILE` — API: la ruta al archivo con la contraseña de la base de datos; si está definida, la contraseña se toma del archivo y no de `DATABASE_URL`.
- `PORT` — API: el puerto dentro del contenedor; por defecto, 3000.
- `TITLE` — interfaz: el título sobre las notas; sin ella, no hay título.
- `COLOR` — interfaz: el color de los botones, por ejemplo `blue`; sin ella, los botones no tienen color.
- `API_URL` — interfaz: la dirección de la API; por defecto, `http://api:3000` (definida en `web/Dockerfile`).

## Direcciones de la API

- `GET /notes` — todas las notas, JSON: `[{"id":1,"text":"Comprar leche"}]`.
- `GET /notes/<número>` — una nota; si no existe, 404.
- `POST /notes` con JSON `{"text":"…"}` — una nota nueva.
