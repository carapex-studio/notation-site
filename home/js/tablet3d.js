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
  // its picture is no finer than the window can show: a quarter of the memory on ordinary laptops and phones
  const CW = weak || innerWidth * ratioFor(innerWidth, innerHeight) < 2100 ? 1536 : 2048, CH = Math.round(CW / SA), K = CW / 1600;
  const scr = document.createElement('canvas'); scr.width = CW; scr.height = CH;
  const g = scr.getContext('2d');
  const screenTex = new THREE.CanvasTexture(scr);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const screen = new THREE.Mesh(screenGeo, new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  screen.position.z = D / 2 + 0.25;
  tablet.add(screen);
  // The written page appears from the top down. Both pictures are on the graphics card already and
  // only the edge between them moves: nothing is redrawn or sent to the card while the pen writes.
  const edgeAt = { value: 1 }, writtenMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  writtenMat.onBeforeCompile = sh => { sh.uniforms.edgeAt = edgeAt;
    sh.fragmentShader = 'uniform float edgeAt;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'if (vMapUv.y < edgeAt) discard;\n#include <map_fragment>'); };
  const written = new THREE.Mesh(screenGeo, writtenMat);
  written.position.z = D / 2 + 0.3; written.renderOrder = 1; written.visible = false; tablet.add(written);
  function reveal(p, en) {
    if (!writtenMat.map) { if (!en) return; const c = document.createElement('canvas'); c.width = CW; c.height = CH; c.getContext('2d').drawImage(en, 0, 0, CW, CH);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = screenTex.anisotropy; t.onUpdate = () => { c.width = c.height = 1; t.onUpdate = null; };
      writtenMat.map = t; writtenMat.needsUpdate = true; }
    written.visible = p > .05 && p < .8 && !G.pdf;
  }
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
  [frontTex, backTex].forEach(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = screenTex.anisotropy; });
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
  let G = { night: 0, paper: 0, pdf: 0, lib: 0, priv: 0 }; // js/story.js: timed switches
  const userO = () => 1 - G.pdf; // your ink stays with the page until it changes
  let lastC = {};

  /* ---------- Drawing helpers ---------- */
  const rgba = (c, a = 1) => c ? `rgba(${c[0]},${c[1]},${c[2]},${(c[3] ?? 1) * a})` : '#000';
  const col = (v, C) => typeof v === 'string' && v.startsWith('var(--') ? rgba(C[v.slice(6, -1)]) : v;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const NS = 'http://www.w3.org/2000/svg';
  const probe = document.createElementNS(NS, 'svg');
  probe.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden';
  document.body.appendChild(probe);
  const pathCache = {};
  const samples = d => {
    if (pathCache[d]) return pathCache[d];
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); probe.appendChild(p);
    const L = p.getTotalLength(), pts = [];
    for (let i = 0; i <= 120; i++) { const q = p.getPointAtLength(L * i / 120); pts.push([q.x, q.y]); }
    return (pathCache[d] = pts);
  };
  function stroke(d, t, color, width, alpha = 1) {
    if (t <= 0) return;
    const pts = samples(d), n = Math.max(1, Math.round(t * (pts.length - 1)));
    g.save(); g.globalAlpha *= alpha; g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i <= n; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.stroke(); g.restore();
  }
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
      const done = pic => { pic.naturalWidth || Object.assign(pic, { naturalWidth: pic.width, naturalHeight: pic.height }); e.pic = pic; dirty = ''; leafTheme = ''; S.refresh(); };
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
  function drawNotes(C, w, shots, calm, userO) {
    g.fillStyle = rgba(C.paper); g.fillRect(0, 0, 1600, DH);
    const st = img(shots.write && shots.write.start), en = img(shots.write && shots.write.end);
    if (st) {
      cover(g, st);
      // the written page shows from the top down as the stylus works its way along the lines
      const k = seg(w, .05, .8), top = (shots.write.page || 0) * DH, edge = top + (DH - top) * k;
      edgeAt.value = 1 - edge / DH;
      if (en && k >= 1) cover(g, en); // finished: part of the picture, under the visitor's own ink
      const rows = 9, r = k * rows;
      tip.down = k > 0 && k < 1; tip.x = 120 + 1360 * (r % 1); tip.y = edge;
      if (userO > 0) { g.save(); g.globalAlpha *= userO; g.drawImage(userC, 0, 0, 1600, DH); g.restore(); }
      return;
    }
    standIn(g);
    const WR = W8();
    let tx = null, ty = null, down = false;
    const at = (r, fx) => { const k = seg(w, r[0], r[1]); if (k > 0 && k < 1) { fx(k); down = true; } return k; };
    g.strokeStyle = rgba(C.rule); g.lineWidth = 2;
    for (let y = 214; y < 1000; y += 62) { g.beginPath(); g.moveTo(0, y); g.lineTo(1600, y); g.stroke(); }
    g.strokeStyle = rgba(C.acc2, .3 * (1 - calm * .7)); g.beginPath(); g.moveTo(96, 0); g.lineTo(96, 1000); g.stroke();
    const hl = at(WR.hl, k => { tx = 196 + 300 * k; ty = 612; });
    if (hl) { g.fillStyle = rgba(C.hl, .85); rr(g, 196, 566, 300 * hl, 66, 10); g.fill(); }
    g.fillStyle = rgba(C.ink);
    T.noteLines.forEach(([t, x, y, s, wt], i) => {
      g.font = `${wt || 500} ${s}px Caveat`;
      const tw = g.measureText(t).width;
      const k = at(WR.line(i), k => { tx = x + tw * k; ty = y - s * .28; });
      if (!k) return;
      g.save(); g.beginPath(); g.rect(x - 12, y - s, 12 + tw * k + (k >= 1 ? 40 : 0), s * 1.45); g.clip();
      g.fillText(t, x, y); g.restore();
    });
    const pt = (d, k, ox = 0, oy = 0) => { const P = samples(d), q = P[Math.round(k * (P.length - 1))]; tx = q[0] + ox; ty = q[1] + oy; };
    const UL = 'M184 650 C 270 704, 440 702, 530 636', AX = 'M0 0 V 300 H 450', CV = 'M4 290 C 90 280, 150 140, 230 80 S 370 34, 440 26';
    stroke(UL, at(WR.ul, k => pt(UL, k)), rgba(C.acc), 5.5);
    g.save(); g.translate(1010, 470);
    stroke(AX, at(WR.ax, k => pt(AX, k, 1010, 470)), rgba(C.ink), 4, .55);
    stroke(CV, at(WR.cv, k => pt(CV, k, 1010, 470)), rgba(C.ink), 6);
    g.font = '500 44px Caveat'; g.fillStyle = rgba(C.acc, at(WR.cl, k => { tx = 1330 + 70 * k; ty = 548; })); g.fillText('S(t)', 320, 88);
    g.font = '500 36px Caveat'; g.fillStyle = rgba(C.ink, at(WR.tl, k => { tx = 1400 + 60 * k; ty = 804; })); g.fillText('time', 390, 344);
    g.restore();
    if (tx != null) { tip.x = OX + tx * SL; tip.y = ty * SL; }
    tip.down = down;
    // your own writing, on top of the page (it is kept in screen space)
    if (userO > 0) { g.save(); g.globalAlpha *= userO; g.drawImage(userC, -OX / SL, 0, 1600 / SL, DH / SL); g.restore(); }
    // a soft shadow where the stylus hovers over the glass
    if (stylus.visible) {
      const lift = stylusLift;
      const away = 1 - ease(seg(lastP, .835, .885)), near = ease(seg(lastP, -.1, .03));
      g.save(); g.globalAlpha *= .16 * (1 - Math.min(1, lift / 40)) * away * near;
      const tx = (tip.x - OX) / SL, ty = tip.y / SL;
      const gr = g.createLinearGradient(tx, ty, tx - 150, ty + 210);
      gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.strokeStyle = gr; g.lineWidth = 16; g.lineCap = 'round';
      g.beginPath(); g.moveTo(tx - 6 - lift * .6, ty + 10 + lift * .8); g.lineTo(tx - 150, ty + 210); g.stroke(); g.restore();
    }
    // toolbar: steps aside when the page goes calm
    if (calm >= 1) { g.restore(); return; }
    g.save(); g.globalAlpha *= 1 - calm; g.translate(560, 34 - 26 * calm);
    g.fillStyle = rgba(C.ink, .06); rr(g, 0, 0, 480, 66, 33); g.fill();
    [[46, C.ink], [96, C.acc], [142, C.acc2]].forEach(([x, c]) => { g.fillStyle = rgba(c); g.beginPath(); g.arc(x, 33, 14, 0, 7); g.fill(); });
    g.strokeStyle = rgba(C.acc); g.lineWidth = 3; g.beginPath(); g.arc(46, 33, 20, 0, 7); g.stroke();
    g.fillStyle = rgba(C.ink, .2); g.fillRect(186, 22, 2, 22);
    g.fillStyle = rgba(C.ink, .7); g.beginPath(); g.moveTo(222, 46); g.lineTo(246, 20); g.lineTo(255, 29); g.lineTo(231, 55); g.lineTo(222, 55); g.closePath(); g.fill();
    g.fillStyle = rgba(C.hl); rr(g, 282, 21, 36, 24, 5); g.fill();
    g.strokeStyle = rgba(C.ink, .6); g.setLineDash([6, 5]); g.beginPath(); g.ellipse(362, 33, 16, 12, 0, 0, 7); g.stroke(); g.setLineDash([]);
    g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(410, 22); g.lineTo(442, 22); g.moveTo(410, 33); g.lineTo(442, 33); g.moveTo(410, 44); g.lineTo(430, 44); g.stroke();
    g.restore();
    g.restore();
  }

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
  // pages 43 and 46: what lies either side while page 44 turns
  function drawSpreadTwo(C, shots) {
    const st = img(shots.book && shots.book.start), en = img(shots.book && shots.book.end);
    if (st) { // real pages: the left of the first spread, and the right of the next, which the turning page uncovers
      g.drawImage(st, 0, 0, st.naturalWidth / 2, st.naturalHeight, 0, 0, 800, DH); const r = en || st;
      g.drawImage(r, r.naturalWidth / 2, 0, r.naturalWidth / 2, r.naturalHeight, 800, 0, 800, DH); return;
    }
    standIn(g);
    g.strokeStyle = rgba(C.ink, .08); g.lineWidth = 2; g.beginPath(); g.moveTo(800, 40); g.lineTo(800, 960); g.stroke();
    g.font = '400 20px "Source Serif 4"'; g.fillStyle = rgba(C.acc); g.letterSpacing = '3px'; g.fillText('CHAPTER FOUR', 110, 120); g.letterSpacing = '0px';
    g.font = '600 54px "Source Serif 4"'; g.fillStyle = rgba(C.ink); g.fillText('The engine', 110, 190);
    textLines(g, T.nextText, 110, 290, C); folio(g, C, '43', 110);
    // the plate: heat falls from the boiler to the river, and some of it leaves as motion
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
    textLines(g, T.plateText, 890, 800, C); folio(g, C, '46', 1480);
    g.restore();
  }

  function drawPdf(C, p, shots, narrow) {
    g.fillStyle = rgba(C.paper); g.fillRect(0, 0, 1600, DH);
    const st = img(shots.read && shots.read.start), en = img(shots.read && shots.read.end);
    if (st) {
      // left half of the start spread; right half shows the next spread once the page has turned
      g.drawImage(st, 0, 0, st.naturalWidth / 2, st.naturalHeight, 0, 0, 800, DH);
      const right = en || st;
      g.drawImage(right, right.naturalWidth / 2, 0, right.naturalWidth / 2, right.naturalHeight, 800, 0, 800, DH);
      return;
    }
    if (p >= 3.9) { drawSpreadTwo(C, shots); return; }
    standIn(g);
    g.strokeStyle = rgba(C.ink, .08); g.lineWidth = 2; g.beginPath(); g.moveTo(800, 40); g.lineTo(800, 960); g.stroke();
    const hl = ease(seg(p, 2.25, 2.38));
    if (hl) { g.fillStyle = rgba(C.hl); rr(g, 104, 362, 356 * hl, 40, 6); g.fill(); }
    textLines(g, T.leftText, 110, 290, C);
    textLines(g, T.underText, 890, 130, C);
    g.font = '400 20px "Source Serif 4"'; g.fillStyle = rgba(C.acc); g.letterSpacing = '3px'; g.fillText('CHAPTER THREE', 110, 120); g.letterSpacing = '0px';
    g.font = '600 54px "Source Serif 4"'; g.fillStyle = rgba(C.ink); g.fillText('Heat and order', 110, 190);
    g.font = '400 20px "Source Serif 4"'; g.fillStyle = rgba(C.ink, .5); g.fillText('41', 110, 930); g.fillText('44', 1480, 930);
    stroke('M470 380 C 560 360, 600 300, 640 250', ease(seg(p, 2.36, 2.46)), rgba(C.acc), 4);
    g.font = '500 46px Caveat'; g.fillStyle = rgba(C.acc, seg(p, 2.42, 2.5)); g.fillText('lecture 7!', 560, 228);
    // on wide screens the dictionary and translation cards float out beside the tablet instead
    const d = 0;
    if (d) {
      g.save(); g.globalAlpha *= d; g.translate(0, (1 - d) * 16);
      g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 40; g.shadowOffsetY = 14;
      g.fillStyle = rgba(C.bg, .97); rr(g, 160, 430, 520, 190, 18); g.fill(); g.shadowColor = 'transparent';
      g.font = '600 32px "Source Serif 4"'; g.fillStyle = rgba(C.ink); g.fillText('entropy', 194, 482);
      g.font = '400 20px "Source Sans 3"'; g.fillStyle = rgba(C.ink, .55); g.fillText('noun', 326, 482);
      g.font = '400 22px "Source Sans 3"'; g.fillStyle = rgba(C.ink, .8);
      g.fillText('a measure of disorder: the number of ways', 194, 528); g.fillText('a system can be arranged unchanged.', 194, 560);
      g.fillStyle = rgba(C.acc, .15); rr(g, 194, 580, 110, 28, 14); g.fill();
      g.font = '600 17px "Source Sans 3"'; g.fillStyle = rgba(C.acc); g.fillText('Translate', 214, 600);
      g.restore();
    }
    g.restore();
  }

  function drawLibrary(C, p, shots) {
    const base = g.globalAlpha;
    g.fillStyle = rgba(C.bg); g.fillRect(0, 0, 1600, DH);
    const st = img(shots.library && shots.library.start), en = img(shots.library && shots.library.end);
    if (st) {
      cover(g, st); if (en) { g.globalAlpha = base * seg(p - 5.2, .3, .6); cover(g, en); g.globalAlpha = base; }
      const pv = img(shots.private && shots.private.start); // the last chapter: a calm page
      if (pv) { g.globalAlpha = base * G.priv; cover(g, pv); g.globalAlpha = base; }
      return;
    }
    standIn(g);
    g.fillStyle = rgba(C.surface); g.fillRect(0, 0, 360, 1000);
    g.save(); g.translate(40, 80);
    T.treeItems.forEach(([t, lvl, c], i) => {
      if (!t) return;
      const y = i * 64;
      if (t === 'Coursework') { g.fillStyle = rgba(C.acc, .12); rr(g, -14, y - 38, 300, 54, 10); g.fill(); }
      if (c) { g.fillStyle = col(c, C); g.globalAlpha = base * .8; rr(g, lvl * 22, y - 26, 26, 20, 4); g.fill(); g.globalAlpha = base; }
      g.font = `${t === 'Coursework' ? 600 : 400} 24px "Source Sans 3"`;
      g.fillStyle = rgba(C.ink, c || t === 'Home' ? 1 : .7);
      g.fillText(t, lvl * 22 + (c ? 40 : 0), y);
    });
    g.restore();
    g.font = '600 46px "Source Serif 4"'; g.fillStyle = rgba(C.ink); g.fillText('Coursework', 430, 120);
    const off = seg(p, 5.4, 5.55);
    if (off) { // Five · Yours: the internet goes away and nothing changes
      g.save(); g.globalAlpha *= off;
      g.fillStyle = rgba(C.surface); rr(g, 1300, 72, 250, 56, 28); g.fill();
      g.strokeStyle = rgba(C.ink, .7); g.lineWidth = 3.5; g.lineCap = 'round';
      [[18, 1.1], [11, 1.1], [4, 1.1]].forEach(([r]) => { g.beginPath(); g.arc(1336, 112, r, -2.4, -.75); g.stroke(); });
      g.strokeStyle = rgba(C.acc2); g.beginPath(); g.moveTo(1318, 84); g.lineTo(1354, 118); g.stroke();
      g.font = '600 22px "Source Sans 3"'; g.fillStyle = rgba(C.ink); g.fillText('Offline · all here', 1368, 108);
      g.restore();
    }
    g.font = '400 20px "Source Sans 3"'; g.fillStyle = rgba(C.ink, .55); g.fillText('8 notebooks · edited today', 430, 160);
    const o = clamp(p - 5.2, 0, 1);
    T.kinds.forEach(([title, kind, cc], i) => {
      const k = ease(seg(o, .02 + i * .045, .18 + i * .045));
      if (!k) return;
      const x = 430 + (i % 4) * 285, y = 210 + Math.floor(i / 4) * 390 + (1 - k) * 46;
      g.save(); g.globalAlpha = base * k;
      g.fillStyle = 'rgba(0,0,0,.08)'; rr(g, x + 4, y + 10, 230, 300, 4); g.fill();
      g.fillStyle = cc ? col(cc, C) : rgba(C.paper); rr(g, x, y, 230, 300, 4); g.fill();
      g.strokeStyle = rgba(C.rule); g.fillStyle = rgba(C.rule);
      if (kind === 'ruled') { g.lineWidth = 2; for (let n = 1; n < 12; n++) { g.beginPath(); g.moveTo(x + 14, y + n * 24); g.lineTo(x + 216, y + n * 24); g.stroke(); } }
      if (kind === 'grid') { g.lineWidth = 1.5; for (let n = 1; n < 13; n++) { g.beginPath(); g.moveTo(x, y + n * 23); g.lineTo(x + 230, y + n * 23); if (n < 10) { g.moveTo(x + n * 23, y); g.lineTo(x + n * 23, y + 300); } g.stroke(); } }
      if (kind === 'dots') for (let a = 1; a < 10; a++) for (let b = 1; b < 13; b++) { g.beginPath(); g.arc(x + a * 23, y + b * 23, 2, 0, 7); g.fill(); }
      if (kind === 'hand') {
        g.font = '500 34px Caveat'; g.fillStyle = rgba(C.ink); g.fillText(i === 2 ? 'Week 9' : 'ideas', x + 22, y + 62);
        g.save(); g.translate(x, y); g.globalAlpha *= .5; g.strokeStyle = rgba(C.ink); g.lineWidth = 3;
        g.beginPath(); g.moveTo(24, 110); g.bezierCurveTo(64, 90, 104, 130, 144, 110); g.bezierCurveTo(184, 100, 204, 100, 224, 110);
        g.moveTo(24, 150); g.bezierCurveTo(54, 140, 84, 160, 124, 150); g.stroke(); g.restore();
      }
      if (kind === 'solid') { g.font = '600 26px "Source Serif 4"'; g.fillStyle = '#fff'; g.fillText(title, x + 22, y + 260); }
      if (i === 0 || i === 5) { g.fillStyle = rgba(C.acc2); g.beginPath(); g.arc(x + 206, y + 24, 10, 0, 7); g.fill(); }
      g.font = '600 22px "Source Sans 3"'; g.fillStyle = rgba(C.ink); g.fillText(title, x, y + 342);
      g.fillStyle = [rgba(C.acc), rgba(C.acc2), '#C9A227'][i % 3]; g.beginPath(); g.arc(x + 6, y + 368, 6, 0, 7); g.fill();
      g.restore();
    });
    g.restore();
  }

  function drawToast(C, t) {
    if (!t) return;
    const label = 'Saved on this tablet';
    g.save(); g.globalAlpha = t;
    g.font = '600 30px "Source Sans 3"';
    const w = g.measureText(label).width + 110, x = 800 - w / 2, y = DH - 60 - 84 * ease(t);
    g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 40; g.shadowOffsetY = 12;
    g.fillStyle = rgba(C.bg, .94); rr(g, x, y - 46, w, 76, 38); g.fill(); g.shadowColor = 'transparent';
    g.strokeStyle = rgba(C.acc); g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x + 34, y - 8); g.lineTo(x + 44, y + 2); g.lineTo(x + 62, y - 20); g.stroke();
    g.fillStyle = rgba(C.text); g.fillText(label, x + 80, y + 2);
    g.restore();
  }

  function drawLeaves(C, shots, two) {
    const from = two ? shots.book : shots.read, st = img(from && from.start), en = img(from && from.end);
    for (const [c, isBack] of [[frontC, false], [backC, true]]) {
      const x = c.getContext('2d');
      x.setTransform(1, 0, 0, 1, 0, 0); x.scale(1024 / 800, c.height / DH);
      x.fillStyle = rgba(C.paper); x.fillRect(0, 0, 800, DH);
      const shot = isBack ? en : st;
      if (shot) { x.drawImage(shot, isBack ? 0 : shot.naturalWidth / 2, 0, shot.naturalWidth / 2, shot.naturalHeight, 0, 0, 800, DH); continue; }
      x.translate(-(800 * SL - 800) / 2, 0); x.scale(SL, SL); // the drawn page covers the taller leaf
      if (two) {
        if (isBack) drawOwn(x, C); else { textLines(x, T.underText, 90, 130, C); folio(x, C, '44', 680); }
      } else if (!isBack) {
        textLines(x, T.rightText, 90, 130, C);
        x.font = '400 20px "Source Serif 4"'; x.fillStyle = rgba(C.ink, .5); x.fillText('42', 680, 930);
      } else {
        x.font = '400 20px "Source Serif 4"'; x.fillStyle = rgba(C.acc); x.letterSpacing = '3px'; x.fillText('CHAPTER FOUR', 110, 120); x.letterSpacing = '0px';
        x.font = '600 54px "Source Serif 4"'; x.fillStyle = rgba(C.ink); x.fillText('The engine', 110, 190);
        textLines(x, T.nextText, 110, 290, C);
        x.font = '400 20px "Source Serif 4"'; x.fillStyle = rgba(C.ink, .5); x.fillText('43', 110, 930);
      }
    }
    frontTex.needsUpdate = true; backTex.needsUpdate = true;
  }

  /* ---------- Screen recordings of the real app ---------- */
  // Each chapter's clip plays once when you scroll into it and rests on its last frame.
  // Scrolling back into a chapter shows its last frame without replaying it. A clip fades in
  // over the one before. The screen is redrawn only when the video has a new frame.
  const CLIP_AT = [['write', -.1], ['calm', 1.25], ['read', 2.05], ['ask', 3.25], ['library', 5.05], ['paper', 6.25]];
  const clips = {};
  let clipNow = null, clipFrame = 0, clipP = -9;
  const hasClips = shots => !!(shots.clips && CLIP_AT.some(([n]) => shots.clips[n]));
  const clipIndex = (p, shots) => CLIP_AT.reduce((i, [n, at], k) => p >= at && shots.clips[n] ? k : i, -1);
  function clip(name, shots) {
    const base = shots.clips[name];
    if (!base) return null;
    if (!clips[name]) {
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.src = base + '.mp4';
      const c = clips[name] = { v, base, back: false };
      const tick = () => { clipFrame++; dirty = ''; S.refresh(); if (!v.paused && !v.ended) next(); };
      const next = () => v.requestVideoFrameCallback ? v.requestVideoFrameCallback(tick) : requestAnimationFrame(tick);
      v.addEventListener('play', next);
      v.addEventListener('loadeddata', () => { if (clipNow === name) { dirty = ''; S.refresh(); } });
    }
    return clips[name];
  }
  function updateClips(p, shots) {
    const i = clipIndex(p, shots), name = i >= 0 ? CLIP_AT[i][0] : null;
    if (name !== clipNow) {
      const forward = p >= clipP;
      for (const k in clips) if (k !== name) clips[k].v.pause();
      clipNow = name;
      if (name) {
        const c = clip(name, shots);
        c.back = !forward;
        if (forward) { c.v.currentTime = 0; c.v.play().catch(() => { c.back = true; dirty = ''; S.refresh(); }); }
        const nx = CLIP_AT.slice(i + 1).find(([n]) => shots.clips[n]); // fetch the next chapter's clip meanwhile
        if (nx) clip(nx[0], shots);
      }
    }
    clipP = p;
  }
  function drawClips(C, p, shots) {
    g.fillStyle = rgba(C.paper); g.fillRect(0, 0, 1600, DH);
    const i = clipIndex(p, shots);
    if (i < 0) { // before the first chapter: its first frame
      const first = CLIP_AT.find(([n]) => shots.clips[n]);
      cover(g, img(shots.clips[first[0]] + '-first.jpg'));
      return;
    }
    const [name, at] = CLIP_AT[i], f = ease(seg(p, at, at + .15));
    const prev = CLIP_AT.slice(0, i).reverse().find(([n]) => shots.clips[n]);
    if (prev && f < 1) cover(g, img(shots.clips[prev[0]] + '-last.jpg'));
    const c = clips[name];
    const src = c.back ? img(c.base + '-last.jpg') : c.v.readyState >= 2 ? c.v : img(c.base + '-first.jpg');
    if (src) { g.save(); g.globalAlpha = prev ? f : 1; cover(g, src); g.restore(); }
    // your own writing stays on the first page
    const uo = name === 'write' ? userO(p) : 0;
    if (uo > 0) { g.save(); g.globalAlpha *= uo; g.drawImage(userC, 0, 0, 1600, DH); g.restore(); }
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
    stylus.visible = inn > 0 && out < 1 && !S.reduce.matches && !clipsOn; // the recordings show the real ink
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
  let lastP = -9, drawing = false, clipsOn = false;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), stageEl = document.querySelector('.stage');
  const canWrite = () => lastP > .84 && lastP < 1.02 && userPen;
  const hit = e => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObject(screen, false)[0];
    return h && h.uv ? [h.uv.x * 1600, (1 - h.uv.y) * DH] : null;
  };
  const redraw = () => { dirty = ''; S.refresh(); };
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

  /* ---------- When the screen's picture changes ---------- */
  // p ranges in which something on the screen moves; outside them the picture is fixed
  const ACTIVE_DRAWN = [[-.15, 2.52], [3.3, 3.45], [3.88, 4.28], [4.93, 5.86], [6.28, 6.52]];
  const ACTIVE_SHOTS = [[.8, .8001], [1.93, 2.52], [3.3, 3.45], [3.88, 4.28], [4.93, 5.86], [6.28, 6.52]];
  function screenKey(p, shots) {
    const R = shots.write && shots.write.start ? ACTIVE_SHOTS : ACTIVE_DRAWN;
    for (let i = 0; i < R.length; i++) {
      if (p < R[i][0]) return 'g' + i;
      if (p <= R[i][1]) return p.toFixed(4);
    }
    return 'g' + R.length;
  }

  /* ---------- Update from the story ---------- */
  let size = '', dirty = '', leafTheme = '', bent = -1;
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
    drawn: { screen: scr, back: backC }, // tools/book_pages.mjs saves these for the version without 3D
    update(st) {
      watch(); if (!window.Tablet3D) return;
      const { p, q, colors: C, vw, vh, shots } = st; G = st.gates;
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

      // screen texture, redrawn only when something on it changed
      // Redraw (and re-upload) the screen only while its picture changes. Uploading a 2048-wide
      // texture on every scroll frame was the main cost on tablets; between these ranges the
      // screen is still and only the tablet's pose moves.
      clipsOn = hasClips(shots);
      if (clipsOn) updateClips(p, shots);
      const fading = clipsOn && CLIP_AT.some(([, at]) => p >= at && p <= at + .15);
      const pdfO = G.pdf * (1 - G.lib);
      const key = clipsOn ? 'c' + clipNow + clipFrame + (fading ? p.toFixed(4) : '') + st.theme : screenKey(p, shots) + st.theme + [G.pdf, G.lib, G.priv].map(v => v.toFixed(2));
      if (key !== dirty) {
        dirty = key;
        g.setTransform(K, 0, 0, K, 0, 0);
        g.globalAlpha = 1;
        if (clipsOn) { // the real app, recorded: its own page turn, no drawn extras
          drawClips(C, p, shots);
          screenTex.needsUpdate = true;
          leaf.visible = false;
        } else {
        const notesO = 1 - G.pdf, libO = G.lib;
        g.globalAlpha = 1;
        if (notesO > 0) drawNotes(C, clamp(p, 0, 1), shots, S.calmAt(p), userO(p));
        if (pdfO > 0) { g.globalAlpha = pdfO; drawPdf(C, p, shots, vw <= 860); g.globalAlpha = 1; }
        if (libO > 0) { g.globalAlpha = libO; drawLibrary(C, p, shots); g.globalAlpha = 1; }
        drawToast(C, ease(seg(p, 5.55, 5.75)));
        screenTex.needsUpdate = true;

        }
      }
      // the turning page moves on its own, over a still screen (so nothing is redrawn while it turns)
      if (!clipsOn) {
        const two = p >= 3.9;
        const lt = st.theme + (img((two ? shots.book : shots.read) && (two ? shots.book : shots.read).start) ? 'i' : '') + (two ? 2 : 1);
        if (pdfO > 0 && lt !== leafTheme) { leafTheme = lt; drawLeaves(C, shots, two); }
        const turn = two ? ease(seg(p, 4.3, 4.74)) : ease(seg(p, 2.55, 2.92));
        const bk = turn + (two ? 10 : 0);
        if (bk !== bent) { bent = bk; bendLeaf(turn, two ? 1 : 0); }
        leaf.visible = pdfO > 0.001;
        leafFront.material.opacity = leafBack.material.opacity = pdfO;
        cast(turn, pdfO);
      }
      if (shots.write && shots.write.start) { // where the pen is, without redrawing the screen
        const w = clamp(p), k = seg(w, .05, .8), top = (shots.write.page || 0) * DH, r = k * 9;
        tip.down = k > 0 && k < 1; tip.x = 120 + 1360 * (r % 1); tip.y = top + (DH - top) * k; edgeAt.value = 1 - tip.y / DH;
        reveal(p, img(shots.write.end));
      }
      placeStylus(p);
      renderer.render(scene, camera);
    },
  };
  document.documentElement.classList.add('gl3d');
  const fontsReady = document.fonts ? Promise.all(['500 40px Caveat', '400 26px "Source Serif 4"', '600 26px "Source Serif 4"', '400 20px "Source Sans 3"', '600 20px "Source Sans 3"'].map(f => document.fonts.load(f))) : Promise.resolve();
  fontsReady.then(() => { dirty = ''; leafTheme = ''; S.refresh(); });
  S.refresh();
  S.reduce.addEventListener && S.reduce.addEventListener('change', () => location.reload());
}
