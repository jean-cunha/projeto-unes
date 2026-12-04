// Hash de senha PBKDF2-SHA256 no MESMO formato do SenhaUtil.java do app desktop:
// iteracoes:salt:hash (Base64). Quem se cadastra no desktop consegue entrar no site.
const crypto = require("crypto");

function conferir(senha, armazenado) {
  try {
    const [it, salt, hash] = String(armazenado).split(":");
    const esperado = Buffer.from(hash, "base64");
    const obtido = crypto.pbkdf2Sync(senha, Buffer.from(salt, "base64"), parseInt(it, 10), esperado.length, "sha256");
    return obtido.length === esperado.length && crypto.timingSafeEqual(obtido, esperado);
  } catch {
    return false;
  }
}

function gerarHash(senha) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.pbkdf2Sync(senha, salt, 120000, 32, "sha256");
  return `120000:${salt.toString("base64")}:${hash.toString("base64")}`;
}

module.exports = { conferir, gerarHash };
