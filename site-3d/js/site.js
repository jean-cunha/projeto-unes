// =================================================================
// UNES — página inicial: tour 3D, diretório de andares, cursos e inscrição
// =================================================================
import { Maquete, NOMES_ANDAR } from './maquete/maquete.js';

const $ = id => document.getElementById(id);
const toque = matchMedia('(pointer: coarse)').matches;
$('ano').textContent = new Date().getFullYear();

// ------------------------------------------------------------ menu no celular
const menu = $('menu'), menuBotao = $('menuBotao');
menuBotao.addEventListener('click', () => menuBotao.setAttribute('aria-expanded', menu.classList.toggle('aberto')));
menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { menu.classList.remove('aberto'); menuBotao.setAttribute('aria-expanded', 'false'); }));

// ------------------------------------------------------------ cursos (detalhes do site + dados do sistema quando houver)
const CURSOS = [
  {
    nome: 'Análise e Desenvolvimento de Sistemas', grau: 'Tecnólogo', semestres: 5, cargaHoraria: 2000, modalidade: 'PRESENCIAL', turno: 'Noturno',
    resumo: 'Para quem quer programar e colocar sistemas no ar: back-end, front-end, banco de dados e aplicativos.',
    aprende: ['Lógica e programação em Java', 'Banco de dados, SQL e modelagem', 'Desenvolvimento web: HTML, CSS, JavaScript e APIs', 'Aplicativos Android', 'Engenharia de software, Git e métodos ágeis'],
    onde: 'Aulas práticas nos Laboratórios I a IV, no 1º andar, com um computador por aluno.', sala: 'Laboratório I', andar: 1
  },
  {
    nome: 'Ciência da Computação', grau: 'Bacharelado', semestres: 8, cargaHoraria: 3200, modalidade: 'PRESENCIAL', turno: 'Noturno',
    resumo: 'Base forte em algoritmos, matemática e arquitetura de computadores para quem quer ir fundo em sistemas complexos e inteligência artificial.',
    aprende: ['Algoritmos e estruturas de dados', 'Cálculo, álgebra linear e estatística', 'Sistemas operacionais e compiladores', 'Inteligência artificial e aprendizado de máquina', 'Computação gráfica'],
    onde: 'Laboratórios do 1º andar e salas multiuso para projetos em grupo.', sala: 'Multiuso I', andar: 1
  },
  {
    nome: 'Redes de Computadores', grau: 'Tecnólogo', semestres: 5, cargaHoraria: 2000, modalidade: 'HIBRIDO', turno: 'Noturno',
    resumo: 'Cabeamento, roteamento, servidores e segurança, com aula prática na bancada de redes.',
    aprende: ['Cabeamento estruturado Cat6 e certificação', 'Roteamento e switching', 'Servidores Linux e Windows', 'Segurança da informação', 'Computação em nuvem'],
    onde: 'Sala de redes no 1º andar, com rack e bancada próprios, e visitas técnicas à sala do servidor no térreo.', sala: 'Sala de redes', andar: 1
  },
  {
    nome: 'Sistemas de Informação', grau: 'Bacharelado', semestres: 8, cargaHoraria: 3000, modalidade: 'PRESENCIAL', turno: 'Noturno',
    resumo: 'Tecnologia a serviço do negócio: sistemas, dados e gestão de projetos.',
    aprende: ['Programação e banco de dados', 'Análise de requisitos e UML', 'Gestão de projetos', 'Análise de dados e BI', 'Empreendedorismo e inovação'],
    onde: 'Laboratórios no 1º andar e salas de aula no 2º andar.', sala: 'Laboratório III', andar: 1
  },
  {
    nome: 'Gestão da Tecnologia da Informação', grau: 'Tecnólogo', semestres: 4, cargaHoraria: 1600, modalidade: 'EAD', turno: 'Horário livre',
    resumo: 'Para quem já trabalha na área e quer liderar equipes, contratos e orçamentos de TI.',
    aprende: ['Governança de TI com ITIL e COBIT', 'Gestão de pessoas e de contratos', 'Orçamento e custos de TI', 'Segurança e LGPD', 'Gestão de serviços'],
    onde: 'Aulas online, com encontros presenciais no auditório do térreo.', sala: 'Auditório', andar: 0
  },
  {
    nome: 'Administração', grau: 'Bacharelado', semestres: 8, cargaHoraria: 3000, modalidade: 'HIBRIDO', turno: 'Noturno',
    resumo: 'Gestão de empresas com foco em transformação digital.',
    aprende: ['Finanças e contabilidade', 'Marketing e marketing digital', 'Gestão de pessoas', 'Logística e operações', 'Transformação digital nos negócios'],
    onde: 'Salas de aula no 2º andar.', sala: 'Sala de aula', andar: 2
  }
];
const MODALIDADE = { PRESENCIAL: 'Presencial', EAD: 'EAD', HIBRIDO: 'Híbrido' };
const normal = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
let cursos = CURSOS;

function desenharCursos(filtro = 'todos') {
  const lista = cursos.filter(c => filtro === 'todos' || c.grau === filtro);
  $('listaCursos').innerHTML = lista.length ? lista.map((c, k) => `
    <details class="curso">
      <summary>
        <div><h3>${esc(c.nome)}</h3><span class="grau">${esc(c.grau || 'Graduação')}</span>
          <span class="resumo-movel">${esc(c.semestres)} semestres, ${esc(MODALIDADE[c.modalidade] || c.modalidade)}</span></div>
        <div class="info"><small>Duração</small><b>${esc(c.semestres)} semestres</b></div>
        <div class="info"><small>Carga horária</small><b>${Number(c.cargaHoraria).toLocaleString('pt-BR')} h</b></div>
        <div class="info info-modalidade"><small>${esc(c.turno || 'Modalidade')}</small><b>${esc(MODALIDADE[c.modalidade] || c.modalidade)}</b></div>
        <span class="seta" aria-hidden="true"></span>
      </summary>
      <div class="curso-corpo">
        <div>
          ${c.resumo ? `<p>${esc(c.resumo)}</p>` : ''}
          ${c.aprende ? `<h4>O que você vai aprender</h4><ul>${c.aprende.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
        </div>
        ${c.onde ? `<div class="onde"><h4>Onde você estuda</h4><p>${esc(c.onde)}</p>
          ${c.sala ? `<button type="button" class="link-forte" data-curso-sala="${k}">Ver ${esc(c.sala)} no 3D</button>` : ''}</div>` : ''}
      </div>
    </details>`).join('')
    : '<p class="vazio">Nenhum curso nesta categoria no momento.</p>';
  $('listaCursos').querySelectorAll('[data-curso-sala]').forEach(b => b.addEventListener('click', () => {
    const c = lista[+b.dataset.cursoSala];
    abrirTour(c.andar, c.sala);
  }));
}

document.querySelectorAll('[data-filtro]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-filtro]').forEach(o => o.setAttribute('aria-pressed', o === b));
  desenharCursos(b.dataset.filtro);
}));

function preencherSelect() {
  $('cursoSelect').innerHTML = '<option value="">Escolha um curso</option>' + cursos.map(c => `<option>${esc(c.nome)}</option>`).join('');
}

desenharCursos(); preencherSelect();
// se a API do sistema acadêmico responder, a lista oficial manda (com os detalhes do site quando o nome bate)
api('/api/cursos').then(lista => {
  if (!Array.isArray(lista) || !lista.length) return;
  cursos = lista.map(c => ({ ...(CURSOS.find(x => normal(x.nome) === normal(c.nome)) || {}), ...c }));
  desenharCursos(); preencherSelect();
}).catch(() => { /* sem API: fica a lista do site */ });

// ------------------------------------------------------------ maquete 3D
const palco = $('inicio'), tour = $('tour'), cartao = $('salaCartao');
let maquete = null, salaAtual = null, reserva = null;

function fmtHora(h) { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); }

function atualizarPainel(e) {
  document.querySelectorAll('#segAndar button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.andar === (e.andar === null ? '' : String(e.andar)))));
  $('raioX').setAttribute('aria-pressed', e.raioX);
  $('rede').setAttribute('aria-pressed', e.rede);
  $('redeLegenda').hidden = !e.rede || e.caminhando;
  $('horaTexto').textContent = fmtHora(e.hora);
  $('tourTitulo').textContent = e.andar === null ? 'Prédio inteiro' : NOMES_ANDAR[e.andar] + (e.andar === 0 ? '' : '');
  $('hud').hidden = !e.caminhando;
  $('doca').hidden = e.caminhando;
  document.querySelector('.tour-topo').hidden = e.caminhando;
  if (e.caminhando) { cartao.hidden = true; $('hudAndar').textContent = NOMES_ANDAR[maquete.andarAtual]; }
}

function mostrarSala(s) {
  salaAtual = s;
  if (!s) { cartao.hidden = true; return; }
  $('salaAndar').textContent = NOMES_ANDAR[s.andar];
  $('salaNome').textContent = s.nome;
  $('salaDescricao').textContent = s.descricao;
  const dados = [];
  if (s.dimensoes && /\d\s*x\s*\d/.test(s.dimensoes)) dados.push(['Medidas', s.dimensoes]);
  if (s.area > 4 && s.area < 300) dados.push(['Área', Math.round(s.area).toLocaleString('pt-BR') + ' m²']);
  if (s.computadores) dados.push(['Computadores', s.computadores]);
  if (s.wifi) dados.push(['Wi-Fi', s.wifi + (s.wifi > 1 ? ' pontos' : ' ponto')]);
  if (s.projetores) dados.push(['Projetor', 'sim']);
  if (/Auditório/.test(s.nome)) dados.push(['Lugares', '294']);
  $('salaDados').innerHTML = dados.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('');
  cartao.hidden = false;
}

try {
  maquete = new Maquete($('maquete'), { aoSelecionarSala: mostrarSala, aoMudarEstado: e => maquete && atualizarPainel(e) });
  requestAnimationFrame(() => requestAnimationFrame(() => $('maquete').classList.add('pronta')));
  const n = maquete.contagens();
  const fmt = { computadores: n.computadores, wifi: n.wifi, cameras: n.cameras, area: Math.round(n.area).toLocaleString('pt-BR') };
  document.querySelectorAll('[data-conta]').forEach(d => { d.textContent = fmt[d.dataset.conta]; });
  $('nWifi').textContent = n.wifi; $('nCam').textContent = n.cameras; $('nPc').textContent = n.computadores;
} catch (erro) {
  console.warn('Maquete 3D indisponível:', erro);
  $('carregando').innerHTML = '<span>Seu navegador não abriu o 3D. Veja as plantas abaixo.</span>';
  $('explorar').textContent = 'Ver as plantas';
  $('explorar').addEventListener('click', () => $('predio').scrollIntoView());
  document.querySelector('.palco .dica').hidden = true;
}

function abrirTour(andar = null, nomeSala = null) {
  if (!maquete) { $('predio').scrollIntoView(); return; }
  if (!palco.classList.contains('explorando')) {
    reserva = document.createElement('div');
    reserva.style.height = palco.offsetHeight + 'px';
    palco.before(reserva);
    palco.classList.add('explorando');
    document.body.classList.add('travado');
    tour.hidden = false;
    maquete.setModo('explorar');
  }
  if (andar === null || andar === '') { maquete.focarAndar(null); maquete.vista('fachada'); }
  else maquete.focarAndar(Number(andar));
  if (nomeSala) {
    const s = maquete.salas.find(x => x.andar === Number(andar) && normal(x.nome).startsWith(normal(nomeSala)));
    if (s) setTimeout(() => maquete.selecionarSala(s), 300);
  }
  $('sairTour').focus({ preventScroll: true, focusVisible: false });
}

function fecharTour() {
  if (!maquete || !palco.classList.contains('explorando')) return;
  maquete.pararCaminhada();
  palco.classList.remove('explorando');
  document.body.classList.remove('travado');
  tour.hidden = true; cartao.hidden = true;
  if (reserva) { reserva.remove(); reserva = null; }
  maquete.setModo('vitrine');
}

$('explorar').addEventListener('click', () => maquete && abrirTour());
$('sairTour').addEventListener('click', fecharTour);
document.querySelectorAll('[data-ver-andar]').forEach(b => b.addEventListener('click', () => abrirTour(b.dataset.verAndar)));
addEventListener('keydown', e => {
  if (e.key === 'Escape' && maquete && !maquete.andando && palco.classList.contains('explorando') && !document.querySelector('dialog[open]')) fecharTour();
});

document.querySelectorAll('#segAndar button').forEach(b => b.addEventListener('click', () => {
  const a = b.dataset.andar;
  maquete.focarAndar(a === '' ? null : Number(a));
}));
document.querySelectorAll('#segVista button').forEach(b => b.addEventListener('click', () => maquete.vista(b.dataset.vista)));
$('hora').addEventListener('input', e => maquete.setHora(Number(e.target.value)));
$('explodir').addEventListener('input', e => maquete.setExplodir(Number(e.target.value)));
$('raioX').addEventListener('click', () => maquete.setRaioX(!maquete.raioX));
$('rede').addEventListener('click', () => maquete.setRede(!maquete.rede.visible));
$('caminhar').addEventListener('click', () => maquete.caminhar({ toque }));
$('andarAqui').addEventListener('click', () => salaAtual && maquete.caminhar({ sala: salaAtual, toque }));
$('fecharSala').addEventListener('click', () => { maquete.salas.forEach(s => s.pino.classList.remove('ativo')); mostrarSala(null); });
$('subir').addEventListener('click', () => maquete.trocarAndarCaminhando(1));
$('descer').addEventListener('click', () => maquete.trocarAndarCaminhando(-1));
$('pararCaminhada').addEventListener('click', () => maquete.pararCaminhada());

// ------------------------------------------------------------ plantas baixas
const NOMES_PLANTA = { terreo: 'Térreo', andar1: '1º andar', andar2: '2º andar', andar3: '3º andar' };
document.querySelectorAll('[data-planta]').forEach(b => b.addEventListener('click', () => {
  const k = b.dataset.planta;
  $('plantaImg').src = `img/planta-${k}.png`;
  $('plantaImg').alt = `Planta baixa do ${NOMES_PLANTA[k]} da UNES`;
  $('plantaLegenda').textContent = `Planta baixa, ${NOMES_PLANTA[k]}`;
  $('plantaDialogo').showModal();
}));
$('plantaDialogo').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });

// ------------------------------------------------------------ inscrição (abre o e-mail pronto para a secretaria)
$('inscricao').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, aviso = $('inscricaoAviso');
  const campos = ['nome', 'email', 'curso'];
  let primeiro = null;
  for (const n of campos) {
    const el = f.elements[n];
    const ruim = !el.value.trim() || (n === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value));
    el.setAttribute('aria-invalid', ruim);
    if (ruim && !primeiro) primeiro = el;
  }
  if (primeiro) {
    aviso.className = 'aviso aviso-erro';
    aviso.textContent = primeiro.name === 'email' ? 'Confira o e-mail: ele precisa ter @ e domínio, como nome@email.com.' : 'Preencha nome, e-mail e curso para continuar.';
    aviso.hidden = false; primeiro.focus();
    return;
  }
  const d = Object.fromEntries(new FormData(f));
  const corpo = `Olá, secretaria da UNES!\n\nQuero me inscrever.\n\nNome: ${d.nome}\nE-mail: ${d.email}\nWhatsApp: ${d.telefone || '-'}\nCurso: ${d.curso}\nForma de ingresso: ${d.forma}\n`;
  location.href = `mailto:secretaria@unes.edu.br?subject=${encodeURIComponent('Inscrição: ' + d.curso)}&body=${encodeURIComponent(corpo)}`;
  aviso.className = 'aviso aviso-ok';
  aviso.textContent = 'Inscrição pronta no seu e-mail: confira os dados e envie. Se o e-mail não abrir, mande os mesmos dados para secretaria@unes.edu.br.';
  aviso.hidden = false;
});
