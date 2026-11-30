package br.com.unes.api;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * Token de sessão assinado com HMAC-SHA256 (mesma ideia de um JWT, só que
 * mais simples). Formato: base64url(usuarioId:alunoId:expiraEm).base64url(assinatura)
 *
 * O servidor não guarda sessão: ele só confere a assinatura. Quem não tem o
 * segredo não consegue gerar nem alterar um token (ex.: trocar o alunoId para
 * ver a nota de outro aluno).
 */
public final class Token {

	/** Dados que o token carrega. */
	public record Dados(int usuarioId, int alunoId, long expiraEm) {
	}

	private static final long DURACAO_SEGUNDOS = 8 * 60 * 60; // 8 horas
	private static final byte[] SEGREDO = carregarSegredo();

	private Token() {
	}

	/**
	 * Usa a variável de ambiente UNES_TOKEN_SEGREDO se existir. Senão, gera um
	 * segredo aleatório a cada vez que o servidor sobe (todo mundo precisa
	 * entrar de novo depois de reiniciar, o que é aceitável aqui).
	 */
	private static byte[] carregarSegredo() {
		String env = System.getenv("UNES_TOKEN_SEGREDO");
		if (env != null && env.length() >= 32) return env.getBytes(StandardCharsets.UTF_8);
		byte[] b = new byte[32];
		new SecureRandom().nextBytes(b);
		return b;
	}

	public static String gerar(int usuarioId, int alunoId) {
		long expira = Instant.now().getEpochSecond() + DURACAO_SEGUNDOS;
		String corpo = b64(usuarioId + ":" + alunoId + ":" + expira);
		return corpo + "." + b64(assinar(corpo));
	}

	/** Devolve os dados se o token for válido e não estiver vencido; senão null. */
	public static Dados validar(String token) {
		if (token == null) return null;
		int ponto = token.indexOf('.');
		if (ponto <= 0) return null;
		String corpo = token.substring(0, ponto);
		try {
			byte[] recebida = Base64.getUrlDecoder().decode(token.substring(ponto + 1));
			if (!MessageDigest.isEqual(recebida, assinar(corpo))) return null;
			String[] p = new String(Base64.getUrlDecoder().decode(corpo), StandardCharsets.UTF_8).split(":");
			Dados d = new Dados(Integer.parseInt(p[0]), Integer.parseInt(p[1]), Long.parseLong(p[2]));
			return d.expiraEm() > Instant.now().getEpochSecond() ? d : null;
		} catch (RuntimeException e) {
			return null;
		}
	}

	private static byte[] assinar(String corpo) {
		try {
			Mac mac = Mac.getInstance("HmacSHA256");
			mac.init(new SecretKeySpec(SEGREDO, "HmacSHA256"));
			return mac.doFinal(corpo.getBytes(StandardCharsets.UTF_8));
		} catch (GeneralSecurityException e) {
			throw new IllegalStateException("HMAC indisponível", e);
		}
	}

	private static String b64(String s) {
		return b64(s.getBytes(StandardCharsets.UTF_8));
	}

	private static String b64(byte[] b) {
		return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
	}
}
