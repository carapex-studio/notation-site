// The page turn, as the app does it: a sheet held at a point of its outer edge, rolled round a
// cylinder that lies along the fold. Ported from the app's page_curl.dart and page_roll.dart;
// drawn with a few triangles in WebGL.
(() => {
  const PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const bez = (x1, y1, x2, y2) => x => { // a cubic timing curve
    if (x <= 0) return 0; if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 22; i++) { t = (lo + hi) / 2; const X = 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t * t * x2 + t ** 3; X < x ? lo = t : hi = t; }
    return 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t * t * y2 + t ** 3;
  };
  const easeOut = bez(0, 0, .58, 1), easeIn = bez(.42, 0, 1, 1), inOutCubic = bez(.645, .045, .355, 1);

  // the press (the corner gives a little, slowly), the roll, the settle
  const rollCurve = x => x < .14 ? .035 * easeIn(x / .14) : .035 + .965 * inOutCubic((x - .14) / .86);
  // a let-go sheet's way to rest: goes on at the finger's speed, never overshoots
  const glide = v => { v = clamp(v, 0, 3); return x => v * x + (3 - 2 * v) * x * x + (v - 2) * x ** 3; };
  const cornerArc = t => t <= 0 || t >= 1 ? 0 : Math.pow(Math.sin(PI * t), .6) * Math.pow(1 - t, 1.5) / .528;
  const radiusAt = (t, w) => { t = clamp(t, 0, 1); return w * .12 * easeOut(clamp(t / .16, 0, 1)) * Math.pow(Math.sin(PI / 2 * (1 - t)), .6); };

  class Roll { // a sheet w × h whose point `rest` has been carried to `at`
    constructor(rest, at, w, h, radius) {
      this.w = w; this.h = h; const r = this.r = radius < .5 ? 0 : radius;
      const dx = rest[0] - at[0], dy = rest[1] - at[1], len = Math.hypot(dx, dy);
      this.empty = len < .5; this.n = len ? [dx / len, dy / len] : [1, 0];
      let back;
      if (len >= PI * r) back = (len + PI * r) / 2;
      else { let a = clamp(Math.cbrt(6 * len / r), 0, PI);
        for (let i = 0; i < 8; i++) { const f = r * (a - Math.sin(a)) - len, d = r * (1 - Math.cos(a)); if (d < 1e-9) break; a = clamp(a - f / d, 0, PI); }
        back = a * r; }
      this.axis = [rest[0] - this.n[0] * back, rest[1] - this.n[1] * back];
    }
    // no fuller than leaves both ends of the spine lying flat: the page never leaves its binding
    static bound(rest, at, w, h, radius) {
      const full = new Roll(rest, at, w, h, radius); if (full.spineFlat) return full;
      let lo = 0, hi = radius; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; new Roll(rest, at, w, h, m).spineFlat ? lo = m : hi = m; }
      return new Roll(rest, at, w, h, lo);
    }
    depth(p) { return (p[0] - this.axis[0]) * this.n[0] + (p[1] - this.axis[1]) * this.n[1]; }
    get spineFlat() { return this.depth([0, 0]) <= .01 && this.depth([0, this.h]) <= .01; }
    shift(d) { const r = this.r; if (d <= 0) return 0; if (!r) return -2 * d; const a = d / r; return a <= PI ? r * Math.sin(a) - d : PI * r - 2 * d; }
    turn(d) { if (!this.r) return PI + 1; if (d <= 0) return 0; const a = d / this.r; return a <= PI ? a : PI + 1; }
    place(p) { const s = this.shift(this.depth(p)); return [p[0] + this.n[0] * s, p[1] + this.n[1] * s]; }
    part(kept, past = 0) {
      const R = [[0, 0], [this.w, 0], [this.w, this.h], [0, this.h]]; if (this.empty) return kept ? R : [];
      const out = [], s = p => this.depth(p) - past, inside = p => kept ? s(p) <= 0 : s(p) > 0;
      R.forEach((a, i) => { const b = R[(i + 1) % 4], ia = inside(a); if (ia) out.push(a);
        if (ia !== inside(b)) { const k = s(a) / (s(a) - s(b)); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } });
      return out;
    }
    strips() { // the lifted part in strips along the fold, close together where the paper curves
      const poly = this.part(false), r = this.r; if (poly.length < 3) return [];
      const ds = poly.map(p => this.depth(p)), deep = Math.max(...ds), cuts = new Set([0, deep, ...ds.filter(d => d > 0)]);
      if (r > 0) { for (let i = 1; i <= 28; i++) { const d = PI * r * i / 28; if (d < deep) cuts.add(d); } if (PI * r / 2 < deep) cuts.add(PI * r / 2); }
      const al = [-this.n[1], this.n[0]];
      return [...cuts].sort((a, b) => a - b).map(d => {
        let lo, hi, lt = Infinity, ht = -Infinity;
        poly.forEach((a, i) => { const j = (i + 1) % poly.length, b = poly[j], da = ds[i], db = ds[j]; let x;
          if (Math.abs(da - d) < 1e-6) x = a; else if ((da - d) * (db - d) < 0) { const k = (d - da) / (db - da); x = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
          if (!x) return; const t = x[0] * al[0] + x[1] * al[1]; if (t < lt) { lt = t; lo = x; } if (t > ht) { ht = t; hi = x; } });
        lo = lo || [this.axis[0] + this.n[0] * d, this.axis[1] + this.n[1] * d]; return { d, a: lo, b: hi || lo, turn: this.turn(d) };
      });
    }
  }

  /* ---------- drawing ---------- */
  const VS = `attribute vec2 p,uv;attribute float k,g;uniform vec4 view;varying vec2 u;varying float s,q;
    void main(){u=uv;s=k;q=g;vec2 c=(p+view.xy)*view.zw;gl_Position=vec4(c.x-1.,1.-c.y,0.,1.);}`;
  const FS = `precision mediump float;uniform sampler2D t;uniform float mode,alpha;uniform vec3 col;varying vec2 u;varying float s,q;
    float ramp(float x){x=clamp(x,0.,1.);return x<.18?mix(.2196,.149,x/.18):x<.42?mix(.149,.0784,(x-.18)/.24):x<.7?mix(.0784,.0275,(x-.42)/.28):mix(.0275,0.,(x-.7)/.3);}
    void main(){if(mode<.5){gl_FragColor=vec4(texture2D(t,u).rgb*s,1.)*alpha;}else if(mode<1.5){gl_FragColor=vec4(col*s,1.)*alpha;}
      else if(mode<2.5){gl_FragColor=vec4(0.,0.,0.,ramp(q));}else if(mode<3.5){gl_FragColor=vec4(0.,0.,0.,.14*pow(1.-clamp(q,0.,1.),2.6));}else{gl_FragColor=vec4(0.,0.,0.,alpha);}}`;

  class Book {
    // pages: [{ draw(ctx, w, h) }]; the first is the cover
    constructor(canvas, pages, opts = {}) {
      this.c = canvas; this.pages = pages; this.o = opts; this.at = 0; this.scene = null; this.raf = 0;
      const gl = this.gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
      if (!gl) throw new Error('no webgl');
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
      const P = this.P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P);
      this.u = {}; for (const n of ['view', 'mode', 'alpha', 'col', 't']) this.u[n] = gl.getUniformLocation(P, n);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      [['p', 2, 0], ['uv', 2, 8], ['k', 1, 16], ['g', 1, 20]].forEach(([n, s, o]) => { const l = gl.getAttribLocation(P, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 24, o); });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.tex = pages.map(() => null);
      this._events();
    }
    get last() { return this.two ? Math.ceil((this.pages.length - 1) / 2) : this.pages.length - 1; }
    // side by side: spread s shows [2s-1 | 2s]
    left(s) { const i = 2 * s - 1; return this.two && i > 0 && i < this.pages.length ? i : -1; }
    right(s) { const i = this.two ? 2 * s : s; return i >= 0 && i < this.pages.length ? i : -1; }

    layout({ w, h, two, x, y, W, H }) { // page size; the spine's place; the canvas's size
      if (two !== this.two && this.two != null) this.at = two ? Math.ceil(this.at / 2) : Math.max(0, 2 * this.at - (this.at ? 1 : 0));
      this.finish(); Object.assign(this, { w, h, two, x, y, W, H }); this.at = Math.min(this.at, this.last);
      const d = this.dpr = Math.min(devicePixelRatio || 1, 2); this.c.width = Math.round(W * d); this.c.height = Math.round(H * d);
      this.c.style.width = W + 'px'; this.c.style.height = H + 'px';
      const tw = Math.min(1100, Math.round(w * d)); if (tw !== this.tw) { this.tw = tw; this.repaint(); }
      this.draw();
    }
    repaint() { this.tex.forEach((t, i) => { if (t) this.gl.deleteTexture(t); this.tex[i] = null; }); this.draw(); }
    page(i) { // a page is drawn once, when first needed
      if (i < 0) return null; if (this.tex[i]) return this.tex[i]; const gl = this.gl, c = document.createElement('canvas');
      c.width = this.tw; c.height = Math.round(this.tw * this.h / this.w); const x = c.getContext('2d'), k = this.tw / 600; x.scale(k, k); this.pages[i](x, 600, 600 * this.h / this.w, i);
      const t = this.tex[i] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      return t;
    }
    warm() { const s = this.at, L = [this.left(s + 1), this.right(s + 1), this.left(s - 1), this.right(s - 1)].filter(i => i >= 0 && !this.tex[i]); if (L.length) { this.page(L[0]); setTimeout(() => this.warm(), 60); } }

    tri(v, mode, { tex, alpha = 1, col } = {}) {
      if (!v.length) return; const gl = this.gl, u = this.u; if (tex) gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1f(u.mode, mode); gl.uniform1f(u.alpha, alpha); if (col) gl.uniform3fv(u.col, col);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STREAM_DRAW); gl.drawArrays(gl.TRIANGLES, 0, v.length / 6);
    }
    fan(poly, f) { const o = []; for (let i = 1; i + 1 < poly.length; i++) for (const p of [poly[0], poly[i], poly[i + 1]]) o.push(p[0], p[1], ...f(p)); return o; }
    flat(poly, i, left) { // part of a page lying flat, right or left of the spine
      const t = this.page(i); if (!t || poly.length < 3) return; this.tri(this.fan(poly, p => [(left ? p[0] + this.w : p[0]) / this.w, p[1] / this.h, 1, 0]), 0, { tex: t }); }
    spine(onLeft) { const r = this.w * .045, s = onLeft ? -1 : 1, q = [[0, 0], [s * r, 0], [s * r, this.h], [0, this.h]];
      this.tri(this.fan(q, p => [0, 0, 1, Math.abs(p[0]) / r]), 3); this.tri(this.fan([[0, 0], [s * .75, 0], [s * .75, this.h], [0, this.h]], () => [0, 0, 1, 0]), 4, { alpha: .11 }); }
    draw() {
      const { gl, w, h } = this; if (!w) return; const full = [[0, 0], [w, 0], [w, h], [0, h]], lf = full.map(p => [p[0] - w, p[1]]);
      gl.viewport(0, 0, this.c.width, this.c.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform4f(this.u.view, this.x, this.y, 2 / this.W, 2 / this.H);
      const S = this.scene;
      if (!S) { const l = this.left(this.at), r = this.right(this.at); this.flat(lf, l, true); this.flat(full, r); if (this.two) { if (l >= 0) this.spine(true); if (r >= 0) this.spine(false); } return; }
      const a = S.from, sheet = this.right(a), under = this.right(a + 1), back = this.left(a + 1), left = this.left(a), R = this.roll(S), T = S.t;
      this.flat(lf, left, true);
      const lifted = R.part(false);
      if (lifted.length >= 3 && under >= 0) { this.flat(lifted, under);
        const reach = R.r * 2.6 + w * .06 * Math.min(1, R.r / (w * .01)), o = R.r * .9; if (reach > .5) this.tri(this.fan(lifted, p => [0, 0, 1, (R.depth(p) - o) / reach]), 2); }
      this.flat(R.part(true), sheet);
      if (this.two) { if (left >= 0) this.spine(true); this.spine(false); }
      if (R.empty) return;
      const u = clamp((T - .8) / .2, 0, 1), alpha = this.two ? 1 : 1 - u * u * (3 - 2 * u); if (alpha <= 0) return;
      const over = R.part(false, PI * R.r); // where it lies over the page it casts a small shadow
      if (over.length >= 3) { const pl = over.map(p => R.place(p)); for (const [dx, dy] of [[1.5, 2.5], [3, 5]]) this.tri(this.fan(pl.map(p => [p[0] + dx, p[1] + dy]), () => [0, 0, 1, 0]), 4, { alpha: .078 * alpha }); }
      const st = R.strips(), front = [], bk = [], thru = [];
      const V = (s, e, k, fromBack) => { const p = s[e], q = R.place(p); return [q[0], q[1], (fromBack ? w - p[0] : p[0]) / w, p[1] / h, k, 0]; };
      const lit = t => t > PI ? .96 : .68 - .28 * Math.cos(t), dim = t => 1 - .32 * Math.sin(Math.min(t, PI / 2)) ** 2;
      for (let i = 0; i + 1 < st.length; i++) { const A = st[i], B = st[i + 1], up = R.r > 0 && (A.d + B.d) / 2 < PI * R.r / 2, f = up ? dim : lit, o = up ? front : bk;
        for (const [s, e] of [[A, 'a'], [A, 'b'], [B, 'b'], [A, 'a'], [B, 'b'], [B, 'a']]) { o.push(...V(s, e, f(s.turn), !up)); if (!up) thru.push(...V(s, e, lit(s.turn), false)); } }
      this.tri(front, 0, { tex: this.page(sheet), alpha });
      if (this.two && back >= 0) this.tri(bk, 0, { tex: this.page(back), alpha });
      else { this.tri(bk, 1, { col: this.o.paper || [1, .99, .965], alpha }); this.tri(thru, 0, { tex: this.page(sheet), alpha: .12 * alpha }); }
    }

    /* ---------- the turn in hand ---------- */
    begin(from, next, grabY) { const S = this.scene = { from, next, grabY: clamp(grabY, 0, this.h), arc: 0, p: null, grab: null };
      Object.defineProperty(S, 't', { get: () => clamp((this.w - S.p[0]) / (2 * this.w), 0, 1) }); S.p = next ? [this.w, S.grabY] : [-this.w, S.grabY]; this._say(); return S; }
    held(S) { // as far as paper goes: it neither stretches nor tears from the spine
      const { w, h } = this, t = S.t, room = .6 * 2 * w * Math.min(t, 1 - t), rest = [w, S.grabY];
      let p = [clamp(S.p[0], -w, w), clamp(S.grabY + clamp(S.p[1] - S.grabY, -room, room) + S.arc * cornerArc(t), 0, h)];
      for (let i = 0; i < 3; i++) for (const e of [[0, 0], [0, h]]) { const R = Math.hypot(rest[0] - e[0], rest[1] - e[1]), dx = p[0] - e[0], dy = p[1] - e[1], d = Math.hypot(dx, dy); if (d > R) p = [e[0] + dx / d * R, e[1] + dy / d * R]; }
      return p; }
    roll(S) { return Roll.bound([this.w, S.grabY], this.held(S), this.w, this.h, radiusAt(S.t, this.w)); }
    run(to, ms, curve, done) { const S = this.scene, a = S.p.slice(), t0 = performance.now(); S.to = to; cancelAnimationFrame(this.raf);
      const step = now => { const x = clamp((now - t0) / ms, 0, 1), k = curve(x); S.p = [a[0] + (to[0] - a[0]) * k, a[1] + (to[1] - a[1]) * k]; this.draw(); if (x < 1) this.raf = requestAnimationFrame(step); else { this.raf = 0; done(); } };
      this.raf = requestAnimationFrame(step); }
    _land() { const S = this.scene; if (!S) return; this.at = S.to[0] < 0 ? S.from + 1 : S.from; this.scene = null; this.draw(); this._say(); setTimeout(() => this.warm(), 30); }
    _say() { if (this.o.onChange) this.o.onChange(this); }
    finish() { if (this.scene) { cancelAnimationFrame(this.raf); if (!this.scene.to || this.scene.peek) this.scene.to = [this.scene.next ? this.w : -this.w, 0]; this._land(); } }
    can(next) { return next ? this.at < this.last && this.right(this.at) >= 0 : this.at > 0; }
    play(next, grabY = this.h * .94) { this.finish(); if (!this.can(next)) return; const S = this.begin(next ? this.at : this.at - 1, next, grabY), k = Math.abs(2 * S.grabY / this.h - 1);
      S.arc = this.h * .3 * k * (S.grabY < this.h / 2 ? 1 : -1); this.run([next ? -this.w : this.w, S.grabY], 780, rollCurve, () => this._land()); }
    peek() { // the corner lifts a little and settles again
      if (this.scene || !this.can(true)) return; const S = this.begin(this.at, true, this.h * .985), w = this.w; S.peek = true;
      this.run([w * .72, this.h * .86], 620, inOutCubic, () => { if (this.scene === S) this.run([w, S.grabY], 520, inOutCubic, () => { S.to = [w, 0]; this._land(); }); }); }
    _events() {
      const c = this.c, pt = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left - this.x, e.clientY - r.top - this.y]; };
      let id = null, f = null, gap = null, vx = 0, lx = 0, lt = 0, moved = false, start = 0;
      const zone = p => { const { w, h } = this; if (p[1] < -10 || p[1] > h + 10) return 0; const L = this.two ? -w : 0; if (p[0] < L - 10 || p[0] > w + 10) return 0;
        return this.two ? (p[0] > w * .3 && this.can(true) ? 1 : p[0] < -w * .3 && this.can(false) ? -1 : 0) : p[0] > w * .35 && this.can(true) ? 1 : p[0] < w * .35 && this.can(false) ? -1 : 0; };
      c.addEventListener('pointerdown', e => { if (e.button > 0) return; const p = pt(e); if (this.scene) this.finish(); const z = zone(p); if (!z) return;
        id = e.pointerId; f = p; moved = false; start = lt = e.timeStamp; lx = p[0]; vx = 0; try { c.setPointerCapture(id); } catch (_) {}
        const S = this.begin(z > 0 ? this.at : this.at - 1, z > 0, p[1]); S.grab = p; gap = [S.p[0] - p[0], S.p[1] - p[1]]; if (this.o.onGrab) this.o.onGrab(); });
      c.addEventListener('pointermove', e => { const p = pt(e);
        if (id !== e.pointerId) { if (e.pointerType !== 'touch') c.style.cursor = zone(p) ? 'grab' : ''; return; }
        const S = this.scene; if (!S) return; c.style.cursor = 'grabbing'; if (Math.abs(p[0] - f[0]) > 4) moved = true;
        const dt = e.timeStamp - lt; if (dt > 0) { vx = vx * .6 + (p[0] - lx) / dt * 1000 * .4; lx = p[0]; lt = e.timeStamp; }
        const d = S.next ? f[0] - p[0] : p[0] - f[0], reach = Math.max(Math.abs(gap[0]), 1), u = d <= 0 ? 0 : d >= reach ? 1 : 1 - (1 - d / reach) ** 2;
        S.p = [p[0] + gap[0] * (1 - u), p[1] + gap[1] * (1 - u)]; if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); }); });
      const up = e => { if (id !== e.pointerId) return; id = null; c.style.cursor = ''; const S = this.scene; if (!S) return; cancelAnimationFrame(this.raf); this.raf = 0;
        const next = S.next, w = this.w; if (!moved && e.type === 'pointerup') { this.scene = null; if (this.o.onTap && this.o.onTap(e)) { this.draw(); this._say(); return; } return this.play(next, S.grabY); } // a tap turns the page
        const v = next ? -vx : vx, pr = next ? S.t : 1 - S.t, done = e.type === 'pointerup' && (v > 500 || (v > -500 && pr > .4)), to = [done === next ? -w : w, S.grabY];
        S.p = this.held(S); const g = Math.abs(to[0] - S.p[0]), ms = Math.round(300 + 320 * g / (2 * w)), tw = to[0] < S.p[0] ? -vx : vx;
        this.run(to, ms, glide(g < 1 ? 0 : tw * ms / 1000 / g), () => this._land()); };
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    }
  }
  window.NotationBook = Book; window.PaperRoll = { Roll, radiusAt, cornerArc, rollCurve, glide, inOutCubic, clamp };
})();
