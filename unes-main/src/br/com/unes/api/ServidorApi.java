package br.com.unes.api;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.sql.SQLException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import br.com.unes.dao.UsuarioDAO;
import br.com.unes.model.Usuario;
import br.com.unes.util.SenhaUtil;

/**
 * API do Portal do Aluno + servidor do site da UNES.
 *
 * Usa só o JDK (com.sun.net.httpserver) e o mesmo banco/driver do desktop.
 * Rode esta classe no Eclipse (Run As > Java Application) e abra
 * http://localhost:8080
 *
 * Rotas:
 *   GET  /api/status                         -> teste rápido (API e banco)
 *   GET  /api/cursos                         -> cursos ativos (público)
 *   POST /api/login                          -> {login, senha} -> {token, nome}
 *   GET  /api/aluno/painel                   -> dados + disciplinas em curso + histórico
 *   GET  /api/aluno/matriculas/{id}          -> detalhe: avaliações/notas e chamada
 *   POST /api/aluno/senha                    -> {senhaAtual, senhaNova}
 *   Qualquer outro caminho                   -> arquivo da pasta web/
 */
public class ServidorApi {

	private static final Path PASTA_WEB = Paths.get("web").toAbsolutePath().normalize();
	private static final int MAX_CORPO = 16 * 1024;

	private final PortalAlunoDAO portalDao = new PortalAlunoDAO();
	private final UsuarioDAO usuarioDao = new UsuarioDAO();

	/** Proteção simples contra força bruta: login -> [tentativas, bloqueadoAte]. */
	private final Map<String, long[]> tentativas = new ConcurrentHashMap<>();
	private static final int MAX_TENTATIVAS = 5;
	private static final long BLOQUEIO_SEGUNDOS = 5 * 60;

	public static void main(String[] args) throws IOException {
		int porta = Integer.parseInt(Optional.ofNullable(System.getenv("PORT")).orElse("8080"));
		BancoInicial.executarSeNecessario();
		new ServidorApi().iniciar(porta);
	}

	public void iniciar(int porta) throws IOException {
		HttpServer servidor = HttpServer.create(new InetSocketAddress(porta), 0);
		servidor.createContext("/api/", this::tratarApi);
		servidor.createContext("/", this::tratarArquivo);
		servidor.setExecutor(Executors.newFixedThreadPool(8));
		servidor.start();
		System.out.println("UNES rodando em http://localhost:" + porta + "  (site em " + PASTA_WEB + ")");
	}

	// ================================================================ API

	private void tratarApi(HttpExchange ex) throws IOException {
		try {
			String metodo = ex.getRequestMethod();
			String caminho = ex.getRequestURI().getPath();

			if (caminho.equals("/api/status") && metodo.equals("GET")) {
				portalDao.cursosAtivos(); // força uma ida ao banco
				responder(ex, 200, Json.objeto("api", "ok", "banco", "ok"));
			} else if (caminho.equals("/api/cursos") && metodo.equals("GET")) {
				responder(ex, 200, portalDao.cursosAtivos());
			} else if (caminho.equals("/api/login") && metodo.equals("POST")) {
				login(ex);
			} else if (caminho.startsWith("/api/aluno/")) {
				Token.Dados sessao = Token.validar(lerToken(ex));
				if (sessao == null) {
					erro(ex, 401, "Sessão expirada. Entre novamente.");
					return;
				}
				rotasDoAluno(ex, metodo, caminho, sessao);
			} else {
				erro(ex, 404, "Rota não encontrada.");
			}
		} catch (IllegalArgumentException e) {
			erro(ex, 400, e.getMessage());
		} catch (SQLException | RuntimeException e) {
			// Conexao.getConexao() lança RuntimeException quando o MySQL está fora (RNF06)
			System.err.println("[api] " + e);
			erro(ex, 503, "Não foi possível acessar o banco de dados agora. Tente novamente em instantes.");
		} finally {
			ex.close();
		}
	}

	private void rotasDoAluno(HttpExchange ex, String metodo, String caminho, Token.Dados s)
			throws IOException, SQLException {
		if (caminho.equals("/api/aluno/painel") && metodo.equals("GET")) {
			Map<String, Object> aluno = portalDao.dadosAluno(s.alunoId());
			if (aluno == null) {
				erro(ex, 404, "Aluno não encontrado.");
				return;
			}
			List<Map<String, Object>> emCurso = new ArrayList<>();
			List<Map<String, Object>> historico = new ArrayList<>();
			for (Map<String, Object> m : portalDao.matriculas(s.alunoId())) {
				if ("ATIVA".equals(m.get("situacao"))) {
					m.put("avaliacoes", portalDao.avaliacoes(s.alunoId(), (Integer) m.get("id")));
					emCurso.add(m);
				} else {
					historico.add(m);
				}
			}
			responder(ex, 200, Json.objeto("aluno", aluno, "emCurso", emCurso, "historico", historico));

		} else if (caminho.startsWith("/api/aluno/matriculas/") && metodo.equals("GET")) {
			int id;
			try {
				id = Integer.parseInt(caminho.substring("/api/aluno/matriculas/".length()));
			} catch (NumberFormatException e) {
				erro(ex, 404, "Matrícula não encontrada.");
				return;
			}
			Map<String, Object> m = portalDao.matricula(s.alunoId(), id); // só acha se for do aluno logado
			if (m == null) {
				erro(ex, 404, "Matrícula não encontrada.");
				return;
			}
			m.put("avaliacoes", portalDao.avaliacoes(s.alunoId(), id));
			m.put("chamada", portalDao.aulas(s.alunoId(), id));
			responder(ex, 200, m);

		} else if (caminho.equals("/api/aluno/senha") && metodo.equals("POST")) {
			trocarSenha(ex, s);
		} else {
			erro(ex, 404, "Rota não encontrada.");
		}
	}

	private void login(HttpExchange ex) throws IOException, SQLException {
		Map<String, String> corpo = Json.lerObjeto(lerCorpo(ex));
		String login = Optional.ofNullable(corpo.get("login")).orElse("").trim();
		String senha = Optional.ofNullable(corpo.get("senha")).orElse("");
		if (login.isEmpty() || senha.isEmpty()) {
			erro(ex, 400, "Informe usuário e senha.");
			return;
		}

		String chave = login.toLowerCase();
		long agora = Instant.now().getEpochSecond();
		long[] t = tentativas.get(chave);
		if (t != null && t[1] > agora) {
			erro(ex, 429, "Muitas tentativas. Aguarde alguns minutos e tente de novo.");
			return;
		}

		Optional<Usuario> u = usuarioDao.buscarPorLogin(login);
		boolean ok = u.isPresent() && u.get().isAtivo() && "ALUNO".equals(u.get().getPerfil())
				&& u.get().getAluno_id() != null && SenhaUtil.conferir(senha, u.get().getSenha_hash());

		if (!ok) {
			long[] novo = tentativas.merge(chave, new long[] { 1, 0 }, (a, b) -> new long[] { a[0] + 1, a[1] });
			if (novo[0] >= MAX_TENTATIVAS) tentativas.put(chave, new long[] { 0, agora + BLOQUEIO_SEGUNDOS });
			portalDao.auditar(u.map(Usuario::getId).orElse(null), "LOGIN_PORTAL_FALHA", "login: " + login);
			// Mensagem genérica: não revela se o usuário existe
			erro(ex, 401, "Usuário ou senha inválidos.");
			return;
		}

		tentativas.remove(chave);
		Usuario usuario = u.get();
		usuarioDao.registrarAcesso(usuario.getId());
		portalDao.auditar(usuario.getId(), "LOGIN_PORTAL", "portal do aluno");
		Map<String, Object> aluno = portalDao.dadosAluno(usuario.getAluno_id());
		responder(ex, 200, Json.objeto(
				"token", Token.gerar(usuario.getId(), usuario.getAluno_id()),
				"nome", aluno == null ? usuario.getLogin() : aluno.get("nomeExibicao")));
	}

	private void trocarSenha(HttpExchange ex, Token.Dados s) throws IOException, SQLException {
		Map<String, String> corpo = Json.lerObjeto(lerCorpo(ex));
		String atual = Optional.ofNullable(corpo.get("senhaAtual")).orElse("");
		String nova = Optional.ofNullable(corpo.get("senhaNova")).orElse("");
		if (nova.length() < 6) {
			erro(ex, 400, "A nova senha precisa ter pelo menos 6 caracteres.");
			return;
		}
		Optional<Usuario> u = usuarioDao.buscarPorId(s.usuarioId());
		if (u.isEmpty() || !SenhaUtil.conferir(atual, u.get().getSenha_hash())) {
			erro(ex, 400, "Senha atual incorreta.");
			return;
		}
		usuarioDao.atualizarSenha(s.usuarioId(), SenhaUtil.gerarHash(nova)); // mesmo formato PBKDF2 do desktop
		portalDao.auditar(s.usuarioId(), "TROCA_SENHA_PORTAL", "portal do aluno");
		responder(ex, 200, Json.objeto("mensagem", "Senha alterada com sucesso."));
	}

	// ================================================================ site (arquivos estáticos)

	private void tratarArquivo(HttpExchange ex) throws IOException {
		try {
			if (!ex.getRequestMethod().equals("GET") && !ex.getRequestMethod().equals("HEAD")) {
				enviar(ex, 405, "text/plain; charset=utf-8", "Método não permitido".getBytes(StandardCharsets.UTF_8));
				return;
			}
			String caminho = ex.getRequestURI().getPath();
			if (caminho.endsWith("/")) caminho += "index.html";
			Path arquivo = PASTA_WEB.resolve(caminho.substring(1)).normalize();

			// Bloqueia "../" para não servir arquivos fora da pasta web
			if (!arquivo.startsWith(PASTA_WEB) || !Files.isRegularFile(arquivo)) {
				Path pagina404 = PASTA_WEB.resolve("404.html");
				byte[] corpo = Files.isRegularFile(pagina404) ? Files.readAllBytes(pagina404)
						: "Página não encontrada".getBytes(StandardCharsets.UTF_8);
				enviar(ex, 404, "text/html; charset=utf-8", corpo);
				return;
			}
			enviar(ex, 200, tipo(arquivo.toString()), Files.readAllBytes(arquivo));
		} finally {
			ex.close();
		}
	}

	private static String tipo(String nome) {
		String n = nome.toLowerCase();
		if (n.endsWith(".html")) return "text/html; charset=utf-8";
		if (n.endsWith(".css")) return "text/css; charset=utf-8";
		if (n.endsWith(".js")) return "text/javascript; charset=utf-8";
		if (n.endsWith(".json")) return "application/json; charset=utf-8";
		if (n.endsWith(".svg")) return "image/svg+xml";
		if (n.endsWith(".png")) return "image/png";
		if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
		if (n.endsWith(".webp")) return "image/webp";
		if (n.endsWith(".ico")) return "image/x-icon";
		return "application/octet-stream";
	}

	// ================================================================ apoio HTTP

	private static String lerToken(HttpExchange ex) {
		String h = ex.getRequestHeaders().getFirst("Authorization");
		return h != null && h.startsWith("Bearer ") ? h.substring(7).trim() : null;
	}

	private static String lerCorpo(HttpExchange ex) throws IOException {
		try (InputStream in = ex.getRequestBody()) {
			byte[] b = in.readNBytes(MAX_CORPO + 1);
			if (b.length > MAX_CORPO) throw new IllegalArgumentException("Requisição grande demais.");
			return new String(b, StandardCharsets.UTF_8);
		}
	}

	private static void responder(HttpExchange ex, int status, Object corpo) throws IOException {
		ex.getResponseHeaders().set("Cache-Control", "no-store");
		enviar(ex, status, "application/json; charset=utf-8", Json.escrever(corpo).getBytes(StandardCharsets.UTF_8));
	}

	private static void erro(HttpExchange ex, int status, String mensagem) throws IOException {
		responder(ex, status, Json.objeto("erro", mensagem));
	}

	private static void enviar(HttpExchange ex, int status, String contentType, byte[] corpo) throws IOException {
		ex.getResponseHeaders().set("Content-Type", contentType);
		ex.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
		boolean head = ex.getRequestMethod().equals("HEAD");
		ex.sendResponseHeaders(status, head ? -1 : corpo.length);
		if (!head) {
			try (OutputStream out = ex.getResponseBody()) {
				out.write(corpo);
			}
		}
	}
}
