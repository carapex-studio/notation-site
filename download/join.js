// Three plain links; this only ticks them. A step ticks the moment it's tapped, before Google's page opens, so closing that
// page, or the whole window, loses nothing. The ticks stay in this browser and nowhere else; where it can't keep them, the
// tab's own history does. A second copy goes straight to the disk, for a browser that is swiped away seconds later. And without this script the links work the same.
(() => {
  const $ = s => document.querySelector(s), KEY = 'notation-join-ticks', S = [1, 2, 3].map(i => $('#s' + i)), R = document.documentElement; let did = new Set(), look = null, keeps = false;
  const read = () => { try { const v = localStorage.getItem(KEY); if (v !== null) return v; const old = +localStorage.getItem('notation-join'); return old > 1 ? '123'.slice(0, old - 1) : ''; } catch (_) { return ''; } }; // the page before this one kept the step you were on
  const add = v => { did = new Set([...did, ...String(v || '')].map(Number).filter(n => n > 0 && n < 4)); show(); }, load = () => add(read() + ((history.state || {}).ticks || ''));
  const disk = (mode, act) => { try { const q = indexedDB.open('notation-join', 1); q.onupgradeneeded = () => q.result.createObjectStore('t'); q.onsuccess = () => { try { act(q.result.transaction('t', mode, { durability: 'strict' }).objectStore('t')); } catch (_) {} q.result.close(); }; q.onerror = e => e.preventDefault(); } catch (_) {} };
  try { look = localStorage.getItem('notation-look'); localStorage.setItem(KEY + '-try', 1); localStorage.removeItem(KEY + '-try'); keeps = true; } catch (_) {}
  if (!look && matchMedia('(prefers-color-scheme: dark)').matches && !new URLSearchParams(location.search).get('theme')) { R.dataset.theme = R.dataset.theme || 'frost'; R.setAttribute('data-night', ''); }
  const words = S.map(s => s.querySelector('.lb').textContent);
  function show() {
    const at = [1, 2, 3].find(i => !did.has(i));
    S.forEach((s, i) => { const d = did.has(i + 1); s.classList.toggle('did', d); s.classList.toggle('at', i + 1 === at); s.querySelector('.num').textContent = d ? '✓' : i + 1; s.querySelector('.lb').textContent = words[i] + (d ? ' again' : ''); });
  }
  function tick(n) {
    if (did.has(n)) return; did.add(n); const v = [...did].sort().join('');
    try { localStorage.setItem(KEY, v); } catch (_) {} try { history.replaceState({ ...history.state, ticks: v }, ''); } catch (_) {}
    disk('readwrite', t => t.put(v, 1)); show(); $('#told').textContent = `Step ${n} opened`;
  }
  S.forEach((s, i) => { const a = s.querySelector('.go'); a.addEventListener('click', () => tick(i + 1)); a.addEventListener('auxclick', e => e.button === 1 && tick(i + 1)); });
  addEventListener('pageshow', load); addEventListener('storage', load); document.addEventListener('visibilitychange', () => document.hidden || load());
  $('.kept').hidden = !keeps; $('#inapp').hidden = !/; wv\)|Instagram|FBAN|FBAV/.test(navigator.userAgent); load(); disk('readonly', t => { const g = t.get(1); g.onsuccess = () => add(g.result); });
})();
