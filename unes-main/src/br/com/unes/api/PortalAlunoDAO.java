package br.com.unes.api;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Connection;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import br.com.unes.util.Conexao;

/**
 * Consultas SOMENTE LEITURA do portal do aluno.
 *
 * Regra de ouro (RN07): toda consulta filtra por aluno_id, e esse id vem do
 * token, nunca da URL. Assim um aluno não consegue ver dados de outro.
 */
public class PortalAlunoDAO {

	private static final BigDecimal DEZ = BigDecimal.TEN;
	private static final BigDecimal CEM = new BigDecimal("100");

	/** Dados pessoais/acadêmicos básicos do aluno (sem CPF, saúde etc. — LGPD). */
	public Map<String, Object> dadosAluno(int alunoId) throws SQLException {
		String sql = """
				SELECT a.ra, a.nome, a.nome_social, a.email, a.telefone, a.turno, a.status,
				       a.data_ingresso, c.nome AS curso, c.codigo AS curso_codigo,
				       c.modalidade, c.quantidade_semestres
				  FROM alunos a
				  JOIN cursos c ON c.id = a.curso_id
				 WHERE a.id = ?""";
		try (Connection con = Conexao.getConexao(); PreparedStatement ps = con.prepareStatement(sql)) {
			ps.setInt(1, alunoId);
			try (ResultSet rs = ps.executeQuery()) {
				if (!rs.next()) return null;
				String social = rs.getString("nome_social");
				return Json.objeto(
						"ra", rs.getString("ra"),
						"nome", rs.getString("nome"),
						"nomeExibicao", social != null && !social.isBlank() ? social : rs.getString("nome"),
						"email", rs.getString("email"),
						"telefone", rs.getString("telefone"),
						"turno", rs.getString("turno"),
						"status", rs.getString("status"),
						"dataIngresso", data(rs, "data_ingresso"),
						"curso", rs.getString("curso"),
						"cursoCodigo", rs.getString("curso_codigo"),
						"modalidade", rs.getString("modalidade"),
						"semestresCurso", rs.getInt("quantidade_semestres"));
			}
		}
	}

	/**
	 * Todas as matrículas do aluno, com média e frequência calculadas na hora a
	 * partir das tabelas notas e frequencias.
	 *
	 * Média: mesma regra do desktop (MatriculaController.recalcularMedia) —
	 * soma das notas lançadas, limitada a 10. Se a matrícula já foi fechada
	 * (APROVADO/REPROVADO) e tem media_final gravada, vale a gravada. O mesmo
	 * vale para frequencia_percentual.
	 */
	public List<Map<String, Object>> matriculas(int alunoId) throws SQLException {
		String sql = """
				SELECT m.id, m.situacao, m.media_final, m.frequencia_percentual,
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
				 WHERE m.aluno_id = ?
				 ORDER BY t.periodo_letivo DESC, d.nome""";
		List<Map<String, Object>> lista = new ArrayList<>();
		try (Connection con = Conexao.getConexao(); PreparedStatement ps = con.prepareStatement(sql)) {
			ps.setInt(1, alunoId);
			try (ResultSet rs = ps.executeQuery()) {
				while (rs.next()) lista.add(montarMatricula(rs));
			}
		}
		return lista;
	}

	/** Uma matrícula do aluno (ou null se não for dele). */
	public Map<String, Object> matricula(int alunoId, int matriculaId) throws SQLException {
		for (Map<String, Object> m : matriculas(alunoId)) {
			if (((Integer) m.get("id")) == matriculaId) return m;
		}
		return null;
	}

	/** Avaliações da turma da matrícula, com a nota do aluno (null = ainda não lançada). */
	public List<Map<String, Object>> avaliacoes(int alunoId, int matriculaId) throws SQLException {
		String sql = """
				SELECT av.descricao, av.tipo, av.valor_maximo, av.data_avaliacao,
				       n.valor, n.data_lancamento
				  FROM matriculas m
				  JOIN avaliacoes av ON av.turma_id = m.turma_id
				  LEFT JOIN notas n  ON n.avaliacao_id = av.id AND n.matricula_id = m.id
				 WHERE m.id = ? AND m.aluno_id = ?
				 ORDER BY av.ordem, av.data_avaliacao""";
		List<Map<String, Object>> lista = new ArrayList<>();
		try (Connection con = Conexao.getConexao(); PreparedStatement ps = con.prepareStatement(sql)) {
			ps.setInt(1, matriculaId);
			ps.setInt(2, alunoId);
			try (ResultSet rs = ps.executeQuery()) {
				while (rs.next()) {
					Timestamp lanc = rs.getTimestamp("data_lancamento");
					lista.add(Json.objeto(
							"descricao", rs.getString("descricao"),
							"tipo", rs.getString("tipo"),
							"valorMaximo", rs.getBigDecimal("valor_maximo"),
							"data", data(rs, "data_avaliacao"),
							"nota", rs.getBigDecimal("valor"),
							"lancadaEm", lanc == null ? null : lanc.toLocalDateTime().toLocalDate()));
				}
			}
		}
		return lista;
	}

	/** Chamada aula a aula da matrícula. */
	public List<Map<String, Object>> aulas(int alunoId, int matriculaId) throws SQLException {
		String sql = """
				SELECT f.data_aula, f.presente
				  FROM frequencias f
				  JOIN matriculas m ON m.id = f.matricula_id
				 WHERE m.id = ? AND m.aluno_id = ?
				 ORDER BY f.data_aula DESC""";
		List<Map<String, Object>> lista = new ArrayList<>();
		try (Connection con = Conexao.getConexao(); PreparedStatement ps = con.prepareStatement(sql)) {
			ps.setInt(1, matriculaId);
			ps.setInt(2, alunoId);
			try (ResultSet rs = ps.executeQuery()) {
				while (rs.next()) {
					lista.add(Json.objeto("data", data(rs, "data_aula"), "presente", rs.getBoolean("presente")));
				}
			}
		}
		return lista;
	}

	/** Cursos ativos, para a página pública do site. */
	public List<Map<String, Object>> cursosAtivos() throws SQLException {
		String sql = """
				SELECT codigo, nome, carga_horaria, modalidade, quantidade_semestres
				  FROM cursos WHERE status_curso = 'ATIVO' ORDER BY nome""";
		List<Map<String, Object>> lista = new ArrayList<>();
		try (Connection con = Conexao.getConexao();
				PreparedStatement ps = con.prepareStatement(sql);
				ResultSet rs = ps.executeQuery()) {
			while (rs.next()) {
				lista.add(Json.objeto(
						"codigo", rs.getString("codigo"),
						"nome", rs.getString("nome"),
						"cargaHoraria", rs.getInt("carga_horaria"),
						"modalidade", rs.getString("modalidade"),
						"semestres", rs.getInt("quantidade_semestres")));
			}
		}
		return lista;
	}

	/** Registra ações do portal na tabela auditoria (RF17). Falha aqui não derruba o login. */
	public void auditar(Integer usuarioId, String acao, String detalhes) {
		String sql = "INSERT INTO auditoria (usuario_id, acao, entidade, registro_id, detalhes) VALUES (?, ?, 'usuarios', ?, ?)";
		try (Connection con = Conexao.getConexao(); PreparedStatement ps = con.prepareStatement(sql)) {
			if (usuarioId == null) {
				ps.setNull(1, java.sql.Types.INTEGER);
				ps.setNull(3, java.sql.Types.BIGINT);
			} else {
				ps.setInt(1, usuarioId);
				ps.setLong(3, usuarioId);
			}
			ps.setString(2, acao);
			ps.setString(4, detalhes);
			ps.executeUpdate();
		} catch (SQLException | RuntimeException e) {
			System.err.println("[auditoria] não foi possível registrar " + acao + ": " + e.getMessage());
		}
	}

	// ---------------------------------------------------------------- apoio

	private Map<String, Object> montarMatricula(ResultSet rs) throws SQLException {
		String situacao = rs.getString("situacao");
		BigDecimal mediaAprovacao = rs.getBigDecimal("media_aprovacao");
		BigDecimal freqMinima = rs.getBigDecimal("frequencia_minima");
		int qtdNotas = rs.getInt("qtd_notas");
		int aulas = rs.getInt("aulas");
		int presencas = rs.getInt("presencas");

		BigDecimal media = null;
		BigDecimal gravada = rs.getBigDecimal("media_final");
		boolean fechada = "APROVADO".equals(situacao) || "REPROVADO".equals(situacao);
		if (fechada && gravada != null) {
			media = gravada;
		} else if (qtdNotas > 0) {
			media = rs.getBigDecimal("soma_notas").min(DEZ).setScale(2, RoundingMode.HALF_UP);
		}

		BigDecimal frequencia = aulas == 0 ? null
				: BigDecimal.valueOf(presencas).multiply(CEM).divide(BigDecimal.valueOf(aulas), 2, RoundingMode.HALF_UP);
		BigDecimal freqGravada = rs.getBigDecimal("frequencia_percentual");
		if (freqGravada != null && (fechada || frequencia == null)) frequencia = freqGravada; // período encerrado: vale o gravado

		// Situação mostrada ao aluno: a da matrícula, com "EM CURSO" no lugar de "ATIVA".
		String exibida = "ATIVA".equals(situacao) ? "EM CURSO" : situacao;
		String alerta = null;
		if ("ATIVA".equals(situacao)) {
			if (frequencia != null && frequencia.compareTo(freqMinima) < 0) alerta = "FREQUÊNCIA ABAIXO DO MÍNIMO";
			else if (media != null && "ENCERRADA".equals(rs.getString("turma_status"))
					&& media.compareTo(mediaAprovacao) < 0) alerta = "MÉDIA ABAIXO DA APROVAÇÃO";
		}

		return Json.objeto(
				"id", rs.getInt("id"),
				"disciplina", rs.getString("disciplina"),
				"disciplinaCodigo", rs.getString("disciplina_codigo"),
				"cargaHoraria", rs.getInt("carga_horaria"),
				"turma", rs.getString("turma"),
				"periodo", rs.getString("periodo_letivo"),
				"turno", rs.getString("turno"),
				"sala", rs.getString("sala"),
				"professor", rs.getString("professor"),
				"inicio", data(rs, "data_inicio"),
				"fim", data(rs, "data_fim"),
				"media", media,
				"mediaAprovacao", mediaAprovacao,
				"frequencia", frequencia,
				"frequenciaMinima", freqMinima,
				"aulas", aulas,
				"faltas", aulas - presencas,
				"situacao", situacao,
				"situacaoExibida", exibida,
				"alerta", alerta);
	}

	private static java.time.LocalDate data(ResultSet rs, String coluna) throws SQLException {
		Date d = rs.getDate(coluna);
		return d == null ? null : d.toLocalDate();
	}
}
