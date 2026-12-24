// One step in front at a time. A step's button opens Google's page; the next step waits here. The place is kept in this
// browser and nowhere else. Without this script the page shows all three steps, one under another.
(() => {
  const $ = s => document.querySelector(s), KEY = 'notation-join', S = [1, 2, 3, 4].map(i => $('#s' + i)), way = $('#way'), NAMES = ['Group', 'Tester', 'Install']; let at = 1;
  const R = document.documentElement; let look = null; try { look = localStorage.getItem('notation-look'); at = Math.min(4, Math.max(1, +localStorage.getItem(KEY) || 1)); } catch (_) {}
  if (!look && matchMedia('(prefers-color-scheme: dark)').matches && !new URLSearchParams(location.search).get('theme')) { R.dataset.theme = R.dataset.theme || 'frost'; R.setAttribute('data-night', ''); }
  const dots = NAMES.map((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<i aria-hidden="true"></i><span>${n}</span>`; b.onclick = () => go(i + 1, true); way.append(b); return b; });
  function show() { S.forEach((s, i) => s.classList.toggle('on', i + 1 === at)); dots.forEach((b, i) => { b.className = i + 1 < at ? 'done' : ''; b.disabled = i + 1 > at; b.querySelector('i').textContent = i + 1 < at ? '✓' : i + 1; b.setAttribute('aria-label', `Step ${i + 1}, ${NAMES[i]}${i + 1 < at ? ', done' : ''}`); i + 1 === at ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); }); $('#back').hidden = at === 1; $('#back').textContent = at === 4 ? 'Back to step 3' : 'Back a step'; $('#next').hidden = at === 4; }
  function go(n, focus) { asks(0); answered(false); at = Math.min(4, Math.max(1, n)); try { localStorage.setItem(KEY, at); } catch (_) {} show(); $('#told').textContent = at < 4 ? `Step ${at} of 3` : 'All three steps done'; if (focus) S[at - 1].querySelector('h2').focus({ preventScroll: true }); }
  // after Google's page: how did it go? Only a yes moves on
  const asks = n => { S.slice(0, 2).forEach((s, i) => { s.querySelector('.went').hidden = n !== i + 1; s.querySelector('.act>a.go').hidden = n === i + 1; }); $('#nav').classList.toggle('asking', !!n); }, answered = on => { $('#answer').hidden = !on; $('#s2 .hint').hidden = on; };
  S.slice(0, 2).forEach((s, i) => { s.querySelector('.act>a.go').addEventListener('click', () => setTimeout(() => { asks(i + 1); s.querySelector('.yes').focus({ preventScroll: true }); }, 700)); s.querySelector('.yes').onclick = () => go(i + 2, true); });
  $('#no').onclick = () => { asks(0); answered(true); $('#told').textContent = $('#answer').textContent; $('#s2 .act>a.go').focus({ preventScroll: true }); };
  S[2].querySelector('.go').addEventListener('click', () => { try { localStorage.setItem(KEY, 4); } catch (_) {} setTimeout(() => go(4, true), 700); }); // it's waiting when they come back
  $('#back').onclick = () => go(at - 1, true); $('#next').onclick = () => go(at + 1, true); way.hidden = $('#nav').hidden = false; show();
})();
