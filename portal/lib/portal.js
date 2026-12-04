// Consultas SOMENTE LEITURA do portal do aluno (porte do PortalAlunoDAO.java).
// Regra de ouro (RN07): toda consulta filtra por aluno_id, e esse id vem do token, nunca da URL.
const { query } = require("./db");

async function dadosAluno(alunoId) {
  const { rows } = await query(
    `SELECT a.ra, a.nome, a.nome_social, a.email, a.telefone, a.turno, a.status,
            a.data_ingresso, c.nome AS curso, c.codigo AS curso_codigo,
            c.modalidade, c.quantidade_semestres
       FROM alunos a JOIN cursos c ON c.id = a.curso_id
      WHERE a.id = $1`, [alunoId]);
  if (!rows.length) return null;
  const r = rows[0];
  return {
    ra: r.ra, nome: r.nome,
    nomeExibicao: r.nome_social && r.nome_social.trim() ? r.nome_social : r.nome,
    email: r.email, telefone: r.telefone, turno: r.turno, status: r.status,
    dataIngresso: r.data_ingresso, curso: r.curso, cursoCodigo: r.curso_codigo,
    modalidade: r.modalidade, semestresCurso: r.quantidade_semestres,
  };
}

const arred2 = (x) => Math.round(x * 100) / 100;

function montarMatricula(r) {
  const fechada = r.situacao === "APROVADO" || r.situacao === "REPROVADO";
  let media = null;
  if (fechada && r.media_final !== null) media = r.media_final;
  else if (r.qtd_notas > 0) media = arred2(Math.min(r.soma_notas, 10));

  let frequencia = r.aulas === 0 ? null : Math.round((r.presencas * 10000) / r.aulas) / 100;
  if (r.frequencia_percentual !== null && (fechada || frequencia === null)) frequencia = r.frequencia_percentual;

  let alerta = null;
  if (r.situacao === "ATIVA") {
    if (frequencia !== null && frequencia < r.frequencia_minima) alerta = "FREQUÊNCIA ABAIXO DO MÍNIMO";
    else if (media !== null && r.turma_status === "ENCERRADA" && media < r.media_aprovacao) alerta = "MÉDIA ABAIXO DA APROVAÇÃO";
  }
  return {
    id: r.id, disciplina: r.disciplina, disciplinaCodigo: r.disciplina_codigo, cargaHoraria: r.carga_horaria,
    turma: r.turma, periodo: r.periodo_letivo, turno: r.turno, sala: r.sala, professor: r.professor,
    inicio: r.data_inicio, fim: r.data_fim, media, mediaAprovacao: r.media_aprovacao,
    frequencia, frequenciaMinima: r.frequencia_minima, aulas: r.aulas, faltas: r.aulas - r.presencas,
    situacao: r.situacao, situacaoExibida: r.situacao === "ATIVA" ? "EM CURSO" : r.situacao, alerta,
  };
}

async function matriculas(alunoId) {
  const { rows } = await query(
    `SELECT m.id, m.situacao, m.media_final, m.frequencia_percentual,
            t.codigo AS turma, t.periodo_letivo, t.turno, t.sala, t.status AS turma_status,
            t.media_aprovacao, t.frequencia_minima, t.data_inicio, t.data_fim,
            d.nome AS disciplina, d.codigo AS disciplina_codigo, d.carga_horaria,
            COALESCE(NULLIF(p.nome_social, ''), p.nome) AS professor,
            (SELECT COALESCE(SUM(n.valor), 0) FROM notas n WHERE n.matricula_id = m.id) AS soma_notas,
            (SELECT COUNT(*) FROM notas n WHERE n.matricula_id = m.id) AS qtd_notas,
            (SELECT COUNT(*) FROM frequencias f WHERE f.matricula_id = m.id) AS aulas,
            (SELECT COUNT(*) FROM frequencias f WHERE f.matricula_id = m.id AND f.presente) AS presencas
       FROM matriculas m
       JOIN turmas t      ON t.id = m.turma_id
       JOIN disciplinas d ON d.id = t.disciplina_id
       JOIN professores p ON p.id = t.professor_id
      WHERE m.aluno_id = $1
      ORDER BY t.periodo_letivo DESC, d.nome`, [alunoId]);
  return rows.map(montarMatricula);
}

async function matricula(alunoId, matriculaId) {
  return (await matriculas(alunoId)).find((m) => m.id === matriculaId) || null;
}

async function avaliacoes(alunoId, matriculaId) {
  const { rows } = await query(
    `SELECT av.descricao, av.tipo, av.valor_maximo, av.data_avaliacao,
            n.valor, n.data_lancamento::date AS lancada_em
       FROM matriculas m
       JOIN avaliacoes av ON av.turma_id = m.turma_id
       LEFT JOIN notas n  ON n.avaliacao_id = av.id AND n.matricula_id = m.id
      WHERE m.id = $1 AND m.aluno_id = $2
      ORDER BY av.ordem, av.data_avaliacao`, [matriculaId, alunoId]);
  return rows.map((r) => ({
    descricao: r.descricao, tipo: r.tipo, valorMaximo: r.valor_maximo,
    data: r.data_avaliacao, nota: r.valor, lancadaEm: r.lancada_em,
  }));
}

async function aulas(alunoId, matriculaId) {
  const { rows } = await query(
    `SELECT f.data_aula, f.presente
       FROM frequencias f JOIN matriculas m ON m.id = f.matricula_id
      WHERE m.id = $1 AND m.aluno_id = $2
      ORDER BY f.data_aula DESC`, [matriculaId, alunoId]);
  return rows.map((r) => ({ data: r.data_aula, presente: r.presente }));
}

async function cursosAtivos() {
  const { rows } = await query(
    `SELECT codigo, nome, carga_horaria, modalidade, quantidade_semestres
       FROM cursos WHERE status_curso = 'ATIVO' ORDER BY nome`);
  return rows.map((r) => ({
    codigo: r.codigo, nome: r.nome, cargaHoraria: r.carga_horaria,
    modalidade: r.modalidade, semestres: r.quantidade_semestres,
  }));
}

// Auditoria (RF17). Falha aqui não derruba o login.
async function auditar(usuarioId, acao, detalhes) {
  try {
    await query(
      "INSERT INTO auditoria (usuario_id, acao, entidade, registro_id, detalhes) VALUES ($1::int, $2, 'usuarios', $1::bigint, $3)",
      [usuarioId, acao, detalhes]);
  } catch (e) {
    console.error(`[auditoria] não foi possível registrar ${acao}: ${e.message}`);
  }
}

// ---- usuários (porte do UsuarioDAO)
async function usuarioPorLogin(login) {
  const { rows } = await query("SELECT id, login, senha_hash, perfil, ativo, aluno_id FROM usuarios WHERE login = $1", [login]);
  return rows[0] || null;
}
async function usuarioPorId(id) {
  const { rows } = await query("SELECT id, login, senha_hash, perfil, ativo, aluno_id FROM usuarios WHERE id = $1", [id]);
  return rows[0] || null;
}
const registrarAcesso = (id) => query("UPDATE usuarios SET ultimo_acesso = now() WHERE id = $1", [id]);
const atualizarSenha = (id, hash) => query("UPDATE usuarios SET senha_hash = $1, atualizado_em = now() WHERE id = $2", [hash, id]);

// Proteção contra força bruta guardada no banco (funções serverless não compartilham memória):
// bloqueia se houve 5 falhas para o mesmo login nos últimos 5 minutos, desde o último acesso bem-sucedido.
async function tentativasRecentes(login) {
  const { rows } = await query(
    `SELECT COUNT(*) AS n FROM auditoria a
      WHERE a.acao = 'LOGIN_PORTAL_FALHA' AND lower(a.detalhes) = lower($1)
        AND a.data_hora > now() - interval '5 minutes'
        AND a.data_hora > COALESCE((SELECT MAX(s.data_hora) FROM auditoria s
                                     WHERE s.acao = 'LOGIN_PORTAL'
                                       AND s.usuario_id = (SELECT id FROM usuarios WHERE login = $2)), 'epoch')`,
    ["login: " + login, login]);
  return rows[0].n;
}

module.exports = { dadosAluno, matriculas, matricula, avaliacoes, aulas, cursosAtivos, auditar,
  usuarioPorLogin, usuarioPorId, registrarAcesso, atualizarSenha, tentativasRecentes };
