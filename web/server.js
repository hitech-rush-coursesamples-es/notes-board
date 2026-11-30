const express = require("express");
const app = express();
app.use(express.static("public", { index: false }));  // los archivos de public/ se leen del disco en cada petición
app.use(express.json());

// Interfaz web del tablero de notas: sirve la página y reenvía a la API sus peticiones de notas
const fs = require("fs");

const title = process.env.TITLE;  // valor de la variable de entorno TITLE
const color = process.env.COLOR;  // color de los botones, por ejemplo blue o #2a7ae2
const apiUrl = process.env.API_URL;  // dirección de la API; por defecto la define el Dockerfile

function escapeHtml(text) {
  return String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}

// Página principal: el servidor inserta el título de TITLE y el color de los botones de COLOR en cada petición
app.get("/", (req, res) => {
  let html = fs.readFileSync("public/index.html", "utf8");
  html = html.replace(/<h1 id="title">[^<]*<\/h1>/, () => `<h1 id="title">${escapeHtml(title ?? "")}</h1>`);
  if (color) {
    html = html.replace('<style id="color"></style>', () => `<style id="color">button { background: ${escapeHtml(color)}; color: white; }</style>`);
  }
  res.type("html").send(html);
});

// Petición a la API; si falla, una línea en el registro y null
async function callApi(method, pathname, body) {
  try {
    const response = await fetch(apiUrl + pathname, {
      method,
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status >= 500) {
      console.error("API request failed: HTTP " + response.status);
      return null;
    }
    return response;
  } catch (err) {
    let cause = err.cause || err;
    if (cause.errors && cause.errors.length) {
      // Node junta en un solo error el rechazo de un nombre con dos direcciones (IPv6 e IPv4): nos quedamos con IPv4
      cause = cause.errors.find((e) => e.address && !e.address.includes(":")) || cause.errors[0];
    }
    console.error("API request failed: " + (cause.message || cause.code || err.message));
    return null;
  }
}

async function forward(res, response) {
  if (!response) {
    return res.status(502).json({ error: "API unavailable" });
  }
  res.status(response.status).type("json").send(await response.text());
}

app.get("/api/notes", async (req, res) => forward(res, await callApi("GET", "/notes")));
app.post("/api/notes", async (req, res) => forward(res, await callApi("POST", "/notes", { text: req.body?.text })));
// Enlace a una nota, por ejemplo http://localhost:8080/notes/3
app.get("/notes/:id", async (req, res) => forward(res, await callApi("GET", "/notes/" + encodeURIComponent(req.params.id))));

// docker stop y Ctrl+C en docker compose up: terminar al instante y con código 0
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => process.exit(0));

app.listen(80, () => console.log("Interfaz web del tablero iniciada"));
