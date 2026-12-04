// Rotas da API (porte do ServidorApi.java). Mesmos caminhos, mesmas mensagens e mesmos códigos HTTP.
const portal = require("./portal");
const token = require("./token");
const senha = require("./senha");

class HttpErro extends Error {
  constructor(status, mensagem) { super(mensagem); this.status = status; }
}

const MAX_TENTATIVAS = 5;

async function tratar({ metodo, caminho, corpo, authorization }) {
  if (caminho === "/api/status" && metodo === "GET") {
    await portal.cursosAtivos(); // força uma ida ao banco
    return [200, { api: "ok", banco: "ok" }];
  }
  if (caminho === "/api/cursos" && metodo === "GET") return [200, await portal.cursosAtivos()];
  if (caminho === "/api/login" && metodo === "POST") return login(corpo);

  if (caminho.startsWith("/api/aluno/")) {
    const sessao = token.validar(authorization && authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : null);
    if (!sessao) return [401, { erro: "Sessão expirada. Entre novamente." }];
    return rotasDoAluno(metodo, caminho, sessao, corpo);
  }
  return [404, { erro: "Rota não encontrada." }];
}

async function rotasDoAluno(metodo, caminho, s, corpo) {
  if (caminho === "/api/aluno/painel" && metodo === "GET") {
    const aluno = await portal.dadosAluno(s.alunoId);
    if (!aluno) return [404, { erro: "Aluno não encontrado." }];
    const emCurso = [], historico = [];
    for (const m of await portal.matriculas(s.alunoId)) {
      if (m.situacao === "ATIVA") {
        m.avaliacoes = await portal.avaliacoes(s.alunoId, m.id);
        emCurso.push(m);
      } else historico.push(m);
    }
    return [200, { aluno, emCurso, historico }];
  }
  if (caminho.startsWith("/api/aluno/matriculas/") && metodo === "GET") {
    const txt = caminho.slice("/api/aluno/matriculas/".length);
    if (!/^\d+$/.test(txt)) return [404, { erro: "Matrícula não encontrada." }];
    const id = parseInt(txt, 10);
    const m = await portal.matricula(s.alunoId, id); // só acha se for do aluno logado
    if (!m) return [404, { erro: "Matrícula não encontrada." }];
    m.avaliacoes = await portal.avaliacoes(s.alunoId, id);
    m.chamada = await portal.aulas(s.alunoId, id);
    return [200, m];
  }
  if (caminho === "/api/aluno/senha" && metodo === "POST") return trocarSenha(s, corpo);
  return [404, { erro: "Rota não encontrada." }];
}

async function login(corpo) {
  const loginInformado = String((corpo && corpo.login) ?? "").trim();
  const pass = String((corpo && corpo.senha) ?? "");
  if (!loginInformado || !pass) return [400, { erro: "Informe usuário e senha." }];

  if ((await portal.tentativasRecentes(loginInformado)) >= MAX_TENTATIVAS)
    return [429, { erro: "Muitas tentativas. Aguarde alguns minutos e tente de novo." }];

  const u = await portal.usuarioPorLogin(loginInformado);
  const ok = !!u && u.ativo && u.perfil === "ALUNO" && u.aluno_id !== null && senha.conferir(pass, u.senha_hash);
  if (!ok) {
    await portal.auditar(u ? u.id : null, "LOGIN_PORTAL_FALHA", "login: " + loginInformado);
    return [401, { erro: "Usuário ou senha inválidos." }]; // genérica: não revela se o usuário existe
  }
  await portal.registrarAcesso(u.id);
  await portal.auditar(u.id, "LOGIN_PORTAL", "portal do aluno");
  const aluno = await portal.dadosAluno(u.aluno_id);
  return [200, { token: token.gerar(u.id, u.aluno_id), nome: aluno ? aluno.nomeExibicao : u.login }];
}

async function trocarSenha(s, corpo) {
  const atual = String((corpo && corpo.senhaAtual) ?? "");
  const nova = String((corpo && corpo.senhaNova) ?? "");
  if (nova.length < 6) return [400, { erro: "A nova senha precisa ter pelo menos 6 caracteres." }];
  const u = await portal.usuarioPorId(s.usuarioId);
  if (!u || !senha.conferir(atual, u.senha_hash)) return [400, { erro: "Senha atual incorreta." }];
  await portal.atualizarSenha(s.usuarioId, senha.gerarHash(nova)); // mesmo formato PBKDF2 do desktop
  await portal.auditar(s.usuarioId, "TROCA_SENHA_PORTAL", "portal do aluno");
  return [200, { mensagem: "Senha alterada com sucesso." }];
}

module.exports = { tratar, HttpErro };
