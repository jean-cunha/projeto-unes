// =================================================================
// UNES — funções compartilhadas: chamadas à API, sessão e formatação
// =================================================================

const CHAVE_TOKEN = "unes_token";
const CHAVE_NOME = "unes_nome";

// sessionStorage: a sessão some quando o navegador fecha (mais seguro em PC de laboratório)
const Sessao = {
  token() { try { return sessionStorage.getItem(CHAVE_TOKEN); } catch (e) { return null; } },
  nome() { try { return sessionStorage.getItem(CHAVE_NOME) || ""; } catch (e) { return ""; } },
  salvar(token, nome) {
    try { sessionStorage.setItem(CHAVE_TOKEN, token); sessionStorage.setItem(CHAVE_NOME, nome); } catch (e) { /* modo privado */ }
  },
  limpar() {
    try { sessionStorage.removeItem(CHAVE_TOKEN); sessionStorage.removeItem(CHAVE_NOME); } catch (e) { /* nada */ }
  }
};

/** Chama a API e devolve o JSON. Lança Error com a mensagem do servidor. */
async function api(caminho, opcoes = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = Sessao.token();
  if (token) headers["Authorization"] = "Bearer " + token;

  let resposta;
  try {
    resposta = await fetch(caminho, {
      method: opcoes.metodo || "GET",
      headers,
      body: opcoes.corpo ? JSON.stringify(opcoes.corpo) : undefined
    });
  } catch (e) {
    throw new Error("Sem conexão com o servidor. Verifique sua internet.");
  }

  let dados = null;
  try { dados = await resposta.json(); } catch (e) { /* resposta sem JSON */ }

  if (resposta.status === 401 && caminho.startsWith("/api/aluno/")) {
    Sessao.limpar();
    window.location.href = "login.html?expirou=1";
    throw new Error("Sessão expirada.");
  }
  if (!resposta.ok) throw new Error((dados && dados.erro) || "Erro inesperado (" + resposta.status + ").");
  return dados;
}

/** Escapa texto vindo do banco antes de colocar no HTML (evita XSS). */
function esc(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** 8.5 -> "8,50" ; null -> "—" */
function num(valor, casas = 2) {
  if (valor === null || valor === undefined || valor === "") return "—";
  return Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

/** "2026-09-24" -> "24/09/2026" */
function dataBR(iso) {
  if (!iso) return "—";
  const [a, m, d] = String(iso).substring(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

/** "NOTURNO" -> "Noturno" */
function titulo(texto) {
  if (!texto) return "";
  return texto.toLowerCase().replace(/_/g, " ").replace(/(^|\s)\S/g, l => l.toUpperCase());
}
