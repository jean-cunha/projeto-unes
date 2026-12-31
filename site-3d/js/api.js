// =================================================================
// UNES — funções compartilhadas: chamadas à API, sessão e formatação
//
// MODO DEMONSTRAÇÃO: se o servidor da API não responder (site aberto
// direto do arquivo, ou hospedado sem back-end), a Área do Aluno passa
// a usar dados de exemplo e avisa isso na tela. Com a API no ar
// (ServidorApi / Node), nada disso é usado.
// =================================================================

const CHAVE_TOKEN = "unes_token";
const CHAVE_NOME = "unes_nome";
const CHAVE_DEMO = "unes_demo";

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

const Demo = {
  ativo() { try { return sessionStorage.getItem(CHAVE_DEMO) === "1"; } catch (e) { return false; } },
  ligar() { try { sessionStorage.setItem(CHAVE_DEMO, "1"); } catch (e) { /* nada */ } Demo.avisar(); },
  avisar() {
    if (!document.body || document.getElementById("faixaDemo")) return;
    if (!document.querySelector(".pagina-login, .painel-corpo")) return;
    const f = document.createElement("div");
    f.id = "faixaDemo";
    f.className = "faixa-demo";
    f.innerHTML = "<b>Modo demonstração.</b> O servidor da UNES não respondeu, então a Área do Aluno mostra dados de exemplo. Entre com RA <b>2026001</b> e senha <b>unes2026</b>.";
    document.body.prepend(f);
  }
};
document.addEventListener("DOMContentLoaded", () => { if (Demo.ativo()) Demo.avisar(); });

/** Chama a API e devolve o JSON. Lança Error com a mensagem do servidor. */
async function api(caminho, opcoes = {}) {
  if (Demo.ativo()) return demoResponder(caminho, opcoes);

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
    // sem servidor nenhum (arquivo local ou hospedagem estática)
    Demo.ligar();
    return demoResponder(caminho, opcoes);
  }

  let dados = null;
  try { dados = await resposta.json(); } catch (e) { /* resposta sem JSON */ }

  // hospedagem estática devolve uma página HTML de "não encontrado", não JSON
  if (dados === null && [404, 405, 501].includes(resposta.status)) {
    Demo.ligar();
    return demoResponder(caminho, opcoes);
  }

  if (resposta.status === 401 && caminho.startsWith("/api/aluno/")) {
    Sessao.limpar();
    window.location.href = "login.html?expirou=1";
    throw new Error("Sessão expirada.");
  }
  if (!resposta.ok) throw new Error((dados && dados.erro) || "Erro inesperado (" + resposta.status + ").");
  return dados;
}

// ------------------------------------------------------------ dados de exemplo (modo demonstração)
const DEMO_ALUNOS = {
  "2026001": { nome: "Ana Beatriz Rocha", email: "ana.rocha@aluno.unes.edu.br", telefone: "(31) 98877-1020" },
  "2026002": { nome: "Bruno Lima Carvalho", email: "bruno.carvalho@aluno.unes.edu.br", telefone: "(31) 99712-4433" }
};

function demoDisciplinas() {
  const disc = (id, disciplina, professor, sala, aulas, faltas, notas) => {
    const avaliacoes = notas.map(([descricao, data, nota, valorMaximo]) => ({ descricao, data, nota, valorMaximo }));
    const lancadas = avaliacoes.filter(a => a.nota !== null);
    const media = lancadas.length ? lancadas.reduce((s, a) => s + a.nota, 0) : null;
    const frequencia = aulas ? ((aulas - faltas) / aulas) * 100 : null;
    return {
      id, disciplina, turma: "ADS-3N", professor, sala, aulas, faltas, avaliacoes,
      media, mediaAprovacao: 6, frequencia, frequenciaMinima: 75,
      situacaoExibida: "EM CURSO",
      alerta: (() => {
        const restam = Math.floor(aulas * 0.25) - faltas;     // faltas que ainda cabem nos 25%
        if (restam < 0) return "Frequência abaixo do mínimo de 75%. Procure o professor sobre reposição.";
        if (restam <= 2) return "Você só pode faltar mais " + restam + " aula(s) nesta disciplina.";
        return null;
      })()
    };
  };
  return [
    disc(101, "Programação Orientada a Objetos", "Marcos Vieira", "Laboratório II", 22, 2,
      [["Prova 1", "2026-09-18", 3.4, 4], ["Projeto em Java (Swing + JDBC)", "2026-10-30", 2.8, 3], ["Prova 2", "2026-12-11", null, 3]]),
    disc(102, "Banco de Dados II", "Juliana Prates", "Laboratório I", 20, 4,
      [["Lista de exercícios SQL", "2026-09-05", 1.8, 2], ["Prova 1", "2026-10-02", 2.1, 4], ["Modelagem do projeto integrador", "2026-12-04", null, 4]]),
    disc(103, "Redes de Computadores", "Ricardo Souza", "Sala de redes", 18, 5,
      [["Prática de cabeamento", "2026-09-26", 2.5, 3], ["Prova 1", "2026-11-06", 3.0, 4], ["Configuração de VLAN", "2026-12-12", null, 3]]),
    disc(104, "Desenvolvimento Web", "Larissa Antunes", "Laboratório III", 20, 1,
      [["Página pessoal (HTML/CSS)", "2026-09-12", 2.0, 2], ["Consumo de API em JavaScript", "2026-10-24", 3.5, 4], ["Projeto final", "2026-12-15", null, 4]])
  ];
}

const DEMO_HISTORICO = [
  ["2026/1", "Algoritmos e Lógica de Programação", "ADS-1N", 8.4, 95, "APROVADO"],
  ["2026/1", "Fundamentos de Banco de Dados", "ADS-1N", 7.6, 90, "APROVADO"],
  ["2026/1", "Arquitetura de Computadores", "ADS-1N", 5.1, 85, "REPROVADO"],
  ["2025/2", "Introdução à Programação", "ADS-1N", 9.0, 100, "APROVADO"],
  ["2025/2", "Matemática para Computação", "ADS-1N", 6.8, 88, "APROVADO"],
  ["2025/2", "Comunicação e Expressão", "ADS-1N", 8.1, 92, "APROVADO"]
];

function demoChamada(id) {
  const d = demoDisciplinas().find(x => x.id === Number(id));
  if (!d) throw new Error("Matrícula não encontrada.");
  const faltas = new Set([3, 7, 11, 16, 19].slice(0, d.faltas));
  const inicio = new Date("2026-08-04T12:00:00");
  return {
    chamada: Array.from({ length: d.aulas }, (_, k) => {
      const dia = new Date(inicio.getTime() + k * 7 * 864e5 / 2);
      return { data: dia.toISOString().substring(0, 10), presente: !faltas.has(k) };
    })
  };
}

async function demoResponder(caminho, opcoes = {}) {
  await new Promise(r => setTimeout(r, 250));
  const corpo = opcoes.corpo || {};
  if (caminho === "/api/login") {
    const aluno = DEMO_ALUNOS[String(corpo.login || "").trim()];
    if (!aluno || corpo.senha !== "unes2026") throw new Error("Usuário ou senha inválidos. No modo demonstração, use RA 2026001 e senha unes2026.");
    return { token: "demo-" + corpo.login, nome: aluno.nome };
  }
  if (caminho === "/api/aluno/painel") {
    const ra = (Sessao.token() || "").replace("demo-", "") || "2026001";
    const a = DEMO_ALUNOS[ra] || DEMO_ALUNOS["2026001"];
    return {
      aluno: {
        nome: a.nome, nomeExibicao: a.nome, ra, curso: "Análise e Desenvolvimento de Sistemas",
        turno: "NOTURNO", modalidade: "PRESENCIAL", status: "ATIVO", email: a.email, telefone: a.telefone, dataIngresso: "2025-08-04"
      },
      emCurso: demoDisciplinas(),
      historico: DEMO_HISTORICO.map(([periodo, disciplina, turma, media, frequencia, situacaoExibida]) => ({ periodo, disciplina, turma, media, frequencia, situacaoExibida }))
    };
  }
  if (caminho.startsWith("/api/aluno/matriculas/")) return demoChamada(caminho.split("/").pop());
  if (caminho === "/api/aluno/senha") {
    if (corpo.senhaAtual !== "unes2026") throw new Error("A senha atual não confere.");
    return { mensagem: "Senha conferida. No modo demonstração nada é gravado de verdade." };
  }
  throw new Error("Servidor indisponível.");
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
