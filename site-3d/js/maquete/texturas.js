// =================================================================
// UNES — texturas procedurais da maquete (desenhadas em <canvas>)
// Nenhuma imagem externa: tudo é gerado na hora, então não existe
// risco de 404 e o site funciona offline na apresentação.
// Cada textura representa um tamanho real em metros (TAMANHO),
// e as caixas recebem UV em metros (ver uvEmMetros no maquete.js).
// =================================================================
import * as THREE from 'three';

// gerador pseudoaleatório com semente: a maquete sai igual sempre
function semente(s) {
  return () => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function criar(tam, desenhar, { metros = 1, srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = tam;
  const g = c.getContext('2d');
  desenhar(g, tam);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / metros, 1 / metros);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}

function granulado(g, s, rnd, qtd, cores, alfa = 0.25, maxTam = 2) {
  for (let i = 0; i < qtd; i++) {
    g.globalAlpha = alfa * (0.4 + rnd() * 0.6);
    g.fillStyle = cores[(rnd() * cores.length) | 0];
    const t = 1 + rnd() * maxTam;
    g.fillRect(rnd() * s, rnd() * s, t, t);
  }
  g.globalAlpha = 1;
}

function manchas(g, s, rnd, qtd, cor, alfa = 0.08, raio = 0.25) {
  for (let i = 0; i < qtd; i++) {
    const x = rnd() * s, y = rnd() * s, r = s * raio * (0.4 + rnd());
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, cor); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = alfa * rnd();
    g.fillStyle = gr;
    // desenha repetido nas bordas para a textura emendar sem costura
    for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
      g.save(); g.translate(ox, oy); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
    }
  }
  g.globalAlpha = 1;
}

export function criarTexturas(baixa = false) {
  const T = baixa ? 256 : 512;
  const rnd = semente(2026);

  return {
    // placas de concreto aparente 2,4 x 1,2 m (a textura cobre 2,4 m)
    concreto: criar(T, (g, s) => {
      g.fillStyle = '#bfc2c6'; g.fillRect(0, 0, s, s);
      manchas(g, s, rnd, 26, '#8d9197', 0.16);
      manchas(g, s, rnd, 14, '#e1e3e6', 0.14);
      granulado(g, s, rnd, s * 22, ['#9a9ea4', '#d6d8db', '#878b91'], 0.35, 1.5);
      // juntas das placas e furos de tirante
      g.strokeStyle = 'rgba(70,74,80,.55)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, 1); g.lineTo(s, 1); g.moveTo(0, s / 2); g.lineTo(s, s / 2); g.moveTo(1, 0); g.lineTo(1, s); g.stroke();
      g.fillStyle = 'rgba(80,84,90,.45)';
      for (const [x, y] of [[.12, .12], [.88, .12], [.12, .38], [.88, .38], [.12, .62], [.88, .62], [.12, .88], [.88, .88]]) {
        g.beginPath(); g.arc(x * s, y * s, s * 0.008, 0, 7); g.fill();
      }
    }, { metros: 2.4 }),

    // ACM azul da fachada (mesmo azul da foto), módulos 1,2 x 1,2 m
    painelAzul: criar(T, (g, s) => {
      const gr = g.createLinearGradient(0, 0, s, s);
      gr.addColorStop(0, '#2253c9'); gr.addColorStop(0.5, '#1d49b5'); gr.addColorStop(1, '#2150c4');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
      granulado(g, s, rnd, s * 6, ['#2b5bd0', '#1a429f'], 0.25, 1);
      g.strokeStyle = 'rgba(8,22,64,.75)'; g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, 1.5); g.lineTo(s, 1.5); g.moveTo(0, s / 2); g.lineTo(s, s / 2);
      g.moveTo(1.5, 0); g.lineTo(1.5, s); g.moveTo(s / 2, 0); g.lineTo(s / 2, s);
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(0, 4); g.lineTo(s, 4); g.moveTo(0, s / 2 + 3); g.lineTo(s, s / 2 + 3); g.stroke();
    }, { metros: 2.4 }),

    // reboco pintado das paredes internas
    reboco: criar(T / 2, (g, s) => {
      g.fillStyle = '#f1efea'; g.fillRect(0, 0, s, s);
      granulado(g, s, rnd, s * 10, ['#e4e1da', '#fbfaf7'], 0.35, 1);
      manchas(g, s, rnd, 6, '#d9d5cc', 0.08);
    }, { metros: 2 }),

    // porcelanato 60 x 60 cm
    porcelanato: criar(T, (g, s) => {
      const n = 4, p = s / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const v = 212 + (rnd() * 14 | 0);
        g.fillStyle = `rgb(${v},${v - 3},${v - 8})`;
        g.fillRect(i * p, j * p, p, p);
      }
      granulado(g, s, rnd, s * 8, ['#c9c5bc', '#ebe8e2', '#b8b3a9'], 0.3, 1.2);
      g.strokeStyle = '#a9a49a'; g.lineWidth = 2;
      for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * p, 0); g.lineTo(i * p, s); g.moveTo(0, i * p); g.lineTo(s, i * p); g.stroke(); }
    }, { metros: 2.4 }),

    // piso elevado da sala do servidor (placas 60 cm com pinos)
    pisoElevado: criar(T / 2, (g, s) => {
      g.fillStyle = '#9ea4ad'; g.fillRect(0, 0, s, s);
      granulado(g, s, rnd, s * 6, ['#8b919a', '#b3b8bf'], 0.4, 1);
      const p = s / 2;
      g.strokeStyle = '#5e646d'; g.lineWidth = 3;
      for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * p, 0); g.lineTo(i * p, s); g.moveTo(0, i * p); g.lineTo(s, i * p); g.stroke(); }
      g.fillStyle = '#3f444b';
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++)
        for (const [a, b] of [[.12, .12], [.88, .12], [.12, .88], [.88, .88]]) { g.beginPath(); g.arc((i + a) * p, (j + b) * p, 2.5, 0, 7); g.fill(); }
    }, { metros: 1.2 }),

    // carpete do auditório
    carpete: criar(T / 2, (g, s) => {
      g.fillStyle = '#323b5c'; g.fillRect(0, 0, s, s);
      granulado(g, s, rnd, s * 40, ['#283050', '#3d4870', '#454f78'], 0.5, 1);
    }, { metros: 1.5 }),

    // deck de madeira do pátio (réguas de 14 cm)
    deck: criar(T, (g, s) => {
      const n = 14, h = s / n;
      for (let i = 0; i < n; i++) {
        const v = rnd();
        g.fillStyle = `hsl(${24 + v * 8},${38 + v * 10}%,${36 + v * 10}%)`;
        g.fillRect(0, i * h, s, h);
        g.strokeStyle = 'rgba(40,22,10,.25)'; g.lineWidth = 1;
        for (let k = 0; k < 5; k++) { g.beginPath(); const y = i * h + rnd() * h; g.moveTo(0, y); g.bezierCurveTo(s * .3, y + 2, s * .6, y - 2, s, y + 1); g.stroke(); }
        g.fillStyle = 'rgba(20,10,4,.65)'; g.fillRect(0, i * h, s, 2);
        const corte = rnd() * s; g.fillRect(corte, i * h, 2, h);
      }
    }, { metros: 2 }),

    // madeira dos móveis e das portas
    madeira: criar(T / 2, (g, s) => {
      g.fillStyle = '#b5885a'; g.fillRect(0, 0, s, s);
      g.strokeStyle = 'rgba(92,56,28,.28)';
      for (let i = 0; i < 70; i++) {
        g.lineWidth = 0.5 + rnd() * 1.5;
        const x = rnd() * s; g.beginPath(); g.moveTo(x, 0);
        g.bezierCurveTo(x + 6 * (rnd() - .5), s * .3, x + 6 * (rnd() - .5), s * .7, x + 4 * (rnd() - .5), s); g.stroke();
      }
    }, { metros: 1 }),

    grama: criar(T, (g, s) => {
      g.fillStyle = '#5f8b3b'; g.fillRect(0, 0, s, s);
      manchas(g, s, rnd, 30, '#46702a', 0.35, 0.2);
      manchas(g, s, rnd, 20, '#7fa64d', 0.3, 0.15);
      granulado(g, s, rnd, s * 50, ['#4d7a2e', '#6f9c44', '#86b055', '#3f6626'], 0.55, 1.5);
    }, { metros: 5 }),

    asfalto: criar(T, (g, s) => {
      g.fillStyle = '#3d3f43'; g.fillRect(0, 0, s, s);
      manchas(g, s, rnd, 16, '#2c2e31', 0.3);
      granulado(g, s, rnd, s * 50, ['#55585d', '#2b2d30', '#6a6d72'], 0.5, 1.2);
    }, { metros: 6 }),

    // calçada de bloco intertravado (20 x 10 cm, espinha de peixe simplificada)
    intertravado: criar(T, (g, s) => {
      g.fillStyle = '#7d7468'; g.fillRect(0, 0, s, s);
      const w = s / 10, h = w / 2;
      for (let y = 0, l = 0; y < s; y += h, l++) {
        for (let x = (l % 2) * -w / 2; x < s; x += w) {
          const v = rnd();
          g.fillStyle = `hsl(${30 + v * 6},${10 + v * 8}%,${62 + v * 10}%)`;
          g.fillRect(x + 1, y + 1, w - 2, h - 2);
        }
      }
      granulado(g, s, rnd, s * 10, ['#8f877b', '#c7bfb1'], 0.3, 1);
    }, { metros: 2 }),

    // brita da cobertura (laje impermeabilizada)
    brita: criar(T / 2, (g, s) => {
      g.fillStyle = '#9b9a93'; g.fillRect(0, 0, s, s);
      granulado(g, s, rnd, s * 40, ['#7d7c76', '#b9b8b1', '#6b6a64', '#c9c8c0'], 0.7, 2.5);
    }, { metros: 2 }),

    // prédios vizinhos: pavimentos de 3 m com janelas
    vizinho: criar(128, (g, s) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += s / 2) for (let x = 0; x < s; x += s / 4) {
        g.fillStyle = rnd() > 0.3 ? '#5d6b7c' : '#8796a8';
        g.fillRect(x + s * 0.04, y + s * 0.14, s / 4 - s * 0.08, s / 2 - s * 0.24);
      }
    }, { metros: 6 }),

    // quadro branco / tela de projeção
    quadro: criar(128, (g, s) => {
      g.fillStyle = '#f7f8f9'; g.fillRect(0, 0, s, s);
      g.strokeStyle = 'rgba(40,70,160,.35)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(s * .1, s * .3); g.lineTo(s * .6, s * .3); g.moveTo(s * .1, s * .45); g.lineTo(s * .45, s * .45); g.stroke();
    }),

    // frente do rack: luzes de rede
    rack: criar(128, (g, s) => {
      g.fillStyle = '#1a1d22'; g.fillRect(0, 0, s, s);
      for (let y = 6; y < s; y += 10) {
        g.fillStyle = '#2a2e35'; g.fillRect(8, y, s - 16, 7);
        for (let x = 14; x < s - 14; x += 9) { g.fillStyle = rnd() > .55 ? '#3dfc8a' : (rnd() > .7 ? '#f2c230' : '#1d2026'); g.fillRect(x, y + 2, 3, 3); }
      }
    })
  };
}
