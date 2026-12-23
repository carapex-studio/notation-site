// Shared: menu, top bar, reveal on scroll.
(() => {
  const bar = document.querySelector('.bar');
  const burger = document.querySelector('.burger');
  if (burger) burger.addEventListener('click', () => {
    const open = bar.classList.toggle('open');
    burger.setAttribute('aria-expanded', open);
  });
  document.querySelectorAll('.menu a').forEach(a => a.addEventListener('click', () => {
    bar.classList.remove('open');
    burger && burger.setAttribute('aria-expanded', 'false');
  }));
  // the wash behind the bar only appears once content actually slides under it;
  // during the home page's pinned story nothing does, so the bar stays part of the page
  const story = document.getElementById('story');
  const onScroll = () => {
    if (!bar) return;
    const pinned = story && scrollY < story.offsetTop + story.offsetHeight - innerHeight;
    bar.classList.toggle('scrolled', scrollY > 8 && !pinned);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // inner pages: the header is paper (ink.js loads after this file, so wait for the page)
  addEventListener('DOMContentLoaded', () => {
    const c = document.querySelector('.page-ink'), page = c && c.parentElement;
    if (!c || !window.NotationInk) return;
    const inHead = e => e.clientY - c.getBoundingClientRect().top < c.offsetHeight && !e.target.closest('a,button,input,label,summary,details,pre,p,h1,h2,h3,li,b,span,blockquote'); // only on empty paper, so text stays selectable
    NotationInk.pad(c, { host: page, dry: 2.4, base: 3.4, active: inHead,
      color: () => getComputedStyle(document.documentElement).getPropertyValue('--text') || '#1B1F24' });
    if (matchMedia('(pointer:fine)').matches) page.addEventListener('pointermove', e => page.classList.toggle('writable', inHead(e)));
  });

  const items = [...document.querySelectorAll('.rise')];
  // what is already on screen when the page opens shows at once; only content further down fades in
  items.filter(el => el.getBoundingClientRect().top < innerHeight * .92).forEach(el => {
    el.style.transition = 'none'; el.classList.add('in');
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = ''; }));
  });
  if (!('IntersectionObserver' in window)) { items.forEach(el => el.classList.add('in')); return; }
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      const s = e.target.querySelector('#scrib');
      if (s) s.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
        { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1100, delay: 250, easing: 'ease-out', fill: 'forwards' });
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
  items.filter(el => !el.classList.contains('in')).forEach((el, i) => { el.style.transitionDelay = (el.parentElement.classList.contains('features') ? (i % 3) * 80 : 0) + 'ms'; io.observe(el); });
})();

// Frame meter for testing on devices: add ?fps to the address. Shows the average and worst
// frame time over the last two seconds while the page is moving, and the share of slow frames.
(() => {
  if (!/[?&]fps\b/.test(location.search)) return;
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:8px;top:76px;z-index:99;font:600 12px/1.35 ui-monospace,monospace;background:rgba(0,0,0,.72);color:#fff;padding:6px 9px;border-radius:8px;pointer-events:none;white-space:pre';
  document.body.appendChild(box);
  let last = 0, ts = [];
  const tick = t => {
    if (last) ts.push([t, t - last]);
    last = t;
    ts = ts.filter(([at]) => t - at < 2000);
    if (ts.length > 5) {
      const d = ts.map(x => x[1]), avg = d.reduce((a, b) => a + b, 0) / d.length, worst = Math.max(...d);
      const budget = Math.min(...d) * 1.8, slow = d.filter(x => x > budget).length / d.length;
      box.textContent = `${(1000 / avg).toFixed(0)} fps  avg ${avg.toFixed(1)} ms\nworst ${worst.toFixed(0)} ms  slow ${(slow * 100).toFixed(0)}%\ndpr ${devicePixelRatio}  ${innerWidth}×${innerHeight}`;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();
