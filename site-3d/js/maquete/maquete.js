// =================================================================
// UNES — maquete 3D do prédio
// Paredes, portas e equipamentos vêm de dados/predio.js, que foi
// extraído das plantas baixas (133 trechos de parede, eixo a eixo).
// Coordenadas da planta: x para leste, z para sul, em metros.
// =================================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ANDARES } from '../dados/predio.js';
import { criarTexturas } from './texturas.js';

const CX = 11.37, CZ = 11.79;           // centro do prédio na planta
const PE = 3.2, LAJE = 0.2, PD = PE - LAJE;
const NOMES_ANDAR = ['Térreo', '1º andar', '2º andar', '3º andar'];

// contornos (x, z) de cada pavimento — tirados das paredes de fachada
const F0 = [[0, 0], [22.734, 0], [22.734, 2.577], [22.301, 2.577], [22.301, 23.578], [1.3, 23.578], [1.3, 10.74], [0, 10.74]];
const F1 = [[0, 0], [22.734, 0], [22.734, 2.577], [22.301, 2.577], [22.301, 9.463], [19.451, 9.463], [19.451, 23.487], [10.056, 23.487], [10.056, 19.405], [1.3, 19.405], [1.3, 10.649], [0, 10.649]];
const F3 = [[0, 0], [22.734, 0], [22.734, 2.577], [22.301, 2.577], [22.301, 9.463], [19.451, 9.463], [19.451, 10.603], [0, 10.603]];
const CONTORNO = [F0, F1, F1, F3];

// paredes que não estão no memorial (caixa de escada envidraçada)
const EXTRAS = [
  { andares: [0, 1, 2, 3], orient: 'V', x1: 22.301, z1: 2.577, x2: 22.301, z2: 9.463 },
  { andares: [1, 2, 3], orient: 'H', x1: 19.451, z1: 9.463, x2: 22.301, z2: 9.463 }
];

// salas de aula sem mobília na planta: geramos carteiras (x0, x1, z0, z1, lado do quadro)
const SALAS_GERADAS = {
  1: [[11.8, 19.4, 15.42, 19.83, 'L'], [11.8, 19.4, 19.93, 23.43, 'L']],
  2: [[11.8, 19.4, 3.63, 10.55, 'L'], [11.8, 19.4, 10.65, 15.27, 'L'], [11.8, 19.4, 15.37, 19.81, 'L'],
      [11.8, 19.4, 19.91, 23.39, 'L'], [1.35, 10.48, 10.7, 15.2, 'O'], [1.35, 10.0, 15.3, 19.28, 'O']]
};

const suave = t => t * t * (3 - 2 * t);
const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
const passo = (a, b, v) => suave(limitar((v - a) / (b - a), 0, 1));

function dentro(p, x, z) {
  let d = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i], [xj, zj] = p[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) d = !d;
  }
  return d;
}

function deslocar(p, d) {
  let area = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const s = area > 0 ? 1 : -1;
  return p.map((v, i) => {
    const a = p[(i - 1 + p.length) % p.length], b = p[(i + 1) % p.length];
    const n = (u, w) => { const dx = w[0] - u[0], dz = w[1] - u[1], l = Math.hypot(dx, dz); return [s * dz / l, -s * dx / l]; };
    const n1 = n(a, v), n2 = n(v, b);
    return [v[0] + d * (n1[0] + n2[0]), v[1] + d * (n1[1] + n2[1])];
  });
}

// plano horizontal com UV em metros
function planoXZ(x0, x1, z0, z1, y) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) + x0, uv.getY(i) * (z1 - z0) + z0);
  return g.rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
}

const forma = p => new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z)));

// UV em metros: a textura não estica conforme o tamanho da caixa
function uvEmMetros(g, w, h, d, x0, y0, z0) {
  const uv = g.attributes.uv;
  const dim = [[d, h, z0, y0], [d, h, z0, y0], [w, d, x0, z0], [w, d, x0, z0], [w, h, x0, y0], [w, h, x0, y0]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k, [a, b, oa, ob] = dim[f];
    uv.setXY(i, uv.getX(i) * a + oa, uv.getY(i) * b + ob);
  }
}

// junta várias geometrias com o mesmo material numa malha só (bem mais leve)
class Lote {
  constructor() { this.m = new Map(); }
  add(mat, g) { if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(g); }
  caixa(mat, x0, x1, y0, y1, z0, z1) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    if (w <= 0.001 || h <= 0.001 || d <= 0.001) return;
    const g = new THREE.BoxGeometry(w, h, d);
    uvEmMetros(g, w, h, d, x0, y0, z0);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.add(mat, g);
  }
  montar(grupo, sombra = true) {
    for (const [mat, gs] of this.m) {
      const g = mergeGeometries(gs, false);
      gs.forEach(x => x.dispose());
      const malha = new THREE.Mesh(g, mat);
      malha.castShadow = sombra && !mat.transparent;
      malha.receiveShadow = !mat.transparent;
      grupo.add(malha);
    }
    this.m.clear();
  }
}

// trecho de parede: eixo "a" ao longo da parede, "c" fixo
function trecho(w) {
  return w.orient === 'H'
    ? { h: true, a0: Math.min(w.x1, w.x2), a1: Math.max(w.x1, w.x2), c: w.z1 }
    : { h: false, a0: Math.min(w.z1, w.z2), a1: Math.max(w.z1, w.z2), c: w.x1 };
}
function caixaAo(lote, mat, s, a0, a1, esp, y0, y1) {
  if (s.h) lote.caixa(mat, a0, a1, y0, y1, s.c - esp / 2, s.c + esp / 2);
  else lote.caixa(mat, s.c - esp / 2, s.c + esp / 2, y0, y1, a0, a1);
}
const caixa2D = (s, a0, a1, esp) => s.h
  ? [a0, a1, s.c - esp / 2, s.c + esp / 2]
  : [s.c - esp / 2, s.c + esp / 2, a0, a1];

// =================================================================
export class Maquete {
  constructor(container, { aoSelecionarSala, aoMudarEstado } = {}) {
    this.el = container;
    this.aoSelecionarSala = aoSelecionarSala || (() => {});
    this.aoMudarEstado = aoMudarEstado || (() => {});
    this.leve = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
    this.modo = 'vitrine';
    this.andarFoco = null;
    this.explodir = 0; this.explodirAtual = 0;
    this.hora = 9.5;
    this.colisores = [[], [], [], []];
    this.salas = [];
    this.anim = null;
    this.desloc = { x: 0, y: 0, xa: 0, ya: 0 };
    this.giro = 0.6;
    this.reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.renderer = new THREE.WebGLRenderer({ antialias: !this.leve, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.leve ? 1.25 : 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = 'maquete-canvas';
    container.prepend(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 2000);
    this.camera.position.set(38, 20, 44);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 5, 0);
    this.controls.minDistance = 6;
    this.controls.maxDistance = 140;
    this.controls.maxPolarAngle = 1.5;
    this.controls.enabled = false;

    this.tex = criarTexturas(this.leve);
    this.criarMateriais();
    this.criarCeuELuz();

    this.raiz = new THREE.Group();
    this.raiz.position.set(-CX, 0, -CZ);
    this.scene.add(this.raiz);
    this.andares = [];
    for (let i = 0; i < 4; i++) this.construirAndar(i);
    this.construirCobertura();
    this.construirEntorno();
    this.construirRede();
    this.calcularSalas();

    this.pinos = document.createElement('div');
    this.pinos.className = 'maquete-pinos';
    container.append(this.pinos);
    this.criarPinos();

    this.relogio = new THREE.Clock();
    this.visivel = true;
    new ResizeObserver(() => this.redimensionar()).observe(container);
    new IntersectionObserver(([e]) => { this.visivel = e.isIntersecting; }, { threshold: 0 }).observe(container);
    this.redimensionar();
    this.setHora(this.hora);
    this.prepararCaminhada();
    this.renderer.setAnimationLoop(() => this.quadro());
  }

  // ---------------------------------------------------------------- materiais
  criarMateriais() {
    const t = this.tex, S = THREE.MeshStandardMaterial;
    this.mat = {
      concreto: new S({ map: t.concreto, roughness: 0.92 }),
      concretoEsc: new S({ map: t.concreto, color: 0x7c8088, roughness: 0.9 }),
      laje: new S({ map: t.concreto, color: 0xe6e6e3, roughness: 0.95 }),
      azul: new S({ map: t.painelAzul, roughness: 0.38, metalness: 0.35 }),
      reboco: new S({ map: t.reboco, roughness: 0.95 }),
      porcelanato: new S({ map: t.porcelanato, roughness: 0.32 }),
      pisoElevado: new S({ map: t.pisoElevado, roughness: 0.6 }),
      carpete: new S({ map: t.carpete, roughness: 1 }),
      deck: new S({ map: t.deck, roughness: 0.8 }),
      madeira: new S({ map: t.madeira, roughness: 0.6 }),
      grama: new S({ map: t.grama, roughness: 1 }),
      asfalto: new S({ map: t.asfalto, roughness: 0.95 }),
      calcada: new S({ map: t.intertravado, roughness: 0.9 }),
      brita: new S({ map: t.brita, roughness: 1 }),
      alu: new S({ color: 0x9aa3ad, metalness: 0.85, roughness: 0.32 }),
      aluEsc: new S({ color: 0x30353d, metalness: 0.6, roughness: 0.45 }),
      vidro: new S({ color: 0x6f8aa3, metalness: 0.65, roughness: 0.06, transparent: true, opacity: 0.5, envMapIntensity: 1.6, depthWrite: false, emissive: 0xffcf8a, emissiveIntensity: 0 }),
      vidroClaro: new S({ color: 0xb8d0dc, metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false }),
      branco: new S({ color: 0xf2f3f5, roughness: 0.5 }),
      preto: new S({ color: 0x1b1e24, roughness: 0.5 }),
      cinza: new S({ color: 0x6b717b, roughness: 0.6 }),
      estofado: new S({ color: 0x2847a8, roughness: 0.85 }),
      cadeira: new S({ color: 0x3d4b70, roughness: 0.75 }),
      quadro: new S({ map: t.quadro, roughness: 0.3 }),
      tela: new S({ color: 0x0f1726, emissive: 0x4a78d8, emissiveIntensity: 0.35, roughness: 0.25 }),
      rack: new S({ map: t.rack, emissiveMap: t.rack, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.4 }),
      luminaria: new S({ color: 0xffffff, emissive: 0xfff3dc, emissiveIntensity: 0.5 }),
      lampada: new S({ color: 0xfff6e0, emissive: 0xffd9a0, emissiveIntensity: 0 }),
      planta: new S({ color: 0x4f8a35, roughness: 0.9, flatShading: true }),
      terra: new S({ color: 0x5a4232, roughness: 1 }),
      sinal: new S({ color: 0xf2c230, roughness: 0.6 }),
      faixa: new S({ color: 0xf4f4f0, roughness: 0.7 }),
      guardaSol: new S({ color: 0xf2f2ee, roughness: 0.8, side: THREE.DoubleSide })
    };
  }

  // ---------------------------------------------------------------- céu, sol e névoa
  criarCeuELuz() {
    this.sky = new Sky();
    this.sky.scale.setScalar(1800);
    const u = this.sky.material.uniforms;
    u.turbidity.value = 2.2; u.rayleigh.value = 2.2; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.82;
    this.scene.add(this.sky);

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.ceuCena = new THREE.Scene();
    this.ceuEnv = new Sky(); this.ceuEnv.scale.setScalar(100);
    this.ceuEnv.material.uniforms.turbidity.value = 2.2; this.ceuEnv.material.uniforms.rayleigh.value = 2.2;
    this.ceuCena.add(this.ceuEnv);

    this.hemi = new THREE.HemisphereLight(0xcfe3ff, 0x6b6250, 1);
    this.scene.add(this.hemi);
    this.sol = new THREE.DirectionalLight(0xffffff, 3);
    this.sol.castShadow = true;
    const sm = this.leve ? 1024 : 2048;
    this.sol.shadow.mapSize.set(sm, sm);
    Object.assign(this.sol.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 220 });
    this.sol.shadow.bias = -0.0004;
    this.sol.shadow.normalBias = 0.03;
    this.scene.add(this.sol, this.sol.target);
    this.scene.fog = new THREE.Fog(0xd6e4ee, 90, 420);

    // estrelas (aparecem à noite)
    const n = 1400, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 0.92);
      pos.set([Math.sin(ph) * Math.cos(th) * 900, Math.cos(ph) * 900, Math.sin(ph) * Math.sin(th) * 900], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.estrelas = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.scene.add(this.estrelas);
  }

  // ---------------------------------------------------------------- pavimentos
  construirAndar(i) {
    const dados = ANDARES[i], e = dados.elevation, M = this.mat;
    const grupo = new THREE.Group(); grupo.name = 'andar-' + i;
    const fachada = new THREE.Group(), interior = new THREE.Group();
    grupo.add(fachada, interior);
    this.raiz.add(grupo);
    this.andares.push({ grupo, fachada, interior, e, dados });

    const lf = new Lote(), lv = new Lote(), li = new Lote();
    const col = this.colisores[i];
    const estilo = [
      { peit: 0.45, verga: 2.75, mat: M.concretoEsc },
      { peit: 0.95, verga: 2.6, mat: M.azul },
      { peit: 0.95, verga: 2.6, mat: M.azul },
      { peit: 0.9, verga: 2.6, mat: M.concreto }
    ][i];
    const ESP = 0.22;

    const fita = (s, a0, a1, peit, verga, mat, ext = ESP / 2) => {
      caixaAo(lf, mat, s, a0 - ext, a1 + ext, ESP, e, e + peit);
      caixaAo(lf, mat, s, a0 - ext, a1 + ext, ESP, e + verga, e + PD);
      caixaAo(lv, M.vidro, s, a0, a1, 0.03, e + peit, e + verga);
      const n = Math.max(1, Math.round((a1 - a0) / 1.3));
      for (let k = 0; k <= n; k++) {
        const p = a0 + (a1 - a0) * k / n;
        caixaAo(lf, M.aluEsc, s, p - 0.035, p + 0.035, ESP + 0.05, e + peit, e + verga);
      }
      caixaAo(lf, M.alu, s, a0, a1, ESP + 0.08, e + peit - 0.04, e + peit + 0.02);
      caixaAo(lf, M.aluEsc, s, a0, a1, ESP + 0.05, e + verga - 0.03, e + verga);
    };
    const solido = (s, a0, a1, mat, ext = ESP / 2) => caixaAo(lf, mat, s, a0 - ext, a1 + ext, ESP, e, e + PD);

    for (const w of dados.walls) {
      const s = trecho(w), L = s.a1 - s.a0;
      if (w.category === 'exterior') {
        col.push(caixa2D(s, s.a0, s.a1, ESP));
        if (w.id === 'A0-P27') {                       // fachada sul do térreo: vitrine + entrada + auditório
          fita(s, s.a0, 9.45, estilo.peit, estilo.verga, estilo.mat);
          solido(s, 11.75, s.a1, M.concreto);
          caixaAo(lf, M.concretoEsc, s, 9.45, 11.75, ESP, e + 2.45, e + PD);
          caixaAo(lv, M.vidroClaro, s, 9.5, 11.7, 0.03, e, e + 2.45);
          for (const p of [9.48, 10.6, 11.72]) caixaAo(lf, M.aluEsc, s, p - 0.04, p + 0.04, ESP + 0.04, e, e + 2.45);
          col.pop();
          col.push(caixa2D(s, s.a0, 9.45, ESP), caixa2D(s, 11.75, s.a1, ESP));
          continue;
        }
        if (i === 0 && /Auditório/.test(w.label)) { solido(s, s.a0, s.a1, M.concreto); continue; }
        if ((i === 1 || i === 2) && /Fachada Sul — Corredor/.test(w.label)) { solido(s, s.a0, s.a1, M.azul); continue; }
        if (L < 0.9) { solido(s, s.a0, s.a1, estilo.mat); continue; }
        if (i === 3 && /Pátio/.test(w.label)) { fita(s, s.a0, s.a1, 0.12, 2.75, M.concreto); continue; }
        fita(s, s.a0, s.a1, estilo.peit, estilo.verga, estilo.mat);
      } else if (w.category === 'interior') {
        caixaAo(li, M.reboco, s, s.a0, s.a1, 0.12, e, e + PD);
        col.push(caixa2D(s, s.a0, s.a1, 0.12));
      } else if (w.category === 'elevator') {
        caixaAo(li, M.concretoEsc, s, s.a0, s.a1, w.thickness, e, e + PD);
        col.push(caixa2D(s, s.a0, s.a1, w.thickness));
      } else if (w.category === 'parapet') {
        caixaAo(lf, M.concreto, s, s.a0 - 0.1, s.a1 + 0.1, 0.2, e, e + 1.05);
        caixaAo(lf, M.alu, s, s.a0 - 0.1, s.a1 + 0.1, 0.06, e + 1.05, e + 1.12);
        col.push(caixa2D(s, s.a0, s.a1, 0.2));
      }
    }

    // caixa de escada envidraçada
    for (const x of EXTRAS) {
      if (!x.andares.includes(i)) continue;
      const s = trecho(x);
      fita(s, s.a0, s.a1, 0.05, PD - 0.05, M.concretoEsc, 0);
      col.push(caixa2D(s, s.a0, s.a1, ESP));
    }

    // logo na fachada sul (pega o 1º e o 2º andar)
    if (i === 1) {
      const tex = new THREE.TextureLoader().load('img/logo-unes-branca.png');
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      this.matLogo = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.4, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0, depthWrite: false });
      const logo = this.logo = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 3.55), this.matLogo);
      logo.position.set(14.75, 6.3, 23.487 + 0.125);
      fachada.add(logo);
    }

    // portas (folhas de madeira abertas como na planta)
    for (const d of dados.doors) {
      const dx = d.tipX - d.hingeX, dz = d.tipZ - d.hingeZ, l = Math.hypot(dx, dz);
      const g = new THREE.BoxGeometry(l, 2.1, 0.04);
      uvEmMetros(g, l, 2.1, 0.04, 0, 0, 0);
      g.rotateY(-Math.atan2(dz, dx));
      g.translate(d.hingeX + dx / 2, e + 1.05, d.hingeZ + dz / 2);
      li.add(M.madeira, g);
    }

    // equipamentos e mobília da planta
    for (const f of dados.furn) {
      li.caixa(M.madeira, f.x, f.x + f.w, e + 0.72, e + 0.76, f.z, f.z + f.d);
      li.caixa(M.cinza, f.x + 0.05, f.x + f.w - 0.05, e, e + 0.72, f.z + 0.05, f.z + f.d - 0.05);
      col.push([f.x, f.x + f.w, f.z, f.z + f.d]);
    }
    for (const p of dados.pcs) {
      li.caixa(M.preto, p.x - 0.03, p.x + 0.03, e + 0.76, e + 1.1, p.z - 0.23, p.z + 0.23);
      li.caixa(M.tela, p.x - 0.045, p.x - 0.03, e + 0.8, e + 1.08, p.z - 0.21, p.z + 0.21);
      li.caixa(M.cadeira, p.x - 0.75, p.x - 0.33, e + 0.42, e + 0.48, p.z - 0.21, p.z + 0.21);
      li.caixa(M.cadeira, p.x - 0.78, p.x - 0.72, e + 0.48, e + 0.95, p.z - 0.2, p.z + 0.2);
    }
    for (const p of dados.servers) li.caixa(M.rack, p.x - 0.12, p.x + 0.12, e + 0.76, e + 1.2, p.z - 0.22, p.z + 0.22);
    for (const p of dados.printers) li.caixa(M.branco, p.x - 0.25, p.x + 0.25, e + 0.76, e + 1.05, p.z - 0.2, p.z + 0.2);
    for (const p of dados.pjs) li.caixa(M.branco, p.x - 0.17, p.x + 0.17, e + PD - 0.35, e + PD - 0.22, p.z - 0.15, p.z + 0.15);
    for (const r of dados.racksAndAc) {
      if (r.label === 'RACK') { li.caixa(M.rack, r.x, r.x + r.w, e, e + 1.9, r.z, r.z + r.d); col.push([r.x, r.x + r.w, r.z, r.z + r.d]); }
      else li.caixa(M.branco, r.x, r.x + r.w, e + 2.35, e + 2.65, r.z, r.z + r.d);
    }

    this.mobiliaExtra(i, e, li, col);

    // piso, forro e luminárias
    const contorno = CONTORNO[i];
    const piso = new THREE.Mesh(new THREE.ShapeGeometry(forma(i === 3 ? F1 : contorno)).rotateX(-Math.PI / 2), i === 3 ? M.deck : M.porcelanato);
    piso.position.y = e + 0.012; piso.receiveShadow = true;
    interior.add(piso);
    if (i === 3) {
      const p3 = new THREE.Mesh(new THREE.ShapeGeometry(forma(F3)).rotateX(-Math.PI / 2), M.porcelanato);
      p3.position.y = e + 0.02; p3.receiveShadow = true; interior.add(p3);
    }
    const forroContorno = i === 3 ? F3 : contorno;
    const pts = [];
    for (let x = 1.2; x < 22.3; x += 2.4) for (let z = 1.3; z < 23.5; z += 2.4) {
      if (!dentro(forroContorno, x, z) || (x > 19.4 && z > 2.6 && z < 9.5)) continue;
      pts.push([x, z]);
    }
    const lum = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 0.03, 0.3), M.luminaria, pts.length);
    const m4 = new THREE.Matrix4();
    pts.forEach(([x, z], k) => lum.setMatrixAt(k, m4.makeTranslation(x, e + PD - 0.1, z)));
    interior.add(lum);
    this.andares[i].lum = lum;

    // escada (dois lances por andar)
    if (i < 3) {
      const degraus = 9, esp = 1.6 / degraus, piso2 = 0.28;
      for (let k = 0; k < degraus; k++) {
        const y = e + esp * (k + 1);
        li.caixa(M.concreto, 19.6, 20.8, e, y, 8.9 - piso2 * (k + 1), 8.9 - piso2 * k);
        li.caixa(M.concreto, 21.0, 22.2, e, y + 1.6, 3.9 + piso2 * k, 3.9 + piso2 * (k + 1));
      }
      li.caixa(M.concreto, 19.6, 22.2, e + 1.45, e + 1.6, 2.65, 3.9);
    }

    lf.montar(fachada); lv.montar(fachada, false); li.montar(interior);

    // laje do pavimento de cima (faixa de concreto aparente na fachada)
    const baixo = i === 0 ? F0 : CONTORNO[i];
    const cima = i === 0 ? F0 : (i === 3 ? F3 : CONTORNO[i]);
    const contLaje = i === 3 ? F3 : (i === 0 ? F0 : F1);
    const laje = new THREE.Mesh(
      new THREE.ExtrudeGeometry(forma(deslocar(contLaje, 0.18)), { depth: LAJE + 0.06, bevelEnabled: false }).rotateX(-Math.PI / 2),
      M.laje);
    laje.position.y = e + PE - LAJE - 0.06; laje.castShadow = laje.receiveShadow = true;
    if (i < 3) { grupo.add(laje); this.andares[i].laje = laje; } else this.lajeCobertura = laje;
    void baixo; void cima;

    if (i === 0) {
      const base = new THREE.Mesh(
        new THREE.ExtrudeGeometry(forma(deslocar(F0, 0.25)), { depth: 0.3, bevelEnabled: false }).rotateX(-Math.PI / 2),
        M.concretoEsc);
      base.position.y = -0.3; base.receiveShadow = true;
      grupo.add(base);
    }
  }

  // carteiras, auditório, refeitório e pátio
  mobiliaExtra(i, e, li, col) {
    const M = this.mat;
    const cadeira = (x, z, dir) => {                        // dir: +1 olha para +x, -1 para -x, 0 para -z
      li.caixa(M.cadeira, x - 0.21, x + 0.21, e + 0.42, e + 0.47, z - 0.21, z + 0.21);
      if (dir === 0) li.caixa(M.cadeira, x - 0.2, x + 0.2, e + 0.47, e + 0.92, z + 0.17, z + 0.22);
      else li.caixa(M.cadeira, x - dir * 0.22 - 0.025, x - dir * 0.22 + 0.025, e + 0.47, e + 0.92, z - 0.2, z + 0.2);
      li.caixa(M.cinza, x - 0.02, x + 0.02, e, e + 0.42, z - 0.02, z + 0.02);
    };

    for (const [x0, x1, z0, z1, lado] of SALAS_GERADAS[i] || []) {
      const dir = lado === 'L' ? 1 : -1;
      const xq = lado === 'L' ? x1 - 0.05 : x0 + 0.05;       // parede do quadro
      li.caixa(M.quadro, Math.min(xq, xq - dir * 0.04), Math.max(xq, xq - dir * 0.04), e + 0.95, e + 2.15, (z0 + z1) / 2 - 1.8, (z0 + z1) / 2 + 1.8);
      li.caixa(M.madeira, lado === 'L' ? x1 - 1.6 : x0 + 0.8, lado === 'L' ? x1 - 0.8 : x0 + 1.6, e + 0.72, e + 0.76, (z0 + z1) / 2 + 0.6, (z0 + z1) / 2 + 1.5);
      const xs = [], zs = [];
      for (let x = lado === 'L' ? x0 + 0.8 : x1 - 0.8; lado === 'L' ? x < x1 - 2.2 : x > x0 + 2.2; x += dir * 1.0) xs.push(x);
      for (let z = z0 + 0.7; z < z1 - 0.5; z += 0.85) zs.push(z);
      for (const x of xs) for (const z of zs) {
        li.caixa(M.madeira, x + dir * 0.18, x + dir * 0.18 + dir * 0.45, e + 0.7, e + 0.73, z - 0.28, z + 0.28);
        cadeira(x, z, dir);
      }
    }

    if (i === 0) {
      // auditório: palco, telão e 294 poltronas voltadas para o norte
      li.add(M.carpete, planoXZ(11.9, 22.2, 10.8, 23.5, e + 0.022));
      li.caixa(M.madeira, 11.9, 22.2, e, e + 0.3, 10.8, 13.0);
      li.caixa(M.madeira, 16.0, 16.6, e + 0.3, e + 1.35, 12.2, 12.7);
      li.caixa(M.quadro, 13.2, 20.9, e + 0.9, e + 2.85, 10.8, 10.84);
      const blocos = [[12.6, 15.25], [15.75, 18.3], [18.85, 21.45]];
      const filas = [[13.8, 17.4], [18.75, 22.4]];
      for (const [xa, xb] of blocos) for (const [za, zb] of filas) for (let c = 0; c < 7; c++) for (let r = 0; r < 7; r++) {
        const x = xa + (xb - xa) * c / 6, z = za + (zb - za) * r / 6;
        li.caixa(M.estofado, x - 0.21, x + 0.21, e + 0.4, e + 0.5, z - 0.22, z + 0.2);
        li.caixa(M.estofado, x - 0.21, x + 0.21, e + 0.5, e + 1.0, z + 0.16, z + 0.24);
        li.caixa(M.aluEsc, x - 0.23, x - 0.2, e, e + 0.65, z - 0.2, z + 0.2);
      }
      for (const [xa, xb] of blocos) for (const [za, zb] of filas) col.push([xa - 0.25, xb + 0.25, za - 0.25, zb + 0.3]);
      // piso elevado da sala do servidor
      li.add(M.pisoElevado, planoXZ(11.86, 19.4, 7.37, 10.6, e + 0.022));
    }

    if (i === 2) {                                          // coordenação: mesa de reunião
      li.caixa(M.madeira, 3.2, 7.6, e + 0.72, e + 0.76, 5.6, 7.4);
      for (let x = 3.6; x < 7.4; x += 0.8) { cadeira(x, 5.2, 0); cadeira(x, 7.8, 0); }
      col.push([3.0, 7.8, 5.0, 8.0]);
    }

    if (i === 3) {
      // refeitório
      for (let x = 13.0; x < 18.8; x += 2.0) for (let z = 4.8; z < 10.0; z += 1.8) {
        li.caixa(M.branco, x - 0.5, x + 0.5, e + 0.72, e + 0.76, z - 0.4, z + 0.4);
        li.caixa(M.cinza, x - 0.05, x + 0.05, e, e + 0.72, z - 0.05, z + 0.05);
        cadeira(x - 0.75, z, 1); cadeira(x + 0.75, z, -1);
        col.push([x - 0.6, x + 0.6, z - 0.5, z + 0.5]);
      }
      // pátio: mesas com guarda-sol, floreiras e bancos
      for (const [x, z] of [[4.5, 13.5], [8.5, 16.5], [13.5, 13.0], [16.8, 16.0], [14.0, 20.8], [17.2, 21.5]]) {
        li.add(M.branco, new THREE.CylinderGeometry(0.45, 0.45, 0.04, 20).translate(x, e + 0.74, z));
        li.add(M.cinza, new THREE.CylinderGeometry(0.03, 0.03, 2.3, 8).translate(x, e + 1.15, z));
        li.add(M.guardaSol, new THREE.ConeGeometry(1.35, 0.45, 8, 1, true).translate(x, e + 2.4, z));
        for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; cadeira(x + Math.cos(a) * 0.75, z + Math.sin(a) * 0.75, 0); }
        col.push([x - 0.9, x + 0.9, z - 0.9, z + 0.9]);
      }
      for (const [x0, x1, z0, z1] of [[1.5, 9.8, 18.6, 19.15], [1.5, 2.05, 11.2, 18.6], [18.7, 19.25, 11.5, 22.9], [10.3, 18.6, 22.7, 23.25]]) {
        li.caixa(M.concretoEsc, x0, x1, e, e + 0.55, z0, z1);
        li.caixa(M.terra, x0 + 0.04, x1 - 0.04, e + 0.5, e + 0.56, z0 + 0.04, z1 - 0.04);
        for (let x = x0 + 0.35; x < x1; x += 0.9) for (let z = z0 + 0.3; z < z1; z += 0.9)
          li.add(M.planta, new THREE.IcosahedronGeometry(0.32, 0).translate(x, e + 0.78, z));
        col.push([x0, x1, z0, z1]);
      }
    }
  }

  // ---------------------------------------------------------------- cobertura
  construirCobertura() {
    const M = this.mat, g = new THREE.Group(), l = new Lote();
    const e = 4 * PE;
    this.lajeCobertura.position.y = e - LAJE - 0.06;
    g.add(this.lajeCobertura);
    const beiral = new THREE.Mesh(
      new THREE.ExtrudeGeometry(forma(deslocar(F3, 0.55)), { depth: 0.42, bevelEnabled: false }).rotateX(-Math.PI / 2), M.concretoEsc);
    beiral.position.y = e - 0.25; beiral.castShadow = beiral.receiveShadow = true;
    g.add(beiral);
    const brita = new THREE.Mesh(new THREE.ShapeGeometry(forma(deslocar(F3, 0.3))).rotateX(-Math.PI / 2), M.brita);
    brita.position.y = e + 0.175; brita.receiveShadow = true; g.add(brita);
    // guarda-corpo metálico da cobertura (como na foto)
    const p = deslocar(F3, 0.35);
    for (let k = 0; k < p.length; k++) {
      const [ax, az] = p[k], [bx, bz] = p[(k + 1) % p.length];
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.5));
      for (const y of [1.15, 0.6]) l.caixa(M.alu, Math.min(ax, bx) - 0.025, Math.max(ax, bx) + 0.025, e + y, e + y + 0.05, Math.min(az, bz) - 0.025, Math.max(az, bz) + 0.025);
      for (let j = 0; j <= n; j++) { const x = ax + (bx - ax) * j / n, z = az + (bz - az) * j / n; l.caixa(M.alu, x - 0.025, x + 0.025, e + 0.17, e + 1.18, z - 0.025, z + 0.025); }
    }
    // condensadoras e caixa d'água
    for (let k = 0; k < 4; k++) { l.caixa(M.branco, 3 + k * 1.4, 4.1 + k * 1.4, e + 0.17, e + 1.0, 7.5, 8.4); l.caixa(M.cinza, 3.2 + k * 1.4, 3.9 + k * 1.4, e + 1.0, e + 1.02, 7.7, 8.2); }
    l.caixa(M.concretoEsc, 19.3, 22.5, e + 0.17, e + 2.4, 0.3, 2.4);
    l.add(M.branco, new THREE.CylinderGeometry(1.1, 1.1, 1.6, 20).translate(15.5, e + 1.0, 4.6));
    l.montar(g);
    this.raiz.add(g);
    this.cobertura = g;

    // marquise da entrada (fachada sul do térreo)
    const lm = new Lote();
    lm.caixa(M.concretoEsc, 8.0, 13.2, 2.95, 3.25, 23.58, 26.6);
    lm.caixa(M.alu, 8.0, 13.2, 2.9, 2.96, 26.5, 26.6);
    for (const x of [8.3, 12.9]) lm.caixa(M.aluEsc, x - 0.08, x + 0.08, -0.15, 2.95, 26.2, 26.36);
    // rampa e degraus com piso tátil
    lm.caixa(M.concreto, 8.0, 13.2, -0.15, -0.02, 23.58, 26.6);
    lm.caixa(M.sinal, 9.4, 11.8, -0.02, -0.01, 25.9, 26.3);
    lm.montar(this.andares[0].fachada);
  }

  // ---------------------------------------------------------------- entorno
  construirEntorno() {
    const M = this.mat, g = new THREE.Group(), l = new Lote();
    const chao = (mat, x0, x1, z0, z1, y) => l.add(mat, new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2));
    // a geometria do PlaneGeometry tem UV 0..1: ajusto para metros
    const ajustarUV = (geo, w, d, x0, z0) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w + x0, uv.getY(i) * d + z0); };
    const plano = (mat, x0, x1, z0, z1, y) => {
      const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0); ajustarUV(geo, x1 - x0, z1 - z0, x0, z0);
      geo.rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2); l.add(mat, geo);
    };
    void chao;
    plano(M.grama, -170, 190, -160, 200, -0.2);
    plano(M.calcada, -4, 27, -4, 31.5, -0.16);                     // calçada ao redor + praça da frente
    plano(M.asfalto, -170, 190, 32.5, 41.5, -0.18);                // rua da frente
    plano(M.asfalto, 28, 46, -4, 31.5, -0.17);                     // estacionamento
    l.caixa(M.concreto, -170, 190, -0.2, -0.1, 31.5, 32.5);        // meio-fio
    for (let x = -165; x < 185; x += 6) l.caixa(M.faixa, x, x + 3, -0.175, -0.17, 36.9, 37.1);
    for (let k = 0; k < 8; k++) l.caixa(M.faixa, 8.6 + k * 0.6, 8.9 + k * 0.6, -0.175, -0.165, 32.7, 41.3);   // faixa de pedestres
    for (let z = -2; z < 30; z += 2.6) l.caixa(M.faixa, 30, 35, -0.165, -0.16, z, z + 0.1);
    for (let z = -2; z < 30; z += 2.6) l.caixa(M.faixa, 39, 44, -0.165, -0.16, z, z + 0.1);
    // canteiros e bancos na praça
    for (const [x0, x1, z0, z1] of [[0.5, 7.0, 25.5, 27.2], [14.5, 21.5, 25.5, 27.2], [-3.2, -1.6, 2, 22]]) {
      l.caixa(M.concretoEsc, x0, x1, -0.16, 0.35, z0, z1);
      l.caixa(M.terra, x0 + 0.08, x1 - 0.08, 0.3, 0.36, z0 + 0.08, z1 - 0.08);
      for (let x = x0 + 0.4; x < x1; x += 0.8) for (let z = z0 + 0.4; z < z1; z += 0.8)
        l.add(M.planta, new THREE.IcosahedronGeometry(0.38, 0).translate(x, 0.6, z));
    }
    for (const x of [2.5, 17.5]) { l.caixa(M.madeira, x, x + 2.2, 0.42, 0.48, 28.4, 28.9); l.caixa(M.cinza, x + 0.2, x + 0.3, -0.16, 0.42, 28.5, 28.8); l.caixa(M.cinza, x + 1.9, x + 2.0, -0.16, 0.42, 28.5, 28.8); }
    // postes de iluminação
    this.lampadas = [];
    for (let x = -30; x < 60; x += 12) {
      l.add(M.aluEsc, new THREE.CylinderGeometry(0.07, 0.1, 6.5, 8).translate(x, 3.1, 31.9));
      l.caixa(M.aluEsc, x - 0.05, x + 0.05, 6.2, 6.3, 31.9, 33.6);
      l.caixa(M.lampada, x - 0.2, x + 0.2, 6.05, 6.2, 33.2, 33.8);
    }
    // carros no estacionamento e na rua
    const cores = [0xd9dde3, 0x1f2a44, 0x8c1d1d, 0x2b2f36, 0xb8bcc2, 0x2148c0, 0xeeeeea];
    const matsCarro = cores.map(c => new THREE.MeshStandardMaterial({ color: c, metalness: 0.6, roughness: 0.35 }));
    const carros = [[31.5, 1.2, 0], [31.5, 6.4, 1], [31.5, 11.6, 2], [42, 3.8, 3], [42, 14.2, 4], [42, 22.0, 5], [-20, 35, 6], [52, 39.2, 1]];
    for (const [x, z, c] of carros) {
      const rua = z > 32;
      const [w, d] = rua ? [4.3, 1.8] : [1.8, 4.3];
      l.caixa(matsCarro[c], x - w / 2, x + w / 2, 0.2, 0.85, z - d / 2 + 1.2, z + d / 2 + 1.2);
      l.caixa(matsCarro[c], x - (rua ? 1.2 : 0.8), x + (rua ? 1.1 : 0.8), 0.85, 1.35, z + 1.2 - (rua ? 0.8 : 1.1), z + 1.2 + (rua ? 0.8 : 1.0));
      l.caixa(M.vidro, x - (rua ? 1.15 : 0.82), x + (rua ? 1.05 : 0.82), 0.9, 1.3, z + 1.2 - (rua ? 0.82 : 1.05), z + 1.2 + (rua ? 0.82 : 0.95));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const wx = x + sx * (rua ? 1.35 : 0.85), wz = z + 1.2 + sz * (rua ? 0.85 : 1.35);
        l.add(M.preto, new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14).rotateZ(rua ? 0 : Math.PI / 2).rotateX(rua ? Math.PI / 2 : 0).translate(wx, 0.18, wz));
      }
    }
    // quarteirões vizinhos (só volume, para dar contexto de cidade)
    const vizinho = new THREE.MeshStandardMaterial({ map: this.tex.vizinho, color: 0xe6e2da, roughness: 0.9 });
    const vizinho2 = new THREE.MeshStandardMaterial({ map: this.tex.vizinho, color: 0xb9c3cf, roughness: 0.7 });
    let s = 7;
    const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    for (let k = 0; k < 46; k++) {
      const a = r() * Math.PI * 2, d = 105 + r() * 140;
      const x = Math.cos(a) * d + 11, z = Math.sin(a) * d + 11;
      if (z > 25 && z < 50) continue;
      const w = 10 + r() * 18, p = 10 + r() * 18, h = 6 + r() * (r() > 0.8 ? 40 : 18);
      l.caixa(r() > 0.5 ? vizinho : vizinho2, x, x + w, -0.2, h, z, z + p);
    }
    this.matVizinhos = [vizinho, vizinho2];
    l.montar(g);

    // árvores (tronco + copa em três volumes)
    const pos = [];
    for (let x = -26; x < 60; x += 11) pos.push([x, 30.4]);
    for (let z = -2; z < 28; z += 7) { pos.push([-6.5, z]); pos.push([47.5, z]); }
    for (let x = -2; x < 26; x += 8) pos.push([x, -7]);
    for (let k = 0; k < 40; k++) { const a = k * 2.4, d = 52 + (k % 7) * 9; pos.push([Math.cos(a) * d + 11, Math.sin(a) * d + 11]); }
    const ok = pos.filter(([x, z]) => !(z > 31 && z < 43) && !(x > -5 && x < 28 && z > -5 && z < 29));
    const tronco = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.2, 3, 7), new THREE.MeshStandardMaterial({ color: 0x5d4636, roughness: 1 }), ok.length);
    const copaGeo = new THREE.IcosahedronGeometry(1, 1);
    const copa = new THREE.InstancedMesh(copaGeo, new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), ok.length * 3);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), cor = new THREE.Color();
    ok.forEach(([x, z], k) => {
      const t = 0.7 + ((k * 37) % 10) / 30;
      tronco.setMatrixAt(k, m.compose(v.set(x, 1.3 * t, z), q.identity(), sc.set(t, t, t)));
      for (let j = 0; j < 3; j++) {
        const ox = [0, 0.9, -0.8][j] * t, oz = [0, 0.5, -0.6][j] * t, oy = [3.6, 3.0, 3.2][j] * t, rr = [1.9, 1.4, 1.5][j] * t;
        copa.setMatrixAt(k * 3 + j, m.compose(v.set(x + ox, oy, z + oz), q.setFromAxisAngle(v.clone().set(0, 1, 0).normalize(), k + j), sc.set(rr, rr * 0.85, rr)));
        copa.setColorAt(k * 3 + j, cor.setHSL(0.25 + ((k + j) % 5) * 0.012, 0.5, 0.17 + ((k * 3 + j) % 4) * 0.025));
      }
    });
    for (const im of [tronco, copa]) { im.castShadow = true; im.receiveShadow = true; g.add(im); }
    this.raiz.add(g);
    this.entorno = g;
  }

  // ---------------------------------------------------------------- camada de rede e segurança
  construirRede() {
    const g = new THREE.Group(); g.visible = false;
    this.ondas = [];
    const cobertura = new THREE.MeshBasicMaterial({ color: 0x6fa8ff, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide });
    const ap = new THREE.MeshBasicMaterial({ color: 0x9cc4ff });
    const cam = new THREE.MeshBasicMaterial({ color: 0xf2c230, transparent: true, opacity: 0.35, depthWrite: false });
    const camPonto = new THREE.MeshBasicMaterial({ color: 0xf2c230 });
    ANDARES.forEach((a, i) => {
      const gi = new THREE.Group(); g.add(gi);
      for (const p of a.aps) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), cobertura);
        s.position.set(p.x, a.elevation + 0.05, p.z); s.scale.set(7.5, 2.9, 7.5);
        gi.add(s); this.ondas.push(s);
        const d = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 18), ap);
        d.position.set(p.x, a.elevation + PD - 0.05, p.z); gi.add(d);
      }
      for (const p of a.cams) {
        const c = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.6, 18, 1, true), cam);
        c.position.set(p.x, a.elevation + PD - 1.3, p.z); gi.add(c);
        const d = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), camPonto);
        d.position.set(p.x, a.elevation + PD - 0.08, p.z); gi.add(d);
      }
    });
    this.raiz.add(g);
    this.rede = g;
  }

  // ---------------------------------------------------------------- salas (área, centro e equipamentos)
  calcularSalas() {
    const DESCR = [
      [/LABORATÓRIO/, 'Laboratório de informática para as aulas práticas de programação, banco de dados e redes.'],
      [/REDES/, 'Bancada de montagem e configuração de redes, com rack próprio e cabeamento Cat6 aparente para estudo.'],
      [/MULTIUSO/, 'Mesas em grupo para projetos, oficinas e aulas que pedem trabalho em equipe.'],
      [/SALA DE AULA/, 'Sala de aula com quadro branco, projetor e carteiras individuais.'],
      [/AUDITÓRIO/, 'Palestras, semanas acadêmicas, colação e eventos abertos à comunidade.'],
      [/SERVIDOR/, 'Coração da rede: servidores e racks que atendem os quatro andares.'],
      [/SECRETARIA/, 'Matrícula, documentos, declarações e atendimento ao aluno.'],
      [/FINANCEIRO/, 'Boletos, bolsas, convênios e negociação de mensalidades.'],
      [/PROFESSORES/, 'Espaço de trabalho e reunião dos professores.'],
      [/COORDENAÇÃO/, 'Coordenação de cursos: orientação acadêmica, estágios e aproveitamento de disciplinas.'],
      [/ALUNOS/, 'Convivência, estudo em grupo e descanso entre as aulas.'],
      [/REFEITÓRIO/, 'Refeições e lanches, com saída direta para o pátio.'],
      [/PÁTIO/, 'Pátio descoberto no 3º andar, com deck, floreiras e mesas ao ar livre.'],
      [/DEPÓSITO/, 'Almoxarifado de materiais e equipamentos.'],
      [/BANHEIRO/, 'Banheiros em todos os andares.'],
      [/ELEVADOR/, 'Elevador acessível em todos os andares, ao lado da escada.']
    ];
    ANDARES.forEach((a, i) => {
      const paredes = a.walls.map(trecho);
      for (const r of a.rooms) {
        let xe = -1e9, xd = 1e9, zn = -1e9, zs = 1e9;
        for (const s of paredes) {
          if (s.h) { if (r.x >= s.a0 && r.x <= s.a1) { if (s.c < r.z) zn = Math.max(zn, s.c); else zs = Math.min(zs, s.c); } }
          else if (r.z >= s.a0 && r.z <= s.a1) { if (s.c < r.x) xe = Math.max(xe, s.c); else xd = Math.min(xd, s.c); }
        }
        const ret = [xe < -1e8 ? r.x - 2 : xe, xd > 1e8 ? r.x + 2 : xd, zn < -1e8 ? r.z - 2 : zn, zs > 1e8 ? r.z + 2 : zs];
        const patio = /PÁTIO/.test(r.name);
        if (patio) ret.splice(0, 4, 1.3, 19.45, 10.6, 23.44);
        const em = l => l.filter(p => p.x > ret[0] && p.x < ret[1] && p.z > ret[2] && p.z < ret[3]).length;
        const nome = r.name.charAt(0) + r.name.slice(1).toLowerCase().replace(/\b(i{1,3}|iv)\b/g, m => m.toUpperCase());
        this.salas.push({
          andar: i, nome, original: r.name, dimensoes: r.dimText,
          x: (ret[0] + ret[1]) / 2, z: (ret[2] + ret[3]) / 2,
          area: patio ? (19.45 - 1.3) * (19.4 - 10.6) + (19.45 - 10.06) * (23.44 - 19.4) : (ret[1] - ret[0]) * (ret[3] - ret[2]),
          computadores: em(a.pcs), wifi: em(a.aps), cameras: em(a.cams), projetores: em(a.pjs),
          descricao: (DESCR.find(([re]) => re.test(r.name)) || [0, ''])[1]
        });
      }
    });
    // não repetir pino de banheiro/elevador em cada andar
    this.salas = this.salas.filter(s => !(/BANHEIRO|ELEVADOR/.test(s.original) && s.andar > 0));
  }

  criarPinos() {
    for (const s of this.salas) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'pino';
      b.textContent = s.nome;
      b.hidden = true;
      b.addEventListener('click', ev => { ev.stopPropagation(); this.selecionarSala(s); });
      this.pinos.append(b);
      s.pino = b;
    }
  }

  selecionarSala(s) {
    this.salas.forEach(o => o.pino.classList.toggle('ativo', o === s));
    this.aoSelecionarSala(s);
  }

  // ---------------------------------------------------------------- comandos usados pelo site
  setModo(modo) {
    this.modo = modo;
    this.controls.enabled = modo === 'explorar';
    if (modo === 'vitrine') { this.giro = Math.atan2(this.camera.position.x, this.camera.position.z); this.focarAndar(null, false); this.setExplodir(0); this.setRaioX(false); this.setRede(false); }
    this.aoMudarEstado(this.estado());
  }

  estado() {
    return { modo: this.modo, andar: this.andarFoco, hora: this.hora, explodir: this.explodir, raioX: !!this.raioX, rede: this.rede.visible, caminhando: !!this.andando };
  }

  focarAndar(i, mover = true) {
    this.andarFoco = i;
    this.andares.forEach((a, k) => { a.grupo.visible = i === null || k <= i; if (a.laje) a.laje.visible = i === null || k !== i; a.lum.visible = i === null || k !== i; });
    this.cobertura.visible = i === null;
    this.rede.children.forEach((g, k) => { g.visible = i === null || k <= i; });
    this.salas.forEach(s => { s.pino.classList.remove('ativo'); });
    this.aoSelecionarSala(null);
    if (mover) {
      if (i === null) this.voar(new THREE.Vector3(36, 24, 42), new THREE.Vector3(0, 5, 0));
      else {
        const y = this.alturaAndar(i);
        this.voar(new THREE.Vector3(4, y + 25, 17), new THREE.Vector3(0, y, 0.8));
      }
    }
    this.aoMudarEstado(this.estado());
  }

  alturaAndar(i) { return i * PE + this.explodirAtual * i * 4.5; }

  vista(nome) {
    const V = {
      fachada: [[3, 4.5, 44], [0, 5.5, 0]],
      aerea: [[0.01, 70, 8], [0, 0, 0]],
      patio: [[-6, 18, 22], [1, 10, 5]],
      escada: [[30, 9, -22], [0, 6, 0]]
    }[nome];
    if (!V) return;
    if (this.andarFoco !== null) this.focarAndar(null, false);
    this.voar(new THREE.Vector3(...V[0]), new THREE.Vector3(...V[1]));
  }

  voar(pos, alvo, dur = 1.4) {
    // tela em pé (celular): afasta a câmera para caber o prédio na largura
    if (this.camera.aspect < 1) pos = alvo.clone().add(pos.clone().sub(alvo).multiplyScalar(Math.min(2.3, 0.95 / this.camera.aspect)));
    this.anim = { p0: this.camera.position.clone(), a0: this.controls.target.clone(), p1: pos, a1: alvo, t: 0, dur: this.reduzido ? 0.01 : dur };
  }

  setExplodir(v) { this.explodir = v; this.aoMudarEstado(this.estado()); }
  setRaioX(v) {
    this.raioX = v;
    this.andares.forEach(a => { a.fachada.visible = !v; });
    this.aoMudarEstado(this.estado());
  }
  setRede(v) {
    this.rede.visible = v;
    this.mat.tela.emissiveIntensity = v ? 1.4 : 0.35;
    this.aoMudarEstado(this.estado());
  }

  setHora(h) {
    this.hora = h;
    const t = (h - 6) / 12, az = Math.PI * t;
    const dir = new THREE.Vector3(Math.cos(az), Math.sin(az) * 0.95, 0.32).normalize();
    const y = dir.y;
    const dia = passo(-0.04, 0.22, y);
    const quente = (1 - passo(0.04, 0.42, y)) * passo(-0.1, 0.05, y);
    const noite = 1 - passo(-0.02, 0.16, y);

    const u = this.sky.material.uniforms;
    u.sunPosition.value.copy(dir);
    this.ceuEnv.material.uniforms.sunPosition.value.copy(dir.y > 0.02 ? dir : new THREE.Vector3(0.3, 0.08, 0.3));

    if (y > -0.02) {
      this.sol.position.copy(dir).multiplyScalar(110);
      this.sol.color.set(0xfff4e4).lerp(new THREE.Color(0xff9348), quente);
      this.sol.intensity = 3.4 * dia + 0.4 * quente;
    } else {                                     // lua
      this.sol.position.set(-40, 80, -30);
      this.sol.color.set(0x9db4e8);
      this.sol.intensity = 0.55;
    }
    this.hemi.color.set(0x1a2748).lerp(new THREE.Color(0xd3e4ff), dia);
    this.hemi.groundColor.set(0x0d0f14).lerp(new THREE.Color(0x6e6450), dia);
    this.hemi.intensity = 0.45 + 0.55 * dia;

    const nevoa = new THREE.Color(0x0e1630).lerp(new THREE.Color(0xbfd3e6), dia).lerp(new THREE.Color(0xe9b38a), quente * 0.7);
    this.scene.fog.color.copy(nevoa);
    this.renderer.toneMappingExposure = 0.62 + 0.25 * noite;
    this.estrelas.material.opacity = noite * 0.9;
    if (this.matVizinhos) this.matVizinhos.forEach((m, k) => m.color.set(k ? 0xb9c3cf : 0xe6e2da).multiplyScalar(0.3 + 0.7 * dia));

    this.mat.vidro.emissiveIntensity = 0.32 * noite;
    this.mat.vidro.opacity = 0.5 + 0.2 * noite;
    this.mat.luminaria.emissiveIntensity = 0.4 + 2.6 * noite;
    this.mat.lampada.emissiveIntensity = 4 * noite;
    if (this.matLogo) this.matLogo.emissiveIntensity = 0.9 * noite;

    // reflexo do céu nos vidros: refaz no máximo a cada 200 ms
    const agora = performance.now();
    if (!this.ultimoEnv || agora - this.ultimoEnv > 200) {
      this.ultimoEnv = agora;
      if (this.env) this.env.dispose();
      this.env = this.pmrem.fromScene(this.ceuCena, 0, 0.1, 200).texture;
      this.scene.environment = this.env;
      this.scene.environmentIntensity = 0.15 + 0.4 * dia;
    } else {
      clearTimeout(this.envPendente);
      this.envPendente = setTimeout(() => { this.ultimoEnv = 0; this.setHora(this.hora); }, 220);
    }
    this.aoMudarEstado(this.estado());
  }

  // ---------------------------------------------------------------- passeio em primeira pessoa
  prepararCaminhada() {
    this.teclas = new Set();
    this.olhar = { yaw: Math.PI, pitch: 0 };
    this.joy = { x: 0, y: 0 };
    addEventListener('keydown', e => {
      if (!this.andando) return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(e.code)) { this.teclas.add(e.code); e.preventDefault(); }
      if (e.code === 'KeyR' || e.code === 'PageUp') this.trocarAndarCaminhando(1);
      if (e.code === 'KeyF' || e.code === 'PageDown') this.trocarAndarCaminhando(-1);
      if (e.code === 'Escape' && !document.pointerLockElement) this.pararCaminhada();
    });
    addEventListener('keyup', e => this.teclas.delete(e.code));
    const cv = this.renderer.domElement;
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement !== cv && this.andando && !this.toque) this.pararCaminhada();
    });
    document.addEventListener('mousemove', e => {
      if (!this.andando || document.pointerLockElement !== cv) return;
      this.olhar.yaw -= e.movementX * 0.0022;
      this.olhar.pitch = limitar(this.olhar.pitch - e.movementY * 0.0022, -1.2, 1.2);
    });
    // toque: metade esquerda = joystick, direita = olhar
    let pj = null, pl = null, ox = 0, oy = 0;
    cv.addEventListener('pointerdown', e => {
      if (!this.andando || document.pointerLockElement === cv) return;
      const r = cv.getBoundingClientRect();
      if (this.toque && e.clientX - r.left < r.width * 0.45) { pj = e.pointerId; ox = e.clientX; oy = e.clientY; }
      else { pl = e.pointerId; ox = e.clientX; oy = e.clientY; }
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', e => {
      if (e.pointerId === pj) { this.joy.x = limitar((e.clientX - ox) / 50, -1, 1); this.joy.y = limitar((e.clientY - oy) / 50, -1, 1); }
      if (e.pointerId === pl) {
        this.olhar.yaw -= (e.clientX - ox) * 0.005; this.olhar.pitch = limitar(this.olhar.pitch - (e.clientY - oy) * 0.005, -1.2, 1.2);
        ox = e.clientX; oy = e.clientY;
      }
    });
    const fim = e => { if (e.pointerId === pj) { pj = null; this.joy.x = this.joy.y = 0; } if (e.pointerId === pl) pl = null; };
    cv.addEventListener('pointerup', fim); cv.addEventListener('pointercancel', fim);
    cv.addEventListener('click', () => { if (this.andando && !this.toque && document.pointerLockElement !== cv) this.travarMouse(); });
  }

  // sem trava do mouse (navegador recusou), dá para olhar arrastando
  travarMouse() {
    try { const r = this.renderer.domElement.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* segue com arrastar */ }
  }

  caminhar({ sala = null, toque = false } = {}) {
    this.andando = true; this.toque = toque;
    this.focarAndar(null, false);
    this.setExplodir(0); this.explodirAtual = 0;
    this.setRaioX(false);
    this.anim = null;
    this.controls.enabled = false;
    this.camera.fov = 68; this.camera.updateProjectionMatrix();
    this.camera.clearViewOffset();
    if (sala) {
      this.andarAtual = sala.andar;
      this.pos = { x: sala.x, z: sala.z };
      this.olhar.yaw = Math.PI / 2; this.olhar.pitch = -0.08;
      this.desencalhar();
    } else {
      this.andarAtual = 0; this.pos = { x: 10.6, z: 29.5 }; this.olhar.yaw = 0; this.olhar.pitch = 0.02;
    }
    this.salas.forEach(s => { s.pino.hidden = true; });
    if (!toque) this.travarMouse();
    this.aoMudarEstado(this.estado());
  }

  pararCaminhada() {
    if (!this.andando) return;
    this.andando = false; this.teclas.clear();
    if (document.pointerLockElement) document.exitPointerLock();
    this.camera.fov = 38; this.camera.updateProjectionMatrix();
    this.controls.enabled = this.modo === 'explorar';
    const y = this.andarAtual * PE;
    this.camera.position.set(this.pos.x - CX + 18, y + 16, this.pos.z - CZ + 22);
    this.controls.target.set(this.pos.x - CX, y + 1, this.pos.z - CZ);
    this.aoMudarEstado(this.estado());
  }

  trocarAndarCaminhando(d) {
    const n = limitar(this.andarAtual + d, 0, 3);
    if (n === this.andarAtual) return;
    this.andarAtual = n;
    if (!dentro(n === 3 ? F1 : CONTORNO[n], this.pos.x, this.pos.z)) this.pos = { x: 11.15, z: 12 };
    this.desencalhar();
    this.aoMudarEstado(this.estado());
  }

  desencalhar() {
    for (let k = 0; k < 40 && this.colide(this.pos.x, this.pos.z); k++) this.pos.z += 0.25;
  }

  colide(x, z, r = 0.28) {
    return this.colisores[this.andarAtual].some(([x0, x1, z0, z1]) => x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r);
  }

  passoCaminhada(dt) {
    const k = this.teclas;
    let f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - this.joy.y;
    let l = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) + this.joy.x;
    const vel = (k.has('ShiftLeft') || k.has('ShiftRight') ? 4.6 : 2.2) * dt;
    const yaw = this.olhar.yaw;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const len = Math.hypot(f, l) || 1;
    const dx = (fx * f + rx * l) / Math.max(1, len) * vel, dz = (fz * f + rz * l) / Math.max(1, len) * vel;
    // anda separado em x e z para deslizar ao longo das paredes
    if (!this.colide(this.pos.x + dx, this.pos.z)) this.pos.x += dx;
    if (!this.colide(this.pos.x, this.pos.z + dz)) this.pos.z += dz;
    if (this.andarAtual === 0) { this.pos.x = limitar(this.pos.x, -26, 50); this.pos.z = limitar(this.pos.z, -12, 31); }
    const balanco = (f || l) && !this.reduzido ? Math.sin(performance.now() / 160) * 0.025 : 0;
    this.camera.position.set(this.pos.x - CX, this.andarAtual * PE + 1.62 + balanco, this.pos.z - CZ);
    this.camera.rotation.set(this.olhar.pitch, this.olhar.yaw, 0, 'YXZ');
  }

  // ---------------------------------------------------------------- laço de desenho
  redimensionar() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  quadro() {
    if (!this.visivel || document.hidden) return;
    const bruto = this.relogio.getDelta(), dt = Math.min(bruto, 0.05);
    const w = this.el.clientWidth, h = this.el.clientHeight;

    // explodir os andares suavemente
    this.explodirAtual += (this.explodir - this.explodirAtual) * Math.min(1, dt * 6);
    this.andares.forEach((a, i) => { a.grupo.position.y = this.explodirAtual * i * 4.5; });
    this.cobertura.position.y = this.explodirAtual * 4 * 4.5;
    // a logo ocupa dois andares: some quando eles se separam ou o 2º andar está escondido
    this.logo.visible = this.explodirAtual < 0.04 && (this.andarFoco === null || this.andarFoco >= 2);
    this.rede.children.forEach((g, i) => { g.position.y = this.explodirAtual * i * 4.5; });

    if (this.andando) {
      this.passoCaminhada(dt);
    } else {
      if (this.modo === 'vitrine') {
        // vitrine: gira devagar, prédio deslocado para dar espaço ao texto
        if (!this.reduzido) this.giro += dt * 0.045;
        const r = 56, a = this.giro;
        if (!this.anim) {
          this.camera.position.set(Math.sin(a) * r, 17 + Math.sin(a * 0.7) * 2, Math.cos(a) * r);
          this.controls.target.set(0, 5.4, 0);
        }
        const largo = w / h > 1.15;
        this.desloc.x = largo ? -w * 0.2 : 0;
        this.desloc.y = largo ? 0 : h * 0.16;
      } else { this.desloc.x = 0; this.desloc.y = 0; }
      this.desloc.xa += (this.desloc.x - this.desloc.xa) * Math.min(1, dt * 4);
      this.desloc.ya += (this.desloc.y - this.desloc.ya) * Math.min(1, dt * 4);
      if (Math.abs(this.desloc.xa) + Math.abs(this.desloc.ya) > 0.5) this.camera.setViewOffset(w, h, this.desloc.xa, this.desloc.ya, w, h);
      else this.camera.clearViewOffset();

      if (this.anim) {
        const A = this.anim; A.t = Math.min(1, A.t + Math.min(bruto, 0.3) / A.dur);
        const k = suave(A.t);
        this.camera.position.lerpVectors(A.p0, A.p1, k);
        this.controls.target.lerpVectors(A.a0, A.a1, k);
        if (A.t >= 1) this.anim = null;
      }
      if (this.controls.enabled) this.controls.update();
      else this.camera.lookAt(this.controls.target);
    }

    // ondas de Wi-Fi
    if (this.rede.visible) {
      const t = performance.now() / 1000;
      this.ondas.forEach((s, k) => { const p = 1 + 0.06 * Math.sin(t * 2 + k); s.scale.set(7.5 * p, 2.9 * p, 7.5 * p); });
    }

    // sombra acompanha a câmera em volta do prédio
    this.renderer.render(this.scene, this.camera);
    this.atualizarPinos(w, h);
  }

  atualizarPinos(w, h) {
    const mostrar = this.modo === 'explorar' && !this.andando && this.andarFoco !== null;
    const v = new THREE.Vector3();
    for (const s of this.salas) {
      const vis = mostrar && s.andar === this.andarFoco;
      if (!vis) { if (!s.pino.hidden) s.pino.hidden = true; continue; }
      v.set(s.x - CX, this.alturaAndar(s.andar) + 1.3, s.z - CZ).project(this.camera);
      if (v.z > 1) { s.pino.hidden = true; continue; }
      s.pino.hidden = false;
      s.pino.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%, -50%)`;
    }
  }

  contagens() {
    const soma = k => ANDARES.reduce((n, a) => n + a[k].length, 0);
    return {
      paredes: soma('walls'), portas: soma('doors'), computadores: soma('pcs'),
      wifi: soma('aps'), cameras: soma('cams'), projetores: soma('pjs'),
      area: ANDARES.reduce((n, a) => n + a.areaApprox, 0)
    };
  }
}

export { NOMES_ANDAR, ANDARES };
