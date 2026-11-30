// API del tablero de notas: las notas se guardan en PostgreSQL; la dirección de la base de datos, en la variable DATABASE_URL
const fs = require("fs");
const http = require("http");
const { Pool } = require("pg");

const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port)) {
  console.error("Bad PORT: " + process.env.PORT);
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  console.error("Database connection failed: DATABASE_URL is not set");
  process.exit(1);
}
const databaseUrl = new URL(process.env.DATABASE_URL);
if (process.env.DB_PASSWORD_FILE) {
  // contraseña de la base de datos desde el archivo del secreto, sin el salto de línea final; tiene prioridad sobre la contraseña de DATABASE_URL
  const password = fs.readFileSync(process.env.DB_PASSWORD_FILE, "utf8").replace(/\r?\n$/, "");
  databaseUrl.password = encodeURIComponent(password);
}
const pool = new Pool({ connectionString: databaseUrl.toString() });
// Que se corte una conexión inactiva (la base de datos se detuvo o se reinició) no es un error de la petición:
// la siguiente petición se conectará de nuevo y, si la base de datos no está disponible, handle() registrará su error
pool.on("error", () => {});

// Texto del error; ante un rechazo en localhost, Node junta dos intentos (IPv6 e IPv4): nos quedamos con IPv4
function reason(err) {
  if (err.errors && err.errors.length) {
    const v4 = err.errors.find((e) => e.address && !e.address.includes(":"));
    return (v4 || err.errors[0]).message;
  }
  return err.message || err.code || String(err);
}

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body) + "\n");
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

async function handle(req, res) {
  const path = req.url.split("?")[0];
  const log = (status, note) => console.log(`${req.method} ${path} ${status}` + (note ? " " + note : ""));
  if (req.method === "GET" && path === "/") {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Notes API\n");
  }
  try {
    if (req.method === "GET" && path === "/notes") {
      const r = await pool.query("SELECT id, text FROM notes ORDER BY id");
      log(200);
      return send(res, 200, r.rows);
    }
    const one = path.match(/^\/notes\/(\d+)$/);
    if (req.method === "GET" && one) {
      const r = await pool.query("SELECT id, text FROM notes WHERE id = $1", [Number(one[1])]);
      if (r.rows.length === 0) {
        log(404, "Note not found");
        return send(res, 404, { error: "Note not found" });
      }
      log(200);
      return send(res, 200, r.rows[0]);
    }
    if (req.method === "POST" && path === "/notes") {
      let text = "";
      try {
        text = String(JSON.parse(await readBody(req)).text || "").trim();
      } catch {
        text = "";
      }
      if (!text) {
        log(400, "Empty note");
        return send(res, 400, { error: "Empty note" });
      }
      const r = await pool.query("INSERT INTO notes (text) VALUES ($1) RETURNING id, text", [text]);
      log(201);
      return send(res, 201, r.rows[0]);
    }
    log(404, "Not found");
    send(res, 404, { error: "Not found" });
  } catch (err) {
    console.error("Database error: " + reason(err));
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Internal Server Error\n");
  }
}

async function main() {
  try {
    await pool.query("CREATE TABLE IF NOT EXISTS notes (id serial PRIMARY KEY, text text NOT NULL)");
  } catch (err) {
    console.error("Database connection failed: " + reason(err));
    process.exit(1);
  }
  if (process.env.GREETING) console.log(process.env.GREETING);
  const db = databaseUrl.pathname.slice(1);
  console.log("Connected to database " + db);
  http.createServer(handle).listen(port, () => console.log("API listening on port " + port));
}

// docker stop y Ctrl+C en docker compose up: terminar al instante y con código 0
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => process.exit(0));

main();
