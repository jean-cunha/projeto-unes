package br.com.unes.app;

import android.content.Context;
import android.content.SharedPreferences;

/** Guarda token, nome do aluno e endereço do servidor no aparelho. */
public final class Sessao {

    /**
     * Endereço padrão da API.
     * - Emulador do Android Studio: 10.0.2.2 é o "localhost" do seu PC.
     * - Celular de verdade: use o IP do PC na rede Wi-Fi (ex.: http://192.168.0.15:8080).
     * - API publicada: use o endereço https dela.
     */
    public static final String SERVIDOR_PADRAO = "http://10.0.2.2:8080";

    private static final String ARQUIVO = "unes_sessao";

    private Sessao() {
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(ARQUIVO, Context.MODE_PRIVATE);
    }

    public static String servidor(Context c) {
        return prefs(c).getString("servidor", SERVIDOR_PADRAO);
    }

    public static void salvarServidor(Context c, String servidor) {
        String limpo = servidor.trim();
        while (limpo.endsWith("/")) limpo = limpo.substring(0, limpo.length() - 1);
        if (!limpo.startsWith("http://") && !limpo.startsWith("https://")) limpo = "http://" + limpo;
        prefs(c).edit().putString("servidor", limpo).apply();
    }

    public static String token(Context c) {
        return prefs(c).getString("token", null);
    }

    public static String nome(Context c) {
        return prefs(c).getString("nome", "");
    }

    public static void entrar(Context c, String token, String nome) {
        prefs(c).edit().putString("token", token).putString("nome", nome).apply();
    }

    public static void sair(Context c) {
        prefs(c).edit().remove("token").remove("nome").apply();
    }
}
