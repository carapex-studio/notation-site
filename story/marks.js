// The app's own drawn icons (tool_icons.dart), for the bars on the website: as SVG and on a canvas. Each part: a path,
// then what to do with it (f: the 20% fill, s: the line, x: cleared first, so what lies under doesn't show through).
(() => {
  const M = {
    select: [['M206 81a92 46 0 1 0-184 0a92 46 0 1 0 184 0Z', 'fs'], ['M73 145a17 17 0 1 0-34 0a17 17 0 1 0 34 0Z', 'xfs'], ['M58 169C58 193 72 207 92 217', 's'], ['M132 71L234 145L178 153L132 221Z', 'xfs']],
    comment: [['M116 40H140A88 88 0 0 1 228 128A88 88 0 0 1 140 216H50A22 22 0 0 1 28 194V128A88 88 0 0 1 116 40Z', 'fs'], ['M128 92V164M92 128H164', 's']],
    clip: [['M28 72V52A20 20 0 0 1 48 32H72M112 32H144M184 32H208A20 20 0 0 1 228 52V72M28 112V144M28 184V204A20 20 0 0 0 48 224H68', 's'], ['M148 204a24 24 0 1 0-48 0a24 24 0 1 0 48 0ZM232 204a24 24 0 1 0-48 0a24 24 0 1 0 48 0Z', 'fs'], ['M138 184L196 100M194 184L136 100', 's']],
    find: [['M40 28H156L200 72V120M112 228H40V28M156 28V72H200M76 100H152M76 140H120M76 180H100', 's'], ['M208 176a40 40 0 1 0-80 0a40 40 0 1 0 80 0Z', 'fs'], ['M196.3 204.3L232 240', 's']],
    fold: [['M40 40V216M80 128H216M112 88L72 128L112 168', 's']], foldup: [['M40 40H216M128 80V216M88 112L128 72L168 112', 's']],
    side: [['M32 56H224V200H32Z', 's'], ['M160 56H224V200H160Z', 'fs']] };
  const G = { pen: ['e3ac', 'e3ad'], hl: ['e632', 'e633'], eraser: ['e21e', 'e21f'], text: ['e48a', 'e48b'], shape: ['ec5e', 'ec5f'], plus: ['e3d4', 'e3d5'], undo: ['e08a', 'e08b'], redo: ['e08c', 'e08d'], more: ['', 'e1ff'], back: ['e138', 'e139'], left: ['e058', 'e059'], solution: ['e606', 'e607'], link: ['e2e2', 'e2e3'], pages: ['e464', 'e465'], hand: ['e29a', 'e29b'], x: ['e4f6', 'e4f7'], move: ['e0a4', 'e0a5'], arrow: ['e092', 'e093'], note: ['e34a', 'e34b'], image: ['e2ca', 'e2cb'], minus: ['e30e', 'e30f'], zoomin: ['e310', 'e311'], fit: ['e1d0', 'e1d1'], table: ['e476', 'e477'], brush: ['e6f0', 'e6f1'], trash: ['e4a6', 'e4a7'], question: ['e16e', 'e16f'], write: ['e34c', 'e34d'], turn: ['e01e', 'e01f'] };
  const P = {}, ch = h => h ? String.fromCharCode(parseInt(h, 16)) : '';
  function draw(c, n, x, y, z, col) { const g = c.globalAlpha; if (G[n]) { c.font = `${z}px Ph`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; if (G[n][0]) { c.globalAlpha = g * .2; c.fillText(ch(G[n][0]), x, y); } c.globalAlpha = g; c.fillText(ch(G[n][1]), x, y); c.textAlign = 'left'; return; }
    const L = P[n] = P[n] || M[n].map(([d, k]) => [new Path2D(d), k]), k = z / 256; c.save(); c.translate(x - z / 2, y - z / 2); c.scale(k, k); c.strokeStyle = c.fillStyle = col; c.lineWidth = 16; c.lineCap = c.lineJoin = 'round'; for (const [p, w] of L) { if (w.includes('x')) { c.save(); c.fillStyle = c.strokeStyle = draw.under || '#F6F8FA'; c.fill(p); c.lineWidth = 34; c.stroke(p); c.restore(); } if (w.includes('f')) { c.globalAlpha = g * .2; c.fill(p); c.globalAlpha = g; } if (w.includes('s')) c.stroke(p); } c.restore(); }
  const html = n => G[n] ? `<i class="ic" aria-hidden="true">${G[n][0] ? `<b>&#x${G[n][0]};</b>` : ''}&#x${G[n][1]};</i>` : `<svg class="mk" viewBox="0 0 256 256" aria-hidden="true">${M[n].map(([d, k]) => (k.includes('x') ? `<path class="u" d="${d}"/>` : '') + `<path d="${d}"${k.includes('f') ? ' class="f"' : ''}/>`).join('')}</svg>`;
  window.Marks = { draw, html, has: n => !!(G[n] || M[n]) };
  document.querySelectorAll('[data-mk]').forEach(e => e.innerHTML = html(e.dataset.mk));
})();
