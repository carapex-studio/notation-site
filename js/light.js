/* The light site: the step in the middle of the screen sets the tablet's state; CSS draws the rest. */
{
  const stage = document.getElementById('stage'), dev = document.getElementById('dev');
  const steps = [...document.querySelectorAll('.step')], fill = document.getElementById('railfill');
  const tap = document.getElementById('tap'), scr = document.getElementById('scr');
  const fit = () => { const k = stage.clientWidth / 840; dev.style.transform = 'scale(' + k + ')'; };
  const ro = new ResizeObserver(fit); ro.observe(stage); fit();
  const taps = {2: 'newbtn', 3: 'create', 8: 'impbtn'};
  let cur = 0;
  const tapAt = id => {
    const el = document.getElementById(id); if (!el) return;
    const a = el.getBoundingClientRect(), b = scr.getBoundingClientRect(), k = stage.clientWidth / 840;
    tap.style.left = ((a.left + a.width / 2 - b.left) / k) + 'px'; tap.style.top = ((a.top + a.height / 2 - b.top) / k) + 'px';
    tap.classList.remove('go', 'hold'); void tap.offsetWidth; tap.classList.add('go'); if (id === 'newbtn') tap.classList.add('hold'); // the card opens on a hold
  };
  // Real captures drop in as files: name one here (landscape, 3392 x 2400, .webp) and it covers the
  // drawing for that step. A step left out keeps the drawing.  e.g. 1: 'assets/light/01-home.webp'
  const SHOTS = {};
  let shot = null;
  const showShot = n => {
    if (!SHOTS[n]) { if (shot) shot.style.opacity = 0; return; }
    if (!shot) { shot = document.createElement('img'); shot.className = 'shot'; shot.alt = ''; scr.insertBefore(shot, tap); }
    shot.onload = () => { if (cur === n) shot.style.opacity = 1; }; shot.src = SHOTS[n];
  };
  const set = n => {
    if (n === cur) return;
    const fwd = n > cur; cur = n;
    stage.className = 'stage ' + Array.from({length: n}, (_, i) => 's' + (i + 1)).join(' ');
    steps.forEach(s => { const v = +s.dataset.s; s.classList.toggle('on', v === n); s.classList.toggle('done', v < n); });
    showShot(n);
    if (fwd && taps[n]) tapAt(taps[n]);
  };
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) set(+e.target.dataset.s); }), {rootMargin: '-45% 0px -45% 0px'});
  steps.forEach(s => io.observe(s));
  const box = document.getElementById('steps');
  const onScroll = () => { const r = box.getBoundingClientRect(), mid = innerHeight / 2; fill.style.height = Math.max(0, Math.min(r.height, mid - r.top)) + 'px'; };
  addEventListener('scroll', onScroll, {passive: true}); onScroll();
  const sig = document.getElementById('sig');
  const so = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) sig.classList.add('on'); }), {threshold: .6});
  so.observe(sig);
  set(1);
}
