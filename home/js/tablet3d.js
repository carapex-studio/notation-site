// The home page tablet as a real 3D model (Three.js), driven by js/story.js.
// story.js computes the scroll state; this file draws the tablet in that pose, paints its
// screen into a canvas texture, and bends a real page for the PDF turn.
// Falls back to the CSS tablet with Reduce motion, without WebGL, or with ?3d=0.
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';

const S = window.NotationStory;
const stage = document.querySelector('.stage');
const off = new URLSearchParams(location.search).get('3d') === '0';
if (S && stage && !off && !S.reduce.matches) start();

function start() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { return S.lite(); }
  if (!renderer.getContext()) return S.lite();

  const weak = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2); // iPhones report 4 and are fast
  const maxDpr = weak ? 1.25 : 1.75;
  // Pixel budget: the 3D layer covers the whole window, so on a big high-density tablet a full
  // device-pixel canvas is millions of pixels shaded every frame. Touch screens get a smaller
  // budget (the tablet's edges stay sharp enough; scrolling stays smooth).
  const coarse = matchMedia('(pointer: coarse)').matches;
  const BUDGET = coarse ? 1.8e6 : 2.6e6;
  let quality = 1; // lowered while scrolling if frames come slowly (see watch)
  const ratioFor = (w, h) => Math.max(1, Math.min(devicePixelRatio || 1, maxDpr, Math.sqrt(BUDGET / (w * h)))) * quality;
  renderer.setPixelRatio(ratioFor(innerWidth, innerHeight));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const canvas = renderer.domElement;
  canvas.className = 'gl';
  canvas.setAttribute('aria-hidden', 'true');
  stage.insertBefore(canvas, document.getElementById('dock'));

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  // reflections are given per material (scene.environment would ignore each material's strength)
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(-600, 900, 1200);
  scene.add(key);

  const FOV = 26;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 20000);

  /* ---------- The tablet ---------- */
  // the screen has the real tablet's shape (the captures are 3392 × 2400)
  const SA = 3392 / 2400;
  const W = 720, D = 13, R = 34, BEZEL = 15;
  const SW = W - BEZEL * 2, SH = SW / SA, SR = 20, H = SH + 47.5;
  const tablet = new THREE.Group();
  scene.add(tablet);

  const rounded = (w, h, r) => {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  };
  const bevel = 3;
  const bodyGeo = new THREE.ExtrudeGeometry(rounded(W - bevel * 2, H - bevel * 2, R - bevel), {
    depth: D - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 20,
  });
  bodyGeo.translate(0, 0, -D / 2 + bevel);
  const glassMat = new THREE.MeshStandardMaterial({ polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4, color: 0x111316, roughness: 0.3, metalness: 0, envMap: envTex, envMapIntensity: 0.05 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xb9c0c8, roughness: 0.3, metalness: 0.92, envMap: envTex, envMapIntensity: 1 });
  const body = new THREE.Mesh(bodyGeo, [glassMat, metalMat]);
  tablet.add(body);

  // camera dot on the bezel (landscape, left)
  const cam = new THREE.Mesh(new THREE.CircleGeometry(2.6, 20), new THREE.MeshBasicMaterial({ color: 0x23272c }));
  cam.position.set(-W / 2 + BEZEL / 2 + 0.5, 0, D / 2 + 0.25);
  tablet.add(cam);

  // screen: a rounded plane with a canvas texture, unlit so colours stay true
  const screenGeo = new THREE.ShapeGeometry(rounded(SW, SH, SR), 16);
  const uv = screenGeo.attributes.uv, pos = screenGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / SW + .5, pos.getY(i) / SH + .5);
  // Drawing space is 1600 × DH (the screen's shape). The drawn stand-ins were made in 1600 × 1000
  // (16:10); they are scaled to cover the taller screen and cropped at the sides, like the SVG
  // stand-ins' "slice". Screenshots fill the whole space.
  const DH = 1600 / SA, SL = DH / 1000, OX = -(1600 * SL - 1600) / 2;
  const standIn = c => { c.save(); c.translate(OX, 0); c.scale(SL, SL); };
  // Two layers share the screen. Each holds one finished picture (see SCENES); the upper one fades or
  // wipes in over the lower. Pictures are painted once, ahead of time, so nothing is painted or sent
  // to the graphics card while the story moves.
  const CW = innerWidth <= 860 ? 1024 : weak || coarse || innerWidth * ratioFor(innerWidth, innerHeight) < 2100 ? 1536 : 2048, CH = Math.round(CW / SA), K = CW / 1600;
  const layers = [0, 1].map(() => {
    const c = document.createElement('canvas'); c.width = CW; c.height = CH;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
    tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const x = { value: 1 }, y = { value: 0 }; // what shows: left of x, above y (0 to 1)
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true });
    mat.onBeforeCompile = sh => { sh.uniforms.wipeX = x; sh.uniforms.wipeY = y;
      sh.fragmentShader = 'uniform float wipeX, wipeY;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'if (vMapUv.y < wipeY || vMapUv.x > wipeX) discard;\n#include <map_fragment>'); };
    const mesh = new THREE.Mesh(screenGeo, mat); mesh.visible = false; tablet.add(mesh);
    return { c, g: c.getContext('2d'), tex, mat, mesh, x, y, at: -1 };
  });
  const screen = new THREE.Mesh(screenGeo, new THREE.MeshBasicMaterial({ visible: false })); // where the mouse meets the glass
  screen.position.z = D / 2 + 0.25;
  tablet.add(screen);
  // (no extra glass layer over the screen: on dark pages its reflection showed as a light band,
  // and it fought the turning page for depth)

  /* ---------- The turning page ---------- */
  const SEG = 48, ROWS = 14, PW = SW / 2;
  const leafGeo = new THREE.PlaneGeometry(PW, SH, SEG, ROWS);
  leafGeo.translate(PW / 2, 0, 0);
  const flatX = Float32Array.from({ length: leafGeo.attributes.position.count }, (_, i) => leafGeo.attributes.position.getX(i));
  leafGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(leafGeo.attributes.position.count * 3).fill(1), 3));
  const pageCanvas = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * DH / 800); return c; };
  const frontC = pageCanvas(), backC = pageCanvas();
  const frontTex = new THREE.CanvasTexture(frontC), backTex = new THREE.CanvasTexture(backC);
  [frontTex, backTex].forEach(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; });
  backTex.wrapS = THREE.RepeatWrapping; backTex.repeat.x = -1; backTex.offset.x = 1; // read the back the right way round
  const leafMat = (map, side) => new THREE.MeshBasicMaterial({ map, side, vertexColors: true, toneMapped: false, transparent: true });
  const leafFront = new THREE.Mesh(leafGeo, leafMat(frontTex, THREE.FrontSide));
  const leafBack = new THREE.Mesh(leafGeo, leafMat(backTex, THREE.BackSide));
  const leaf = new THREE.Group();
  leaf.add(leafFront, leafBack);
  leaf.position.z = D / 2 + 0.8; // clear of the screen so the two never fight for depth
  tablet.add(leaf);

  // bend the page: it turns about the spine and its free edge trails behind, like paper
  // corner: 1 = the bottom corner lifts first and the page peels over on the slant, with a deeper
  // roll (the book chapter); 0 = the whole edge turns together
  const rowOf = Float32Array.from({ length: leafGeo.attributes.position.count }, (_, i) => .5 - leafGeo.attributes.position.getY(i) / SH); // 0 top .. 1 bottom
  function bendLeaf(t, corner = 0) {
    const P = leafGeo.attributes.position, C = leafGeo.attributes.color;
    const step = PW / SEG, lift = Math.sin(Math.PI * t), rows = {};
    const row = r => {
      const key = Math.round(r * ROWS);
      if (rows[key]) return rows[key];
      const tr = clamp(t + corner * .2 * (r - .5) * lift), s0 = Math.sin(Math.PI * tr);
      const base = Math.PI * tr, curl = (1.05 + corner * .85) * s0, pw = corner ? 1.7 : 1.35;
      const xs = [0], zs = [0], ang = [base];
      for (let k = 1; k <= SEG; k++) {
        const a = base - curl * Math.pow((k - .5) / SEG, pw);
        xs[k] = xs[k - 1] + Math.cos(a) * step;
        zs[k] = Math.max(0, zs[k - 1] + Math.sin(a) * step);
        ang[k] = a;
      }
      return (rows[key] = { xs, zs, ang });
    };
    for (let i = 0; i < P.count; i++) {
      const k = Math.round(flatX[i] / step), R = row(rowOf[i]);
      P.setX(i, R.xs[k]); P.setZ(i, R.zs[k]);
      const shade = 1 - 0.32 * Math.abs(Math.sin(R.ang[k])) * (t > 0 && t < 1 ? 1 : 0);
      C.setXYZ(i, shade, shade, shade);
    }
    P.needsUpdate = true; C.needsUpdate = true;
    leafGeo.computeBoundingSphere();
  }
  // the soft shadow the lifted page throws on the pages under it
  const castTex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 1; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 128, 0);
    gr.addColorStop(0, 'rgba(0,0,0,.62)'); gr.addColorStop(.35, 'rgba(0,0,0,.26)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 1); return new THREE.CanvasTexture(c); })();
  const castMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, SH), new THREE.MeshBasicMaterial({ map: castTex, transparent: true, depthWrite: false, toneMapped: false }));
  castMesh.geometry.translate(.5, 0, 0); castMesh.position.z = D / 2 + .5; castMesh.visible = false; tablet.add(castMesh);
  function cast(t, o) {
    const k = Math.sin(Math.PI * t) * o;
    castMesh.visible = k > .01; if (!castMesh.visible) return;
    castMesh.material.opacity = .6 * k;
    castMesh.scale.x = PW * (t < .5 ? .35 + .6 * (1 - t) : .3); // on the page being uncovered
  }

  /* ---------- The stylus that writes the first page ---------- */
  const stylus = new THREE.Group();
  {
    const metal = new THREE.MeshStandardMaterial({ color: 0x2a2e34, metalness: .85, roughness: .32, envMap: envTex });
    const tipM = new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: .5, envMap: envTex, envMapIntensity: .4 });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(5.6, 30, 32), tipM);
    cone.rotation.x = Math.PI; cone.position.y = 15;               // the point sits at the group's origin
    const body = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 230, 32), metal); body.position.y = 30 + 115;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(5.75, 5.75, 10, 32), new THREE.MeshStandardMaterial({ color: 0x0088b0, metalness: .6, roughness: .3, envMap: envTex }));
    band.position.y = 210; band.name = 'band';
    const cap = new THREE.Mesh(new THREE.SphereGeometry(5.6, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), metal); cap.position.y = 260;
    stylus.add(cone, body, band, cap);
    stylus.rotation.set(THREE.MathUtils.degToRad(58), 0, THREE.MathUtils.degToRad(-28), 'ZYX'); // leans back and to the right, like a hand holds it
    stylus.visible = false;
    tablet.add(stylus);
  }
  let stylusLift = 0;

  /* ---------- Your own ink on the tablet ---------- */
  const userC = document.createElement('canvas'); userC.width = 1600; userC.height = Math.round(DH);
  const userCtx = userC.getContext('2d');
  const userPen = window.NotationInk ? new NotationInk.Pen(userCtx, { base: 5.5, color: () => rgba(lastC.ink || [27, 31, 36, 1]) }) : null;
  let G = { night: 0, paper: 0 }; // js/story.js: timed switches
  let lastC = {};

  /* ---------- Drawing helpers ---------- */
  const rgba = (c, a = 1) => c ? `rgba(${c[0]},${c[1]},${c[2]},${(c[3] ?? 1) * a})` : '#000';
  const col = (v, C) => typeof v === 'string' && v.startsWith('var(--') ? rgba(C[v.slice(6, -1)]) : v;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const textLines = (c, arr, x, y0, C, size = 26, gap = 48) => {
    c.font = `400 ${size}px "Source Serif 4"`; c.fillStyle = rgba(C.ink, .86);
    arr.forEach((t, i) => t && c.fillText(t, x, y0 + i * gap));
  };
  const imgs = {};
  // a screenshot is unpacked once, away from the frame, at the size the screen texture needs:
  // unpacking a 2400-wide picture in the middle of a scroll was the longest hitch on the page
  const img = src => {
    if (!src) return null;
    if (!imgs[src]) {
      const e = imgs[src] = { pic: null }, i = new Image();
      const done = pic => { pic.naturalWidth || Object.assign(pic, { naturalWidth: pic.width, naturalHeight: pic.height }); e.pic = pic; forget(); };
      i.onload = () => { if (!window.createImageBitmap) return done(i);
        const w = Math.min(CW, i.naturalWidth); createImageBitmap(i, { resizeWidth: w, resizeHeight: Math.round(w * i.naturalHeight / i.naturalWidth), resizeQuality: 'high' }).then(done, () => done(i)); };
      i.src = src;
    }
    return imgs[src].pic;
  };
  const cover = (c, im, x = 0, y = 0, w = 1600, h = DH) => im && c.drawImage(im, x, y, w, h);

  /* ---------- Screen content ---------- */
  const T = S.texts;
  // where the stylus tip is on the screen (1600 × DH space) and whether it is touching
  const tip = { x: 140, y: 170, down: false };
  const W8 = () => S.WRITE;
  const folio = (c, C, n, x) => { c.font = '400 20px "Source Serif 4"'; c.fillStyle = rgba(C.ink, .5); c.fillText(n, x, 930); };
  const hand = (c, t, x, y, size, color, rot = 0) => { c.save(); c.translate(x, y); c.rotate(rot); c.font = `600 ${size}px Caveat`; c.fillStyle = color; c.fillText(t, 0, 0); c.restore(); };
  const ink = (c, d, color, w) => { c.save(); c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(new Path2D(d)); c.restore(); };
  // page 45: a book you have made your own, with a highlight and notes in the margin
  function drawOwn(c, C) {
    const red = '#D9483B', blue = '#2B5FC4';
    c.fillStyle = 'rgba(255,214,92,.62)';
    c.font = '400 26px "Source Serif 4"';
    [[345, T.ownText[5]], [393, 'does the work, never the heat by itself.']].forEach(([y, t]) => { rr(c, 104, y, c.measureText(t).width + 12, 36, 7); c.fill(); });
    textLines(c, T.ownText, 110, 130, C);
    ink(c, 'M112 236 C 200 246, 330 232, 556 240', blue, 4);
    ink(c, 'M88 508 C 66 512, 66 560, 88 566', red, 4);
    hand(c, 'the DIFFERENCE does it!', 330, 474, 44, red, -.045);
    ink(c, 'M322 462 C 296 456, 284 446, 280 436 M280 436 l-3 14 M280 436 l13 7', red, 4);
    hand(c, 'me = tiny steam engine :)', 150, 652, 46, blue, -.02);
    ink(c, 'M604 700 l9 22 24 2 -18 16 6 24 -21 -13 -21 13 6 -24 -18 -16 24 -2 Z', '#E9A51B', 4.5);
    hand(c, 'read again before Friday', 236, 744, 38, '#7A45B8', .015);
    ink(c, 'M236 758 C 320 768, 440 752, 566 762', '#7A45B8', 3);
    folio(c, C, '45', 110);
  }
  // the plate on page 46: heat falls from the boiler to the river, and some of it leaves as motion
  function drawPlate(g, C) {
    g.save(); g.translate(-800, 0);
    const hot = g.createLinearGradient(0, 150, 0, 640); hot.addColorStop(0, '#E8623C'); hot.addColorStop(.5, '#D98A6A'); hot.addColorStop(1, '#3F78C9');
    g.fillStyle = 'rgba(232,98,60,.16)'; rr(g, 960, 110, 420, 92, 20); g.fill();
    g.fillStyle = 'rgba(63,120,201,.16)'; rr(g, 960, 612, 420, 92, 20); g.fill();
    g.fillStyle = hot; g.fill(new Path2D('M1100 202 H1240 V330 C1240 392 1300 398 1392 398 V368 L1456 420 L1392 472 V442 C1290 442 1214 446 1206 510 V552 H1236 L1170 604 L1104 552 H1134 V430 C1134 380 1100 372 1100 330 Z'));
    g.fillStyle = rgba(C.paper); g.beginPath(); g.arc(1170, 388, 60, 0, 7); g.fill();
    g.strokeStyle = rgba(C.ink, .75); g.lineWidth = 4; g.beginPath(); g.arc(1170, 388, 60, 0, 7); g.stroke();
    g.textAlign = 'center'; g.fillStyle = rgba(C.ink);
    g.font = '600 30px "Source Serif 4"'; g.fillText('The boiler', 1170, 166); g.fillText('The river', 1170, 668);
    g.font = '400 24px "Source Serif 4"'; g.fillText('engine', 1170, 396); g.textAlign = 'left'; g.fillText('motion', 1386, 348);
    hand(g, 'HOT', 1398, 172, 44, '#D9483B', -.05); hand(g, 'cold', 1398, 676, 44, '#2B5FC4', -.05);
    textLines(g, T.plateText, 890, 800, C); folio(g, C, '46', 1440);
    g.restore();
  }
  const chapter = (g, C, over, title) => {
    g.font = '400 20px "Source Serif 4"'; g.fillStyle = rgba(C.acc); g.letterSpacing = '3px'; g.fillText(over, 110, 120); g.letterSpacing = '0px';
    g.font = '600 54px "Source Serif 4"'; g.fillStyle = rgba(C.ink); g.fillText(title, 110, 190);
  };
  // One page of the book, filling 800 × DH. Real pages (js/screens.js: read, then book) are used when given.
  const REAL = { 41: ['read', 'start', 0], 42: ['read', 'start', 1], 43: ['read', 'end', 0], 44: ['read', 'end', 1], 45: ['book', 'end', 0], 46: ['book', 'end', 1] };
  function drawPage(g, n, C, notes) {
    g.save(); g.beginPath(); g.rect(0, 0, 800, DH); g.clip();
    g.fillStyle = rgba(C.paper); g.fillRect(0, 0, 800, DH);
    const [part, when, side] = REAL[n], pic = img(shotsNow[part] && shotsNow[part][when]);
    if (pic) { g.drawImage(pic, side * pic.naturalWidth / 2, 0, pic.naturalWidth / 2, pic.naturalHeight, 0, 0, 800, DH); g.restore(); return; }
    g.translate(-(800 * SL - 800) / 2, 0); g.scale(SL, SL);
    if (n === 41) {
      chapter(g, C, 'CHAPTER THREE', 'Heat and order');
      if (notes) { g.fillStyle = rgba(C.hl); rr(g, 104, 362, 356, 40, 6); g.fill(); }
      textLines(g, T.leftText, 110, 290, C); folio(g, C, '41', 110);
      if (notes) { ink(g, 'M470 380 C 560 360, 600 300, 640 250', rgba(C.acc), 4); g.font = '500 46px Caveat'; g.fillStyle = rgba(C.acc); g.fillText('lecture 7!', 560, 228); }
    }
    if (n === 42) { textLines(g, T.rightText, 90, 130, C); folio(g, C, '42', 680); }
    if (n === 43) { chapter(g, C, 'CHAPTER FOUR', 'The engine'); textLines(g, T.nextText, 110, 290, C); folio(g, C, '43', 110); }
    if (n === 44) { textLines(g, T.underText, 90, 130, C); folio(g, C, '44', 680); }
    if (n === 45) drawOwn(g, C);
    if (n === 46) drawPlate(g, C);
    g.restore();
  }
  const spread = (a, b, theme, notes) => g => {
    const C = themes[theme];
    drawPage(g, a, C, notes); g.save(); g.translate(800, 0); drawPage(g, b, C); g.restore();
    g.strokeStyle = rgba(C.ink, .08); g.lineWidth = 2; g.beginPath(); g.moveTo(800, 40); g.lineTo(800, DH - 40); g.stroke();
  };
  const shot = (part, when) => g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 1600, DH); cover(g, img(shotsNow[part] && shotsNow[part][when])); };

  /* ---------- The pictures on the screen, in order ----------
     from: where in the story (p) each is fully there. in: how it arrives over the one before:
     'down' and 'across' follow the scroll from `starts`, 'fade' takes its own time, 'cut' is a swap
     nobody sees (the turning page covers it). leaf: the page that turns meanwhile. */
  const SCENES = [
    { from: -9, in: 'cut', draw: shot('write', 'start') },
    { from: .8, in: 'down', starts: .05, draw: g => { shot('write', 'end')(g); g.drawImage(userC, 0, 0, 1600, DH); } },
    { from: 2.07, in: 'fade', draw: spread(41, 42, 'night') },
    { from: 2.5, in: 'across', starts: 2.25, draw: spread(41, 42, 'night', true) },
    { from: 2.55, in: 'cut', draw: spread(41, 44, 'night', true), leaf: 0 },
    { from: 2.92, in: 'cut', draw: spread(43, 44, 'night') },
    { from: 4.05, in: 'fade', draw: spread(43, 44, 'paper') },
    { from: 4.3, in: 'cut', draw: spread(43, 46, 'paper'), leaf: 1 },
    { from: 4.74, in: 'cut', draw: spread(45, 46, 'paper') },
    { from: 5.05, in: 'fade', draw: shot('library', 'start') },
    { from: 6.4, in: 'fade', draw: shot('private', 'start') },
  ];
  const LEAVES = [{ front: 42, back: 43, theme: 'night', a: 2.55, b: 2.92, corner: 0 }, { front: 44, back: 45, theme: 'paper', a: 4.3, b: 4.74, corner: 1 }];
  const FADE_MS = 380;
  let themes = {}, shotsNow = window.NOTATION_SCREENS || {}, now = -1, low = layers[0], fadeFrom = 0, ahead = 0, going = 1, leafNow = -1;
  function paint(l, i) {
    l.at = i; l.g.setTransform(K, 0, 0, K, 0, 0); l.g.globalAlpha = 1; SCENES[i].draw(l.g);
    l.tex.needsUpdate = true; renderer.initTexture(l.tex); // sent to the graphics card now, not when it is first seen
  }
  const other = l => layers[0] === l ? layers[1] : layers[0];
  function paintLeaf(k) {
    if (leafNow === k) return; leafNow = k; bent = -1;
    for (const [c, tex, n] of [[frontC, frontTex, LEAVES[k].front], [backC, backTex, LEAVES[k].back]]) {
      const x = c.getContext('2d'); x.setTransform(c.width / 800, 0, 0, c.height / DH, 0, 0);
      drawPage(x, n, themes[LEAVES[k].theme]); tex.needsUpdate = true; renderer.initTexture(tex);
    }
  }
  // a picture or a font has arrived: paint again what used it
  function forget() { layers.forEach(l => { l.at = -1; }); leafNow = -1; now = -1; S.refresh(); }
  // the next picture is painted in the pause after one has settled, one job at a time
  function prepare() {
    clearTimeout(ahead);
    ahead = setTimeout(() => {
      if (fadeFrom || now < 0) return;
      const n = now + going, k = now >= 2 && now <= 4 ? 0 : now >= 5 && now <= 8 ? 1 : -1;
      if (SCENES[n] && other(low).at !== n && !other(low).mesh.visible) { paint(other(low), n); prepare(); }
      else if (k >= 0 && leafNow !== k) paintLeaf(k);
    }, 40);
  }
  function screenAt(p) {
    let i = 0; while (i < SCENES.length - 1 && p >= SCENES[i + 1].from) i++;
    if (i !== now) {
      const first = now < 0, was = now; going = i >= was ? 1 : -1;
      const a = Math.min(i, was), b = Math.max(i, was), fade = !first && SCENES.slice(a + 1, b + 1).some(s => s.in === 'fade');
      let up = other(low); fadeFrom = 0;
      if (low.at === i) up = low; else if (up.at !== i) paint(up, i);
      if (fade && up !== low) fadeFrom = performance.now(); else low = up;
      now = i; prepare();
    }
    const up = other(low);
    let show = false; up.x.value = 1; up.y.value = 0; up.mat.opacity = 1;
    if (fadeFrom) {
      const t = (performance.now() - fadeFrom) / FADE_MS;
      if (t >= 1) { low = up; fadeFrom = 0; prepare(); requestAnimationFrame(() => S.refresh()); show = null; }
      else { show = true; up.mat.opacity = t * t * (3 - 2 * t); requestAnimationFrame(() => S.refresh()); }
    }
    const n = SCENES[i + 1];
    if (!fadeFrom && show === false && n && n.starts != null && p > n.starts) {
      const k = seg(p, n.starts, n.from); if (up.at !== i + 1) paint(up, i + 1);
      show = true;
      if (n.in === 'down') { const top = (shotsNow.write.page || 0) * DH; up.y.value = 1 - (top + (DH - top) * k) / DH; } else up.x.value = .04 + .47 * k;
    }
    for (const l of layers) {
      const top = l !== low; l.mesh.visible = !top || show === true; l.mesh.renderOrder = top ? 2 : 1; l.mesh.position.z = D / 2 + (top ? .3 : .25);
      if (!top) { l.mat.opacity = 1; l.x.value = 1; l.y.value = 0; }
    }
    // the turning page
    const k = SCENES[i].leaf; leaf.visible = k != null;
    if (k != null) {
      paintLeaf(k); const L = LEAVES[k], t = ease(seg(p, L.a, L.b));
      if (t !== bent) { bent = t; bendLeaf(t, L.corner); }
      cast(t, 1);
    } else castMesh.visible = false;
  }

  /* ---------- "Saved on this tablet" slides up from the foot of the screen ---------- */
  const toastC = document.createElement('canvas'); toastC.width = 640; toastC.height = 160;
  const toastTex = new THREE.CanvasTexture(toastC); toastTex.colorSpace = THREE.SRGBColorSpace;
  const toastMesh = new THREE.Mesh(new THREE.PlaneGeometry(640 / 1600 * SW, 160 / 1600 * SW), new THREE.MeshBasicMaterial({ map: toastTex, transparent: true, depthWrite: false, toneMapped: false }));
  toastMesh.renderOrder = 3; toastMesh.visible = false; tablet.add(toastMesh);
  let toastFor = null;
  function toastAt(p, C, theme) {
    const t = ease(seg(p, 5.55, 5.75)); toastMesh.visible = t > 0; if (!t) return;
    if (toastFor !== theme) {
      toastFor = theme; const g = toastC.getContext('2d'), label = 'Saved on this tablet';
      g.clearRect(0, 0, 640, 160); g.font = '600 30px "Source Sans 3"';
      const w = g.measureText(label).width + 110, x = 320 - w / 2, y = 80;
      g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 30; g.shadowOffsetY = 8;
      g.fillStyle = rgba(C.bg, .96); rr(g, x, y - 38, w, 76, 38); g.fill(); g.shadowColor = 'transparent';
      g.strokeStyle = rgba(C.acc); g.lineWidth = 4; g.lineCap = g.lineJoin = 'round';
      g.beginPath(); g.moveTo(x + 34, y); g.lineTo(x + 44, y + 10); g.lineTo(x + 62, y - 12); g.stroke();
      g.fillStyle = rgba(C.text); g.fillText(label, x + 80, y + 10); toastTex.needsUpdate = true;
    }
    toastMesh.material.opacity = t;
    toastMesh.position.set(0, (.5 - (DH - 68 - 84 * t) / DH) * SH, D / 2 + .6);
  }

  /* ---------- Theme for the body ---------- */
  const silver = new THREE.Color(0xc3cad2), graphite = new THREE.Color(0x3b4048), champagne = new THREE.Color(0xcdb894);
  const glassC = new THREE.Color();
  function tint(p, C) {
    const n = G.night, pp = G.paper;
    metalMat.color.copy(silver).lerp(graphite, n).lerp(champagne, pp);
    glassC.setRGB(C.bezel[0] / 255, C.bezel[1] / 255, C.bezel[2] / 255, THREE.SRGBColorSpace);
    glassMat.color.copy(glassC);
  }

  /* ---------- The stylus follows the writing ---------- */
  const shown = { x: 140, y: 170 };
  function placeStylus(p) {
    const inn = ease(seg(p, -.25, .03)), out = ease(seg(p, .835, .885));
    stylus.visible = inn > 0 && out < 1 && !S.reduce.matches;
    if (!stylus.visible) return;
    const f = tip.down ? 1 : .35; // touching: exactly on the line; between strokes: glides to the next
    shown.x += (tip.x - shown.x) * f; shown.y += (tip.y - shown.y) * f;
    const liftTo = tip.down ? 0 : 20;
    stylusLift += (liftTo - stylusLift) * .5;
    const lx = (shown.x / 1600 - .5) * SW, ly = (.5 - shown.y / DH) * SH;
    stylus.position.set(lx + (1 - inn) * 260 + out * 320, ly + (1 - inn) * 200 + out * 260, D / 2 + .6 + stylusLift + (1 - inn) * 320 + out * 380);
    // keep gliding only while it has somewhere to go (no endless redraws when scrolling stops)
    if (Math.abs(tip.x - shown.x) > .5 || Math.abs(tip.y - shown.y) > .5 || Math.abs(liftTo - stylusLift) > .5) requestAnimationFrame(() => S.refresh());
  }

  /* ---------- Write on the tablet yourself (mouse or pen) ---------- */
  let lastP = -9, drawing = false;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), stageEl = document.querySelector('.stage');
  const canWrite = () => lastP > .84 && lastP < 1.02 && userPen;
  const hit = e => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObject(screen, false)[0];
    return h && h.uv ? [h.uv.x * 1600, (1 - h.uv.y) * DH] : null;
  };
  const redraw = () => { const l = layers.find(l => l.at === 1); if (l) paint(l, 1); S.refresh(); };
  addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.button > 0 || !canWrite()) return;
    const h = hit(e); if (!h) return;
    drawing = true; userPen.down(h[0], h[1], e.pressure || .5, e.timeStamp);
    e.preventDefault(); redraw();
  });
  addEventListener('pointermove', e => {
    const over = !drawing && e.pointerType !== 'touch' && canWrite() && !!hit(e);
    stageEl.classList.toggle('writable-tab', over || drawing);
    if (!drawing) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const ev of (evs.length ? evs : [e])) { const h = hit(ev); if (h) userPen.move(h[0], h[1], ev.pressure || .5, ev.timeStamp); }
    redraw();
  });
  addEventListener('pointerup', () => { if (drawing) { drawing = false; userPen.up(); redraw(); } });

  /* ---------- Update from the story ---------- */
  let size = '', bent = -1;
  // fetch every chapter's picture soon after the page settles, before the reader gets there
  const early = () => Object.values(window.NOTATION_SCREENS || {}).forEach(o => ['start', 'end'].forEach(k => o && typeof o[k] === 'string' && img(o[k])));
  setTimeout(() => window.requestIdleCallback ? requestIdleCallback(early, { timeout: 2000 }) : early(), 1200);
  /* ---------- Keep it smooth ----------
     Frame times are watched while the story moves. Slow frames lower the 3D picture's sharpness in
     two steps; if it still can't keep up, the tablet is drawn without 3D and the story carries on. */
  let lastAt = 0, times = [], before = 0, settled = false;
  function watch() {
    if (settled) return;
    const now = performance.now(), d = now - lastAt; lastAt = now;
    if (d > 250) { times = []; return; } // a pause, not a slow frame
    times.push(d);
    if (times.length < 24) return;
    const avg = times.slice(4).sort((a, b) => a - b).slice(0, 16).reduce((a, b) => a + b, 0) / 16; // leaves out the odd hitch
    times = [];
    if (avg < 21) return;
    if (avg > 48) { settled = true; return lite(); } // far too slow: don't make the visitor sit through the steps
    if (quality > .55) {
      // no quicker after a step down, and still watchable: the device itself holds the pace (low power mode)
      if (before && avg > before * .93 && avg < 40) { quality = 1; settled = true; size = ''; return; }
      before = avg; quality = quality > .8 ? .75 : .55; size = ''; return;
    }
    settled = true;
    if (avg > 40) lite();
  }
  function lite() {
    try { sessionStorage.setItem('notation-lite', '1'); } catch (e) {}
    window.Tablet3D = null; canvas.remove(); renderer.dispose();
    document.documentElement.classList.remove('gl3d'); document.documentElement.classList.add('lite');
    S.lite(); requestAnimationFrame(() => S.refresh());
  }
  // the graphics card can take the picture away (a sleeping laptop, a busy phone): carry on without it
  canvas.addEventListener('webglcontextlost', () => { settled = true; if (window.Tablet3D) lite(); });
  window.Tablet3D = {
    // one page as a picture (tools/book_pages.mjs saves two for the version without 3D)
    page: n => { const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * DH / 800); const x = c.getContext('2d'); x.scale(1024 / 800, 1024 / 800); drawPage(x, n, themes.paper); return c.toDataURL('image/webp', .86); },
    update(st) {
      watch(); if (!window.Tablet3D) return;
      const { p, q, colors: C, vw, vh, shots } = st; G = st.gates; themes = st.themes; shotsNow = shots;
      if (!C.paper) return;
      lastC = C; lastP = p;
      const sz = vw + 'x' + vh;
      if (sz !== size) {
        size = sz;
        renderer.setPixelRatio(ratioFor(vw, vh));
        renderer.setSize(vw, vh, false);
        canvas.style.width = vw + 'px'; canvas.style.height = vh + 'px';
        camera.aspect = vw / vh;
        const dist = (vh / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
        camera.position.set(0, 0, dist);
        // a tight depth range around the tablet keeps depth precision fine, so the screen,
        // the page and the body's glass never flicker against each other
        camera.near = Math.max(10, dist - 1400);
        camera.far = dist + 1400;
        camera.updateProjectionMatrix();
      }
      // pose: same numbers as the CSS tablet (px, degrees), converted to y-up
      tablet.position.set(q.x, -q.y, 0);
      tablet.rotation.set(THREE.MathUtils.degToRad(-q.rx), THREE.MathUtils.degToRad(q.ry), THREE.MathUtils.degToRad(-q.rz), 'XYZ');
      tablet.scale.setScalar(q.s);
      tint(p, C);

      screenAt(p);
      toastAt(p, C, st.theme);
      { // where the pen is
        const k = seg(p, .05, .8), top = ((shots.write || {}).page || 0) * DH, r = k * 9;
        tip.down = k > 0 && k < 1; tip.x = 120 + 1360 * (r % 1); tip.y = top + (DH - top) * k;
      }
      placeStylus(p);
      renderer.render(scene, camera);
    },
  };
  document.documentElement.classList.add('gl3d');
  const fontsReady = document.fonts ? Promise.all(['500 40px Caveat', '400 26px "Source Serif 4"', '600 26px "Source Serif 4"', '400 20px "Source Sans 3"', '600 20px "Source Sans 3"'].map(f => document.fonts.load(f))) : Promise.resolve();
  fontsReady.then(() => { toastFor = null; forget(); });
  S.refresh();
  S.reduce.addEventListener && S.reduce.addEventListener('change', () => location.reload());
}
