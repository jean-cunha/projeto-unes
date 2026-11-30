package br.com.unes.api;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * JSON mínimo, sem biblioteca externa.
 *
 * Escrita: aceita Map, Collection, String, Number, Boolean, datas e null.
 * Leitura: só objetos "planos" ({"chave": "valor", ...}), que é tudo o que a
 * API recebe (login e troca de senha).
 */
public final class Json {

	private Json() {
	}

	/** Atalho para montar objetos mantendo a ordem das chaves. */
	public static Map<String, Object> objeto(Object... chavesEValores) {
		Map<String, Object> m = new LinkedHashMap<>();
		for (int i = 0; i + 1 < chavesEValores.length; i += 2) {
			m.put((String) chavesEValores[i], chavesEValores[i + 1]);
		}
		return m;
	}

	public static String escrever(Object valor) {
		StringBuilder sb = new StringBuilder();
		escrever(sb, valor);
		return sb.toString();
	}

	private static void escrever(StringBuilder sb, Object v) {
		if (v == null) {
			sb.append("null");
		} else if (v instanceof String s) {
			texto(sb, s);
		} else if (v instanceof BigDecimal b) {
			sb.append(b.toPlainString());
		} else if (v instanceof Number || v instanceof Boolean) {
			sb.append(v);
		} else if (v instanceof LocalDate || v instanceof LocalDateTime) {
			texto(sb, v.toString());
		} else if (v instanceof Map<?, ?> m) {
			sb.append('{');
			boolean primeiro = true;
			for (Map.Entry<?, ?> e : m.entrySet()) {
				if (!primeiro) sb.append(',');
				primeiro = false;
				texto(sb, String.valueOf(e.getKey()));
				sb.append(':');
				escrever(sb, e.getValue());
			}
			sb.append('}');
		} else if (v instanceof Collection<?> c) {
			sb.append('[');
			boolean primeiro = true;
			for (Object item : c) {
				if (!primeiro) sb.append(',');
				primeiro = false;
				escrever(sb, item);
			}
			sb.append(']');
		} else {
			texto(sb, v.toString());
		}
	}

	private static void texto(StringBuilder sb, String s) {
		sb.append('"');
		for (int i = 0; i < s.length(); i++) {
			char c = s.charAt(i);
			switch (c) {
			case '"' -> sb.append("\\\"");
			case '\\' -> sb.append("\\\\");
			case '\n' -> sb.append("\\n");
			case '\r' -> sb.append("\\r");
			case '\t' -> sb.append("\\t");
			case '<' -> sb.append("\\u003c"); // evita fechar <script> por acidente
			default -> {
				if (c < 0x20) sb.append(String.format("\\u%04x", (int) c));
				else sb.append(c);
			}
			}
		}
		sb.append('"');
	}

	/**
	 * Lê um objeto JSON plano. Valores string, número, true/false e null viram
	 * String (ou null). Objetos/listas aninhados não são aceitos.
	 */
	public static Map<String, String> lerObjeto(String json) {
		Leitor l = new Leitor(json == null ? "" : json);
		Map<String, String> m = new LinkedHashMap<>();
		l.espacos();
		l.esperar('{');
		l.espacos();
		if (l.olhar() == '}') {
			l.pos++;
			return m;
		}
		while (true) {
			l.espacos();
			String chave = l.lerTexto();
			l.espacos();
			l.esperar(':');
			l.espacos();
			m.put(chave, l.lerValorSimples());
			l.espacos();
			char c = l.proximo();
			if (c == '}') break;
			if (c != ',') throw new IllegalArgumentException("JSON inválido.");
		}
		return m;
	}

	private static final class Leitor {
		private final String s;
		private int pos;

		Leitor(String s) {
			this.s = s;
		}

		char olhar() {
			if (pos >= s.length()) throw new IllegalArgumentException("JSON incompleto.");
			return s.charAt(pos);
		}

		char proximo() {
			char c = olhar();
			pos++;
			return c;
		}

		void espacos() {
			while (pos < s.length() && Character.isWhitespace(s.charAt(pos))) pos++;
		}

		void esperar(char c) {
			if (proximo() != c) throw new IllegalArgumentException("JSON inválido.");
		}

		String lerTexto() {
			esperar('"');
			StringBuilder sb = new StringBuilder();
			while (true) {
				char c = proximo();
				if (c == '"') return sb.toString();
				if (c != '\\') {
					sb.append(c);
					continue;
				}
				char e = proximo();
				switch (e) {
				case 'n' -> sb.append('\n');
				case 'r' -> sb.append('\r');
				case 't' -> sb.append('\t');
				case 'b' -> sb.append('\b');
				case 'f' -> sb.append('\f');
				case 'u' -> {
					if (pos + 4 > s.length()) throw new IllegalArgumentException("JSON inválido.");
					sb.append((char) Integer.parseInt(s.substring(pos, pos + 4), 16));
					pos += 4;
				}
				default -> sb.append(e); // \" \\ \/
				}
			}
		}

		String lerValorSimples() {
			char c = olhar();
			if (c == '"') return lerTexto();
			if (c == '{' || c == '[') throw new IllegalArgumentException("JSON inválido.");
			int inicio = pos;
			while (pos < s.length() && ",} \t\r\n".indexOf(s.charAt(pos)) < 0) pos++;
			String bruto = s.substring(inicio, pos);
			return "null".equals(bruto) ? null : bruto;
		}
	}
}
