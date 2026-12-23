// A small fountain-pen ink engine for the website: the hero you can write on, the tablet you
// can write on, and the closing pad. Not the app's engine, a web imitation of its feel:
// the line thins as you speed up, swells as you slow, follows stylus pressure, and takes
// a broad nib's angle, so up- and down-strokes differ like a real fountain pen.
(() => {
  const NIB = -Math.PI / 4; // nib held at 45°

  class Pen {
    constructor(ctx, opts = {}) {
      this.ctx = ctx;
      this.base = opts.base || 3.2;   // width at a calm writing speed, in the context's units
      this.color = opts.color || (() => '#1B1F24');
      this.last = null; this.w = this.base;
    }
    down(x, y, pressure = .5, t = performance.now()) {
      this.last = { x, y, t, mx: x, my: y };
      this.w = this.base * (0.6 + pressure * .8);
      const c = this.ctx;
      c.fillStyle = this.color();
      c.beginPath(); c.arc(x, y, this.w * .45, 0, 7); c.fill();
    }
    move(x, y, pressure = .5, t = performance.now()) {
      const L = this.last;
      if (!L) return;
      const dx = x - L.x, dy = y - L.y, d = Math.hypot(dx, dy);
      if (d < .6) return;
      const v = d / Math.max(4, t - L.t); // units per ms
      const angle = Math.atan2(dy, dx);
      const nib = .45 + .55 * Math.abs(Math.sin(angle - NIB));
      const speed = Math.min(1.5, Math.max(.35, 1.45 - v * .55));
      const press = .55 + pressure * .9;
      const target = this.base * speed * nib * press;
      this.w += (target - this.w) * .35; // ink responds smoothly, not jumpily
      // a quadratic through the midpoints keeps the line round instead of polygonal
      const mx = (L.x + x) / 2, my = (L.y + y) / 2;
      const c = this.ctx;
      c.strokeStyle = this.color(); c.lineCap = 'round'; c.lineJoin = 'round';
      c.lineWidth = this.w;
      c.beginPath(); c.moveTo(L.mx, L.my); c.quadraticCurveTo(L.x, L.y, mx, my); c.stroke();
      this.last = { x, y, t, mx, my };
    }
    up() {
      const L = this.last;
      if (L) { const c = this.ctx; c.lineWidth = this.w * .8; c.beginPath(); c.moveTo(L.mx, L.my); c.lineTo(L.x, L.y); c.stroke(); }
      this.last = null;
    }
  }

  // A canvas over an element that you can write on with a mouse or a pen (fingers keep scrolling).
  // opts.dry: seconds for ink to fade away (0 keeps it); opts.active(): may writing start now?
  function pad(canvas, opts = {}) {
    const ctx = canvas.getContext('2d');
    let dpr = 1, drying = 0, raf = 0, idleSince = 0;
    const pen = new Pen(ctx, { base: opts.base || 3.4, color: opts.color });
    const fit = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    addEventListener('resize', fit);
    const host = opts.host || canvas;
    const pt = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    let writing = false, from = null, inked = false; // inked: a real stroke, not a tap or the start of a scroll
    host.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch' && !opts.touch) return;
      if (e.button > 0 || (opts.active && !opts.active(e))) return;
      if (e.target.closest && e.target.closest('a,button,input,label')) return;
      writing = true;
      try { host.setPointerCapture(e.pointerId); } catch (_) { /* not every pointer can be captured; writing still works */ }
      fit(); const [x, y] = pt(e); pen.down(x, y, e.pressure || .5, e.timeStamp);
      from = [x, y]; if (opts.onStart) opts.onStart();
      e.preventDefault();
    });
    host.addEventListener('pointermove', e => {
      if (!writing) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of (evs.length ? evs : [e])) { const [x, y] = pt(ev); pen.move(x, y, ev.pressure || .5, ev.timeStamp); }
      if (!inked && from) { const [x, y] = pt(e); if (Math.hypot(x - from[0], y - from[1]) > 10) { inked = true; if (opts.onInk) opts.onInk(); } }
      idleSince = performance.now(); kickDry();
    });
    const end = e => { if (!writing) return; writing = false; pen.up(); if (!inked && opts.onInk) wipe(); /* a tap leaves nothing */ idleSince = performance.now(); kickDry(); };
    host.addEventListener('pointerup', end); host.addEventListener('pointercancel', end);

    // drying: gently erase a little each frame; stops once the page is clear again
    function kickDry() {
      if (!opts.dry || raf) return;
      const step = () => {
        const since = (performance.now() - idleSince) / 1000;
        if (since > .8) { // ink sits a moment before it fades
          ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalCompositeOperation = 'destination-out';
          ctx.globalAlpha = 1 - Math.pow(.02, 1 / (opts.dry * 60)); // about 2% left after `dry` seconds
          ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.restore();
        }
        if (writing || since < opts.dry + 1.5) raf = requestAnimationFrame(step);
        else { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.restore(); raf = 0; }
      };
      raf = requestAnimationFrame(step);
    }
    function wipe() { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.restore(); }
    return { clear() { wipe(); inked = false; }, fit, get writing() { return writing; } };
  }

  window.NotationInk = { Pen, pad };
})();
