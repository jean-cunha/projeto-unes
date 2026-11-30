package br.com.unes.app;

import android.app.Activity;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

/** Painel do aluno: disciplinas em curso, histórico e dados (GET /api/aluno/painel). */
public class PainelActivity extends Activity {

    private LinearLayout listaDisciplinas, listaHistorico, listaDados;
    private TextView ola, subtitulo, erro;
    private ProgressBar carregando;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_painel);

        ola = findViewById(R.id.ola);
        subtitulo = findViewById(R.id.subtitulo);
        erro = findViewById(R.id.erro);
        carregando = findViewById(R.id.carregando);
        listaDisciplinas = findViewById(R.id.listaDisciplinas);
        listaHistorico = findViewById(R.id.listaHistorico);
        listaDados = findViewById(R.id.listaDados);

        String nome = Sessao.nome(this);
        if (!nome.isEmpty()) ola.setText("Olá, " + primeiroNome(nome) + "!");

        findViewById(R.id.sair).setOnClickListener(v -> {
            Sessao.sair(this);
            startActivity(new Intent(this, LoginActivity.class));
            finish();
        });
        findViewById(R.id.atualizar).setOnClickListener(v -> carregar());

        carregar();
    }

    private void carregar() {
        carregando.setVisibility(View.VISIBLE);
        erro.setVisibility(View.GONE);

        Api.painel(Sessao.servidor(this), Sessao.token(this), new Api.Retorno() {
            @Override
            public void sucesso(JSONObject json) {
                if (isFinishing()) return;
                carregando.setVisibility(View.GONE);
                mostrar(json);
            }

            @Override
            public void falha(int status, String msg) {
                if (isFinishing()) return;
                carregando.setVisibility(View.GONE);
                if (status == 401) { // token vencido ou inválido
                    Sessao.sair(PainelActivity.this);
                    Intent i = new Intent(PainelActivity.this, LoginActivity.class);
                    i.putExtra("expirou", true);
                    startActivity(i);
                    finish();
                    return;
                }
                erro.setText(msg);
                erro.setVisibility(View.VISIBLE);
            }
        });
    }

    private void mostrar(JSONObject painel) {
        JSONObject aluno = painel.optJSONObject("aluno");
        JSONArray emCurso = painel.optJSONArray("emCurso");
        JSONArray historico = painel.optJSONArray("historico");
        if (aluno == null || emCurso == null || historico == null) return;

        ola.setText("Olá, " + primeiroNome(aluno.optString("nomeExibicao")) + "!");
        subtitulo.setText(aluno.optString("curso") + " · RA " + aluno.optString("ra"));

        // ---------------------------------------------------- disciplinas em curso
        listaDisciplinas.removeAllViews();
        double somaMedia = 0, somaFreq = 0;
        int qtdMedia = 0, qtdFreq = 0, faltas = 0;
        LayoutInflater inflater = LayoutInflater.from(this);

        for (int i = 0; i < emCurso.length(); i++) {
            JSONObject m = emCurso.optJSONObject(i);
            listaDisciplinas.addView(cartaoDisciplina(inflater, m));
            if (!m.isNull("media")) { somaMedia += m.optDouble("media"); qtdMedia++; }
            if (!m.isNull("frequencia")) { somaFreq += m.optDouble("frequencia"); qtdFreq++; }
            faltas += m.optInt("faltas");
        }
        if (emCurso.length() == 0) {
            TextView vazio = new TextView(this);
            vazio.setText("Você não tem disciplinas em curso neste período.");
            vazio.setTextColor(getColor(R.color.suave));
            listaDisciplinas.addView(vazio);
        }

        ((TextView) findViewById(R.id.rMedia)).setText(qtdMedia == 0 ? "—" : Formato.num(somaMedia / qtdMedia, 2));
        ((TextView) findViewById(R.id.rFreq)).setText(qtdFreq == 0 ? "—" : Formato.num(somaFreq / qtdFreq, 0) + "%");
        ((TextView) findViewById(R.id.rFaltas)).setText(String.valueOf(faltas));
        findViewById(R.id.resumo).setVisibility(View.VISIBLE);
        findViewById(R.id.tituloSemestre).setVisibility(View.VISIBLE);

        // ---------------------------------------------------- histórico
        listaHistorico.removeAllViews();
        for (int i = 0; i < historico.length(); i++) {
            JSONObject m = historico.optJSONObject(i);
            String freq = m.isNull("frequencia") ? "" : " · freq. " + Formato.num(m, "frequencia", 1) + "%";
            adicionarLinha(inflater, listaHistorico, m.optString("disciplina"),
                    m.optString("periodo") + " · " + m.optString("situacaoExibida") + freq,
                    Formato.num(m, "media", 2), corSituacao(m.optString("situacaoExibida")));
        }
        if (historico.length() == 0) {
            adicionarLinha(inflater, listaHistorico, "Nenhum período concluído ainda.", "", "", 0);
        }
        findViewById(R.id.tituloHistorico).setVisibility(View.VISIBLE);
        listaHistorico.setVisibility(View.VISIBLE);

        // ---------------------------------------------------- meus dados
        listaDados.removeAllViews();
        String[][] campos = {
                {"Nome", aluno.optString("nome")},
                {"RA", aluno.optString("ra")},
                {"Curso", aluno.optString("curso")},
                {"Turno", Formato.titulo(aluno.optString("turno"))},
                {"Situação", Formato.titulo(aluno.optString("status"))},
                {"E-mail", aluno.optString("email")},
                {"Ingresso", Formato.data(aluno.optString("dataIngresso"))}
        };
        for (String[] c : campos) adicionarLinha(inflater, listaDados, c[1], c[0], "", 0);
        findViewById(R.id.tituloDados).setVisibility(View.VISIBLE);
        listaDados.setVisibility(View.VISIBLE);
    }

    private View cartaoDisciplina(LayoutInflater inflater, JSONObject m) {
        View v = inflater.inflate(R.layout.item_disciplina, listaDisciplinas, false);

        ((TextView) v.findViewById(R.id.disciplina)).setText(m.optString("disciplina"));
        ((TextView) v.findViewById(R.id.meta)).setText(m.optString("turma") + " · Prof. " + m.optString("professor"));

        TextView situacao = v.findViewById(R.id.situacao);
        situacao.setText(m.optString("situacaoExibida"));
        situacao.setTextColor(getColor(R.color.azul));

        TextView alerta = v.findViewById(R.id.alerta);
        if (!m.isNull("alerta")) {
            alerta.setText("⚠ " + m.optString("alerta"));
            alerta.setVisibility(View.VISIBLE);
        }

        // Média parcial: barra neutra (azul), pois ainda faltam avaliações
        ((TextView) v.findViewById(R.id.rotuloMedia)).setText("Média parcial (mín. " + Formato.num(m, "mediaAprovacao", 1) + ")");
        ((TextView) v.findViewById(R.id.media)).setText(Formato.num(m, "media", 2));
        ProgressBar barraMedia = v.findViewById(R.id.barraMedia);
        barraMedia.setProgress(m.isNull("media") ? 0 : (int) Math.round(m.optDouble("media") * 10));
        barraMedia.setProgressTintList(ColorStateList.valueOf(getColor(R.color.lavanda)));

        double avaliado = 0;
        JSONArray avaliacoes = m.optJSONArray("avaliacoes");
        if (avaliacoes != null) {
            for (int i = 0; i < avaliacoes.length(); i++) {
                JSONObject a = avaliacoes.optJSONObject(i);
                if (!a.isNull("nota")) avaliado += a.optDouble("valorMaximo");
            }
        }
        ((TextView) v.findViewById(R.id.pontos)).setText(Formato.num(avaliado, 1) + " de 10 pontos avaliados");

        // Frequência: verde se está acima do mínimo, vermelha se abaixo
        double freqMin = m.optDouble("frequenciaMinima", 75);
        ((TextView) v.findViewById(R.id.rotuloFreq)).setText("Frequência (mín. " + Formato.num(freqMin, 0) + "%)");
        ((TextView) v.findViewById(R.id.frequencia)).setText(
                m.isNull("frequencia") ? "—" : Formato.num(m, "frequencia", 1) + "%");
        ProgressBar barraFreq = v.findViewById(R.id.barraFreq);
        if (!m.isNull("frequencia")) {
            double f = m.optDouble("frequencia");
            barraFreq.setProgress((int) Math.round(f));
            barraFreq.setProgressTintList(ColorStateList.valueOf(getColor(f >= freqMin ? R.color.verde : R.color.vermelho)));
        }
        ((TextView) v.findViewById(R.id.faltas)).setText(m.optInt("aulas") + " aula(s) · " + m.optInt("faltas") + " falta(s)");

        int id = m.optInt("id");
        String nome = m.optString("disciplina");
        v.setOnClickListener(x -> {
            Intent i = new Intent(this, DisciplinaActivity.class);
            i.putExtra("matriculaId", id);
            i.putExtra("disciplina", nome);
            startActivity(i);
        });
        return v;
    }

    /** Adiciona uma linha "título / subtítulo / valor" com divisória. */
    static void adicionarLinha(LayoutInflater inflater, ViewGroup lista, String titulo, String sub, String valor, int corValor) {
        if (lista.getChildCount() > 0) {
            View divisoria = new View(lista.getContext());
            divisoria.setBackgroundColor(lista.getContext().getColor(R.color.borda));
            lista.addView(divisoria, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1));
        }
        View linha = inflater.inflate(R.layout.item_linha, lista, false);
        ((TextView) linha.findViewById(R.id.titulo)).setText(titulo);
        TextView tSub = linha.findViewById(R.id.sub);
        tSub.setText(sub);
        tSub.setVisibility(sub.isEmpty() ? View.GONE : View.VISIBLE);
        TextView tValor = linha.findViewById(R.id.valor);
        tValor.setText(valor);
        if (corValor != 0) tValor.setTextColor(corValor);
        lista.addView(linha);
    }

    private int corSituacao(String situacao) {
        if ("APROVADO".equals(situacao)) return getColor(R.color.verde);
        if ("REPROVADO".equals(situacao)) return getColor(R.color.vermelho);
        return getColor(R.color.texto);
    }

    private static String primeiroNome(String nome) {
        String n = nome == null ? "" : nome.trim();
        int espaco = n.indexOf(' ');
        return espaco > 0 ? n.substring(0, espaco) : n;
    }
}
