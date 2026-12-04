// Servidor local para testar: site (public/) + API (api/[...rota].js) em http://localhost:3000
const http = require("http");
const fs = require("fs");
const path = require("path");
const handler = require("../api/[...rota].js");
const PUB = path.join(__dirname, "..", "public");
const TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".png": "image/png",
  ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json" };

http.createServer((req, res) => {
  res.status = (c) => { res.statusCode = c; return res; };
  res.send = (b) => res.end(b);
  const p = new URL(req.url, "http://x").pathname;
  if (p.startsWith("/api/")) return handler(req, res);
  let f = path.normalize(path.join(PUB, p.endsWith("/") ? p + "index.html" : p));
  if (!f.startsWith(PUB) || !fs.existsSync(f) || !fs.statSync(f).isFile()) {
    res.statusCode = 404; return res.end(fs.readFileSync(path.join(PUB, "404.html")));
  }
  res.setHeader("Content-Type", TIPOS[path.extname(f)] || "application/octet-stream");
  res.end(fs.readFileSync(f));
}).listen(process.env.PORT || 3000, () => console.log("http://localhost:" + (process.env.PORT || 3000)));
