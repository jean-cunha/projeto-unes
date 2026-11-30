package br.com.unes.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

/** Detalhe de uma disciplina: notas por avaliação e chamada (GET /api/aluno/matriculas/{id}). */
public class DisciplinaActivity extends Activity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_disciplina);

        ((TextView) findViewById(R.id.tituloTopo)).setText(getIntent().getStringExtra("disciplina"));
        findViewById(R.id.voltar).setOnClickListener(v -> finish());

        int id = getIntent().getIntExtra("matriculaId", -1);
        Api.matricula(Sessao.servidor(this), Sessao.token(this), id, new Api.Retorno() {
            @Override
            public void sucesso(JSONObject json) {
                if (isFinishing()) return;
                findViewById(R.id.carregando).setVisibility(View.GONE);
                mostrar(json);
            }

            @Override
            public void falha(int status, String msg) {
                if (isFinishing()) return;
                findViewById(R.id.carregando).setVisibility(View.GONE);
                if (status == 401) {
                    Sessao.sair(DisciplinaActivity.this);
                    Intent i = new Intent(DisciplinaActivity.this, LoginActivity.class);
                    i.putExtra("expirou", true);
                    i.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TASK | Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                    return;
                }
                TextView erro = findViewById(R.id.erro);
                erro.setText(msg);
                erro.setVisibility(View.VISIBLE);
            }
        });
    }

    private void mostrar(JSONObject m) {
        LayoutInflater inflater = LayoutInflater.from(this);

        ((TextView) findViewById(R.id.meta)).setText(
                m.optString("turma") + " · Prof. " + m.optString("professor")
                        + "\nMédia parcial: " + Formato.num(m, "media", 2)
                        + "  ·  Frequência: " + (m.isNull("frequencia") ? "—" : Formato.num(m, "frequencia", 1) + "%"));

        // ------------------------------------------------ notas
        LinearLayout notas = findViewById(R.id.listaNotas);
        JSONArray avaliacoes = m.optJSONArray("avaliacoes");
        if (avaliacoes != null && avaliacoes.length() > 0) {
            for (int i = 0; i < avaliacoes.length(); i++) {
                JSONObject a = avaliacoes.optJSONObject(i);
                String valor = a.isNull("nota") ? "a lançar"
                        : Formato.num(a, "nota", 2) + " / " + Formato.num(a, "valorMaximo", 2);
                int cor = a.isNull("nota") ? getColor(R.color.suave) : 0;
                PainelActivity.adicionarLinha(inflater, notas, a.optString("descricao"),
                        Formato.data(a.optString("data")), valor, cor);
            }
        } else {
            PainelActivity.adicionarLinha(inflater, notas, "Nenhuma avaliação cadastrada ainda.", "", "", 0);
        }
        findViewById(R.id.tituloNotas).setVisibility(View.VISIBLE);
        notas.setVisibility(View.VISIBLE);

        // ------------------------------------------------ chamada
        LinearLayout chamada = findViewById(R.id.listaChamada);
        JSONArray aulas = m.optJSONArray("chamada");
        if (aulas != null && aulas.length() > 0) {
            for (int i = 0; i < aulas.length(); i++) {
                JSONObject a = aulas.optJSONObject(i);
                boolean presente = a.optBoolean("presente");
                PainelActivity.adicionarLinha(inflater, chamada, Formato.data(a.optString("data")), "",
                        presente ? "Presente" : "Falta",
                        getColor(presente ? R.color.verde : R.color.vermelho));
            }
        } else {
            PainelActivity.adicionarLinha(inflater, chamada, "Nenhuma aula registrada.", "", "", 0);
        }
        TextView tituloChamada = findViewById(R.id.tituloChamada);
        tituloChamada.setText("Chamada · " + m.optInt("faltas") + " falta(s) em " + m.optInt("aulas") + " aula(s)");
        tituloChamada.setVisibility(View.VISIBLE);
        chamada.setVisibility(View.VISIBLE);
    }
}
