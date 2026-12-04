// Token de sessão assinado com HMAC-SHA256 (mesmo formato do Token.java):
// base64url("usuarioId:alunoId:expiraEm") + "." + base64url(assinatura). Validade: 8 h.
const crypto = require("crypto");
const DURACAO = 8 * 60 * 60;

function segredo() {
  const s = process.env.UNES_TOKEN_SEGREDO;
  if (!s || s.length < 32) throw new Error("UNES_TOKEN_SEGREDO ausente ou menor que 32 caracteres");
  return s;
}
const b64 = (x) => Buffer.from(x).toString("base64url");
const assinar = (corpo) => crypto.createHmac("sha256", segredo()).update(corpo).digest();

function gerar(usuarioId, alunoId) {
  const expira = Math.floor(Date.now() / 1000) + DURACAO;
  const corpo = b64(`${usuarioId}:${alunoId}:${expira}`);
  return `${corpo}.${b64(assinar(corpo))}`;
}

function validar(token) {
  if (!token) return null;
  const ponto = token.indexOf(".");
  if (ponto <= 0) return null;
  const corpo = token.slice(0, ponto);
  try {
    const recebida = Buffer.from(token.slice(ponto + 1), "base64url");
    const certa = assinar(corpo);
    if (recebida.length !== certa.length || !crypto.timingSafeEqual(recebida, certa)) return null;
    const [u, a, e] = Buffer.from(corpo, "base64url").toString("utf8").split(":").map(Number);
    if (![u, a, e].every(Number.isInteger)) return null;
    return e > Math.floor(Date.now() / 1000) ? { usuarioId: u, alunoId: a, expiraEm: e } : null;
  } catch (err) {
    if (String(err.message).includes("UNES_TOKEN_SEGREDO")) throw err;
    return null;
  }
}

module.exports = { gerar, validar };
