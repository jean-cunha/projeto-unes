package br.com.unes.api;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;

import br.com.unes.util.Conexao;

/**
 * Cria as tabelas (banco/schema.sql) e carrega os dados de teste
 * (banco/dados_teste_portal.sql) quando UNES_INICIALIZAR_BANCO=1 e o banco ainda está vazio.
 * Roda uma vez só: se a tabela "cursos" já existe, não faz nada.
 */
public class BancoInicial {

	public static void executarSeNecessario() {
		if (!"1".equals(System.getenv("UNES_INICIALIZAR_BANCO"))) return;
		try (Connection c = Conexao.getConexao()) {
			try (ResultSet rs = c.getMetaData().getTables(c.getCatalog(), null, "cursos", null)) {
				if (rs.next()) {
					System.out.println("Banco já inicializado, nada a fazer.");
					return;
				}
			}
			System.out.println("Banco vazio: criando tabelas e dados de teste...");
			rodar(c, Paths.get("banco/schema.sql"));
			rodar(c, Paths.get("banco/dados_teste_portal.sql"));
			System.out.println("Banco inicializado.");
		} catch (Exception e) {
			System.err.println("Falha ao inicializar o banco: " + e.getMessage());
		}
	}

	private static void rodar(Connection c, Path arquivo) throws Exception {
		String sql = lerSemUseNemCreateDatabase(arquivo);
		// divide em comandos por ";" no fim de linha (os scripts não usam DELIMITER nem triggers)
		for (String cmd : sql.split(";\\s*(\\r?\\n|$)")) {
			if (cmd.isBlank()) continue;
			try (Statement st = c.createStatement()) {
				st.execute(cmd);
			}
		}
	}

	private static String lerSemUseNemCreateDatabase(Path arquivo) throws IOException {
		StringBuilder sb = new StringBuilder();
		for (String linha : Files.readAllLines(arquivo, StandardCharsets.UTF_8)) {
			String t = linha.trim().toLowerCase();
			if (t.startsWith("use ") || t.startsWith("create database") || t.startsWith("--")) continue;
			sb.append(linha).append('\n');
		}
		return sb.toString();
	}
}
