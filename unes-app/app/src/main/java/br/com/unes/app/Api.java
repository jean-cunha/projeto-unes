package br.com.unes.app;

import android.os.Handler;
import android.os.Looper;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Cliente da API UNES (a mesma que o site usa).
 *
 * O Android proíbe rede na thread principal, então cada chamada roda numa
 * thread separada (executor) e o resultado volta para a thread da tela
 * pelo Handler.
 */
public final class Api {

    /** Resultado de uma chamada. status 0 = sem conexão. */
    public interface Retorno {
        void sucesso(JSONObject json);

        void falha(int status, String mensagem);
    }

    private static final ExecutorService EXECUTOR = Executors.newFixedThreadPool(3);
    private static final Handler TELA = new Handler(Looper.getMainLooper());

    private Api() {
    }

    public static void login(String servidor, String login, String senha, Retorno r) {
        try {
            JSONObject corpo = new JSONObject();
            corpo.put("login", login);
            corpo.put("senha", senha);
            chamar(servidor, "POST", "/api/login", null, corpo.toString(), r);
        } catch (JSONException e) {
            r.falha(0, "Erro ao montar a requisição.");
        }
    }

    public static void painel(String servidor, String token, Retorno r) {
        chamar(servidor, "GET", "/api/aluno/painel", token, null, r);
    }

    public static void matricula(String servidor, String token, int id, Retorno r) {
        chamar(servidor, "GET", "/api/aluno/matriculas/" + id, token, null, r);
    }

    private static void chamar(String servidor, String metodo, String caminho, String token,
                               String corpo, Retorno r) {
        EXECUTOR.execute(() -> {
            HttpURLConnection con = null;
            try {
                con = (HttpURLConnection) new URL(servidor + caminho).openConnection();
                con.setRequestMethod(metodo);
                con.setConnectTimeout(8000);
                con.setReadTimeout(15000);
                con.setRequestProperty("Accept", "application/json");
                if (token != null) con.setRequestProperty("Authorization", "Bearer " + token);
                if (corpo != null) {
                    con.setDoOutput(true);
                    con.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                    try (OutputStream out = con.getOutputStream()) {
                        out.write(corpo.getBytes(StandardCharsets.UTF_8));
                    }
                }

                int status = con.getResponseCode();
                InputStream in = status < 400 ? con.getInputStream() : con.getErrorStream();
                String texto = in == null ? "" : ler(in);
                JSONObject json = texto.isEmpty() ? new JSONObject() : new JSONObject(texto);

                if (status >= 200 && status < 300) {
                    TELA.post(() -> r.sucesso(json));
                } else {
                    String msg = json.optString("erro", "Erro no servidor (" + status + ").");
                    TELA.post(() -> r.falha(status, msg));
                }
            } catch (IOException e) {
                TELA.post(() -> r.falha(0, "Não foi possível conectar ao servidor. Confira o endereço e a internet."));
            } catch (JSONException e) {
                TELA.post(() -> r.falha(0, "Resposta inválida do servidor."));
            } finally {
                if (con != null) con.disconnect();
            }
        });
    }

    private static String ler(InputStream in) throws IOException {
        try (InputStream entrada = in; ByteArrayOutputStream buffer = new ByteArrayOutputStream()) {
            byte[] bloco = new byte[4096];
            int lidos;
            while ((lidos = entrada.read(bloco)) != -1) buffer.write(bloco, 0, lidos);
            return buffer.toString("UTF-8");
        }
    }
}
