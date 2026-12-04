// =================================================================
// UNES — Painel do Aluno (consome GET /api/aluno/painel)
// =================================================================

const el = id => document.getElementById(id);

// ------------------------------------------------------------ abas
document.querySelectorAll(".abas button").forEach(botao => {
  botao.addEventListener("click", () => {
    document.querySelectorAll(".abas button").forEach(b => b.setAttribute("aria-selected", b === botao));
    ["semestre", "historico", "dados"].forEach(aba =>
      el("aba-" + aba).classList.toggle("oculto", aba !== botao.dataset.aba));
  });
});

// ------------------------------------------------------------ sair
el("sair").addEventListener("click", () => {
  Sessao.limpar();
  window.location.replace("login.html?saiu=1");
});

el("nomeTopo").textContent = Sessao.nome();

// ------------------------------------------------------------ etiquetas
function etiquetaSituacao(texto) {
  const cor = { "APROVADO": "e-verde", "REPROVADO": "e-vermelho", "EM CURSO": "e-azul" }[texto] || "e-cinza";
  return `<span class="etiqueta ${cor}">${esc(texto)}</span>`;
}

/** Barra de progresso com um "marco" no valor mínimo exigido. */
function barra(valor, maximo, minimo, neutra = false) {
  if (valor === null || valor === undefined) return `<div class="barra"></div>`;
  const pct = Math.max(0, Math.min(100, (valor / maximo) * 100));
  const marco = (minimo / maximo) * 100;
  // "neutra": média parcial de disciplina em curso — ainda faltam avaliações, então não pinta de vermelho
  const classe = neutra ? "" : (valor >= minimo ? "ok" : "ruim");
  return `<div class="barra ${classe}"><i style="width:${pct}%"></i><span class="marco" style="left:${marco}%" title="Mínimo: ${num(minimo)}"></span></div>`;
}

// ------------------------------------------------------------ cartão de disciplina
function cartaoDisciplina(m) {
  const somaMax = m.avaliacoes.reduce((s, a) => s + Number(a.valorMaximo), 0);
  // pontos que já foram avaliados (avaliações com nota lançada)
  const avaliado = m.avaliacoes.filter(a => a.nota !== null).reduce((s, a) => s + Number(a.valorMaximo), 0);
  const linhasNotas = m.avaliacoes.length
    ? m.avaliacoes.map(a => `
        <tr>
          <td>${esc(a.descricao)}<br><small>${dataBR(a.data)}</small></td>
          <td>${a.nota === null
              ? '<span class="pendente">a lançar</span>'
              : `<b>${num(a.nota)}</b> <small>/ ${num(a.valorMaximo)}</small>`}</td>
        </tr>`).join("")
    : `<tr><td class="pendente" colspan="2">Nenhuma avaliação cadastrada ainda.</td></tr>`;

  return `
    <article class="cartao disc">
      <div class="disc-topo">
        <div>
          <h3>${esc(m.disciplina)}</h3>
          <div class="meta">${esc(m.turma)} · Prof. ${esc(m.professor)}${m.sala ? " · " + esc(m.sala) : ""}</div>
        </div>
        ${etiquetaSituacao(m.situacaoExibida)}
      </div>

      ${m.alerta ? `<div class="alerta">⚠ ${esc(m.alerta)}</div>` : ""}

      <div class="metricas">
        <div class="metrica">
          <small><span>Média parcial</span><span>mín. ${num(m.mediaAprovacao, 1)}</span></small>
          <b>${num(m.media)}</b>
          ${barra(m.media === null ? null : Number(m.media), 10, Number(m.mediaAprovacao), true)}
          <small class="detalhe">${num(avaliado, 1)} de 10 pontos avaliados</small>
        </div>
        <div class="metrica">
          <small><span>Frequência</span><span>mín. ${num(m.frequenciaMinima, 0)}%</span></small>
          <b>${m.frequencia === null ? "—" : num(m.frequencia, 1) + "%"}</b>
          ${barra(m.frequencia === null ? null : Number(m.frequencia), 100, Number(m.frequenciaMinima))}
        </div>
      </div>

      <table class="notas">${linhasNotas}</table>
      ${somaMax > 0 && somaMax < 10
        ? `<small class="detalhe" style="color:var(--suave)">O professor distribuiu ${num(somaMax)} de 10 pontos até agora.</small>` : ""}

      <div class="disc-rodape">
        <span>${m.aulas} aula(s) · ${m.faltas} falta(s)</span>
        <button class="link-botao" data-chamada="${m.id}">Ver chamada</button>
      </div>
      <div class="chamada oculto" id="chamada-${m.id}"></div>
    </article>`;
}

// ------------------------------------------------------------ chamada (detalhe sob demanda)
async function alternarChamada(botao) {
  const id = botao.dataset.chamada;
  const caixa = el("chamada-" + id);
  if (!caixa.classList.contains("oculto")) {
    caixa.classList.add("oculto");
    botao.textContent = "Ver chamada";
    return;
  }
  botao.textContent = "Carregando…";
  try {
    const detalhe = await api("/api/aluno/matriculas/" + encodeURIComponent(id));
    caixa.innerHTML = detalhe.chamada.length
      ? detalhe.chamada.map(a => `<span class="${a.presente ? "p" : "f"}" title="${a.presente ? "Presente" : "Falta"}">${dataBR(a.data).substring(0, 5)} ${a.presente ? "P" : "F"}</span>`).join("")
      : '<span class="e-cinza">Nenhuma aula registrada.</span>';
    caixa.classList.remove("oculto");
    botao.textContent = "Ocultar chamada";
  } catch (erro) {
    botao.textContent = "Ver chamada";
    alert(erro.message);
  }
}

document.addEventListener("click", e => {
  const b = e.target.closest("[data-chamada]");
  if (b) alternarChamada(b);
});

// ------------------------------------------------------------ carga inicial
async function carregar() {
  try {
    const p = await api("/api/aluno/painel");
    const a = p.aluno;
    const primeiroNome = a.nomeExibicao.split(" ")[0];
    el("ola").textContent = "Olá, " + primeiroNome + "!";
    el("nomeTopo").textContent = a.nomeExibicao;
    el("subtitulo").textContent = `${a.curso} · RA ${a.ra} · ${titulo(a.turno)}`;

    // Semestre atual
    const lista = p.emCurso;
    el("disciplinas").innerHTML = lista.length
      ? lista.map(cartaoDisciplina).join("")
      : '<div class="cartao vazio">Você não tem disciplinas em curso neste período.</div>';

    // Resumo: médias simples entre as disciplinas que já têm valor
    const medias = lista.map(m => m.media).filter(v => v !== null).map(Number);
    const freqs = lista.map(m => m.frequencia).filter(v => v !== null).map(Number);
    const media = vs => vs.length ? vs.reduce((s, v) => s + v, 0) / vs.length : null;
    el("rDisc").textContent = lista.length;
    el("rMedia").textContent = num(media(medias));
    el("rFreq").textContent = freqs.length ? num(media(freqs), 1) + "%" : "—";
    el("rFaltas").textContent = lista.reduce((s, m) => s + m.faltas, 0);

    // Histórico
    el("historico").innerHTML = p.historico.length
      ? p.historico.map(m => `
          <tr>
            <td>${esc(m.periodo)}</td>
            <td>${esc(m.disciplina)}</td>
            <td>${esc(m.turma)}</td>
            <td class="num">${num(m.media)}</td>
            <td class="num">${m.frequencia === null ? "—" : num(m.frequencia, 1) + "%"}</td>
            <td>${etiquetaSituacao(m.situacaoExibida)}</td>
          </tr>`).join("")
      : '<tr><td colspan="6" class="vazio">Nenhum período concluído ainda.</td></tr>';

    // Meus dados (sem CPF nem dados de saúde — só o necessário)
    const campos = [
      ["Nome", a.nome], ["RA", a.ra], ["Curso", a.curso],
      ["Turno", titulo(a.turno)], ["Modalidade", titulo(a.modalidade)], ["Situação", titulo(a.status)],
      ["E-mail", a.email], ["Telefone", a.telefone], ["Ingresso", dataBR(a.dataIngresso)]
    ];
    el("dadosAluno").innerHTML = campos.map(([r, v]) => `<div><small>${r}</small><b>${esc(v || "—")}</b></div>`).join("");
  } catch (erro) {
    el("subtitulo").textContent = "";
    el("disciplinas").innerHTML = "";
    el("erroGeral").textContent = erro.message;
    el("erroGeral").classList.remove("oculto");
  }
}

// ------------------------------------------------------------ troca de senha
el("formSenha").addEventListener("submit", async e => {
  e.preventDefault();
  const msg = el("msgSenha");
  const mostrar = (t, ok) => { msg.textContent = t; msg.className = "aviso " + (ok ? "aviso-ok" : "aviso-erro"); };
  const atual = el("senhaAtual").value, nova = el("senhaNova").value, conf = el("senhaConfirma").value;

  if (nova.length < 6) return mostrar("A nova senha precisa ter pelo menos 6 caracteres.");
  if (nova !== conf) return mostrar("A confirmação não confere com a nova senha.");

  el("btSenha").disabled = true;
  try {
    const r = await api("/api/aluno/senha", { metodo: "POST", corpo: { senhaAtual: atual, senhaNova: nova } });
    mostrar(r.mensagem, true);
    e.target.reset();
  } catch (erro) {
    mostrar(erro.message);
  } finally {
    el("btSenha").disabled = false;
  }
});

carregar();
