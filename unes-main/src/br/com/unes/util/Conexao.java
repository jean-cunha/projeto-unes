package br.com.unes.util;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;

/**
 * Conexão com o MySQL. Sem variáveis de ambiente usa o MySQL local (modo Eclipse).
 * Na nuvem (Railway) use UNES_DB_URL, UNES_DB_USER e UNES_DB_SENHA.
 */
public class Conexao {
	private static final String URL = valor("UNES_DB_URL",
			"jdbc:mysql://localhost:3306/unes?useSSL=false&serverTimezone=UTC&allowPublicKeyRetrieval=true");
	private static final String USUARIO = valor("UNES_DB_USER", "root");
	private static final String SENHA = valor("UNES_DB_SENHA", "123456");

	private static String valor(String nome, String padrao) {
		String v = System.getenv(nome);
		return (v == null || v.isBlank()) ? padrao : v;
	}

	public static Connection getConexao() {
		try {
			return DriverManager.getConnection(URL, USUARIO, SENHA);
		} catch (SQLException e) {
			throw new RuntimeException("Erro ao ligar com banco de dados" + e.getMessage());
		}
	}
}
