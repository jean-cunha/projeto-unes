package br.com.unes.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ProgressBar;
import android.widget.TextView;

import org.json.JSONObject;

/** Tela de login: mesmo usuário e senha do site (POST /api/login). */
public class LoginActivity extends Activity {

    private EditText campoLogin, campoSenha, campoServidor;
    private Button botaoEntrar;
    private ProgressBar carregando;
    private TextView mensagem;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Já tem sessão salva? Vai direto para o painel.
        if (Sessao.token(this) != null) {
            abrirPainel();
            return;
        }

        setContentView(R.layout.activity_login);
        campoLogin = findViewById(R.id.login);
        campoSenha = findViewById(R.id.senha);
        campoServidor = findViewById(R.id.servidor);
        botaoEntrar = findViewById(R.id.entrar);
        carregando = findViewById(R.id.carregando);
        mensagem = findViewById(R.id.mensagem);

        campoServidor.setText(Sessao.servidor(this));

        View areaServidor = findViewById(R.id.areaServidor);
        findViewById(R.id.mostrarServidor).setOnClickListener(v ->
                areaServidor.setVisibility(areaServidor.getVisibility() == View.VISIBLE ? View.GONE : View.VISIBLE));

        if (getIntent().getBooleanExtra("expirou", false)) {
            mostrarErro("Sua sessão expirou. Entre novamente.");
        }

        botaoEntrar.setOnClickListener(v -> entrar());
    }

    private void entrar() {
        String login = campoLogin.getText().toString().trim();
        String senha = campoSenha.getText().toString();
        if (login.isEmpty() || senha.isEmpty()) {
            mostrarErro("Informe usuário e senha.");
            return;
        }

        String servidor = campoServidor.getText().toString();
        if (!servidor.trim().isEmpty()) Sessao.salvarServidor(this, servidor);

        carregar(true);
        Api.login(Sessao.servidor(this), login, senha, new Api.Retorno() {
            @Override
            public void sucesso(JSONObject json) {
                if (isFinishing()) return;
                Sessao.entrar(LoginActivity.this, json.optString("token"), json.optString("nome"));
                abrirPainel();
            }

            @Override
            public void falha(int status, String msg) {
                if (isFinishing()) return;
                carregar(false);
                campoSenha.setText("");
                mostrarErro(msg);
            }
        });
    }

    private void carregar(boolean sim) {
        botaoEntrar.setEnabled(!sim);
        botaoEntrar.setText(sim ? "Entrando…" : "Entrar");
        carregando.setVisibility(sim ? View.VISIBLE : View.GONE);
        if (sim) mensagem.setVisibility(View.GONE);
    }

    private void mostrarErro(String texto) {
        mensagem.setText(texto);
        mensagem.setVisibility(View.VISIBLE);
    }

    private void abrirPainel() {
        startActivity(new Intent(this, PainelActivity.class));
        finish();
    }
}
