// Servidor mínimo do Vendas em Dia: entrega o index.html em qualquer rota.
const http = require("http");
const fs = require("fs");
const path = require("path");

const pagina = fs.readFileSync(path.join(__dirname, "index.html"));
const porta = process.env.PORT || 3000;

http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    return res.end();
  }
  if (req.url === "/saude") {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("ok");
  }
  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  });
  res.end(req.method === "HEAD" ? undefined : pagina);
}).listen(porta, () => console.log("Vendas em Dia no ar na porta " + porta));
