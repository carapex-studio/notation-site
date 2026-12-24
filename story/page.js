// Paints a notebook page from its own strokes (pages/*.json, made by tools/pages.py).
(() => {
  const rgba = c => c.length === 9 ? `rgba(${[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).join(',')},${(parseInt(c.slice(7), 16) / 255).toFixed(3)})` : c;
  const open = D => { if (D.open) return D; for (const s of D.s) { const P = []; let x = 0, y = 0, z = 0; for (let i = 0; i < s.p.length; i += 3) { x += s.p[i]; y += s.p[i + 1]; z += s.p[i + 2]; P.push([x / 20, y / 20, z / 20]); } s.P = P; } D.open = true; return D; };
  function paper(c, D, top = 0, bottom = D.h) {
    c.fillStyle = rgba(D.bg); c.fillRect(0, top, D.w, bottom - top); const dark = parseInt(D.bg.slice(1, 3), 16) < 90, ink = dark ? 'rgba(255,255,255,' : 'rgba(64,96,140,';
    if (D.style === 'graph') { c.strokeStyle = ink + '.13)'; c.lineWidth = .6; c.beginPath(); for (let x = 14.17; x < D.w; x += 14.17) { c.moveTo(x, top); c.lineTo(x, bottom); } for (let y = Math.ceil(top / 14.17) * 14.17; y < bottom; y += 14.17) { c.moveTo(0, y); c.lineTo(D.w, y); } c.stroke(); }
    if (D.style === 'lined') { c.strokeStyle = ink + '.2)'; c.lineWidth = .6; c.beginPath(); for (let y = 24 * Math.ceil(top / 24 || 1); y < bottom; y += 24) { c.moveTo(0, y); c.lineTo(D.w, y); } c.stroke(); }
    if (D.style === 'dotted') { c.fillStyle = ink + '.32)'; for (let y = 14.17; y < bottom; y += 14.17) for (let x = 14.17; x < D.w; x += 14.17) c.fillRect(x - .5, y - .5, 1, 1); }
  }
  function stroke(c, s, t = 1) {
    const P = s.P, n = P.length, e = t >= 1 ? n - 1 : Math.round(t * (n - 1)); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = rgba(s.c);
    if (s.f) { c.fillStyle = rgba(s.f); c.beginPath(); P.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.fill(); }
    if (s.h) { c.save(); c.globalCompositeOperation = 'multiply'; c.lineCap = 'butt'; c.globalAlpha = s.c.endsWith('ff') ? .5 : 1; c.lineWidth = P[0][2]; c.beginPath(); for (let i = 0; i <= e; i++) i ? c.lineTo(P[i][0], P[i][1]) : c.moveTo(P[i][0], P[i][1]); c.stroke(); c.restore(); return; }
    if (s.k) { c.lineWidth = P[0][2]; c.beginPath(); for (let i = 0; i <= e; i++) i ? c.lineTo(P[i][0], P[i][1]) : c.moveTo(P[i][0], P[i][1]); c.stroke(); return; }
    // joined pieces of nearly one width (Safari left hairline gaps between thousands of single bits)
    for (let i = 1; i <= e;) { const w = (P[i][2] + P[i - 1][2]) / 2; let sum = 0, n = 0; c.beginPath(); c.moveTo(P[i - 1][0], P[i - 1][1]); do { sum += (P[i][2] + P[i - 1][2]) / 2; n++; c.lineTo(P[i][0], P[i][1]); i++; } while (i <= e && Math.abs((P[i][2] + P[i - 1][2]) / 2 - w) < w * .05); c.lineWidth = sum / n; c.stroke(); }
  }
  const words = (c, T) => { for (const t of T) { const serif = t.f === 'Serif'; c.font = `${serif ? '600 ' : ''}${t.z * (serif ? 1.2 : 1)}px "Source Sans 3",system-ui,sans-serif`; c.fillStyle = rgba(t.c); c.textBaseline = 'alphabetic'; c.fillText(t.t, t.x, t.y + t.z * (serif ? 1.24 : 1.04)); } };
  const paint = (c, D, o = {}) => { open(D); paper(c, D, o.top || 0, o.bottom); for (const s of D.s) if (s.h) stroke(c, s); words(c, D.t); for (const s of D.s) if (!s.h && !(o.skip && o.skip(s))) stroke(c, s); };
  window.NotePage = { open, paper, stroke, words, paint, rgba };
})();
