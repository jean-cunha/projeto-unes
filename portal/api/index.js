// Função serverless única da Vercel: recebe tudo que começa com /api/ (via rewrite do vercel.json).
const { tratar } = require("../lib/rotas");

async function lerCorpo(req) {
  // Na Vercel, req.body é um getter que já tenta interpretar o JSON e lança erro se vier quebrado.
  let pronto;
  try { pronto = req.body; } catch { throw new Error("JSON inválido"); }
  if (pronto !== undefined && pronto !== null && pronto !== "") {
    if (typeof pronto === "object" && !Buffer.isBuffer(pronto)) return pronto;
    try { return JSON.parse(Buffer.isBuffer(pronto) ? pronto.toString("utf8") : pronto); } catch { throw new Error("JSON inválido"); }
  }
  const partes = [];
  let total = 0;
  for await (const p of req) {
    total += p.length;
    if (total > 16 * 1024) throw new Error("Requisição grande demais.");
    partes.push(p);
  }
  if (!partes.length) return {};
  try { return JSON.parse(Buffer.concat(partes).toString("utf8")); } catch { throw new Error("JSON inválido"); }
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const enviar = (status, obj) => res.status(status).setHeader("Content-Type", "application/json; charset=utf-8").send(JSON.stringify(obj));
  try {
    // O vercel.json reescreve /api/qualquer/coisa para esta função com ?rota=qualquer/coisa
    const u = new URL(req.url, "http://x");
    const rota = u.searchParams.get("rota");
    const caminho = ("/api/" + (rota !== null ? rota : u.pathname.replace(/^\/api\/?/, ""))).replace(/\/+$/, "");
    const corpo = req.method === "POST" ? await lerCorpo(req) : {};
    const [status, obj] = await tratar({ metodo: req.method, caminho, corpo, authorization: req.headers.authorization });
    enviar(status, obj);
  } catch (e) {
    if (e.message === "JSON inválido" || e.message === "Requisição grande demais.") return enviar(400, { erro: e.message });
    console.error("[api]", e.message);
    // RNF06: mensagem clara quando o banco está fora
    enviar(503, { erro: "Não foi possível acessar o banco de dados agora. Tente novamente em instantes." });
  }
};
