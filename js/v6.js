/* GASP! Essential site v6: reveals, the scroll-drawn ribbon, the agent roster, the phone menu,
   ?name= / ?co= personalisation and the count-up numbers. No dependencies. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const nav = $('#nav'), menu = $('.menu'), sheet = $('#menu-sheet');

  /* Neue Haas Grotesk (Halyard on the concept page) comes from the Adobe Fonts kit; if it does not arrive, tune the fallback so nothing overflows */
  const adobe = () => [...document.fonts].some(f => /halyard|haas/.test(f.family) && f.status !== 'error');
  const tune = () => document.documentElement.classList.toggle('no-adobe', !adobe());
  if (document.fonts) { tune(); document.fonts.ready.then(() => { tune(); requestAnimationFrame(measure); }); }

  /* personalised links from outreach: ?name=Sam&co=Acme */
  const q = new URLSearchParams(location.search);
  const clean = v => (v || '').replace(/[<>{}$]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  const bad = s => !s || /^\$|lead\.|first.?name|company/i.test(s);
  const name = clean(q.get('name')), co = clean(q.get('co'));
  const hi = $('#hi');
  if (hi && !bad(name)) {
    hi.textContent = `${name}, embrace`;
    hi.closest('h1').style.setProperty('--kn', Math.min(1, 12.5 / hi.textContent.length).toFixed(3));
  }
  const who = $('#closeq [data-co]');
  if (who && !bad(co)) who.textContent = co;

  /* menu */
  if (menu && sheet) {
    const set = open => {
      nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', String(open));
      sheet.toggleAttribute('inert', !open);
      if (open) sheet.querySelector('a').focus({ preventScroll: true });
    };
    sheet.setAttribute('inert', '');
    menu.addEventListener('click', () => set(!nav.classList.contains('open')));
    addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); menu.focus(); } });
    $$('a', sheet).forEach(a => a.addEventListener('click', () => set(false)));
  }

  /* things that arrive once they are on screen */
  const show = el => el.classList.add('in');
  const targets = $$('[data-reveal], .u, .cf, .weave-in, .loop');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px', threshold: .08 });
    targets.forEach(el => io.observe(el));
  } else targets.forEach(show);

  /* numbers count up once */
  const runCount = el => {
    const to = +el.dataset.count, suf = el.dataset.suf || '', t0 = performance.now(), dur = calm.matches ? 0 : 1400;
    const step = now => { const k = dur ? Math.max(0, Math.min(1, (now - t0) / dur)) : 1; el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))) + suf; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  if ('IntersectionObserver' in window) {
    const cio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { runCount(e.target); cio.unobserve(e.target); } }), { threshold: .5 });
    $$('[data-count]').forEach(el => cio.observe(el));
  }

  /* the ribbon draws itself as far as you have scrolled */
  const path = $('#ribbon-path'), trail = $('.trail');
  let L = 0, table = [], drawn = 0, goal = 0, top = 0, height = 1;
  function measure() {
    if (!path || !trail || path.getBoundingClientRect().width === 0) { onScroll(); return; }
    const r = trail.getBoundingClientRect(); top = r.top + scrollY; height = r.height;
    if (!L) {
      L = path.getTotalLength(); path.style.strokeDasharray = L; path.style.strokeDashoffset = L;
      let m = -1e9; for (let i = 0; i <= 400; i++) { const l = L * i / 400; m = Math.max(m, path.getPointAtLength(l).y); table.push([l, m]); }
    }
    onScroll();
  }
  const words = $$('#say span'), say = $('#say');
  let lastY = 0;
  function onScroll() {
    const y = scrollY, vh = innerHeight;
    if (nav) nav.classList.toggle('away', y > lastY && y > 500 && !nav.classList.contains('open')); lastY = y;
    if (L) {
      const ty = (y + vh * .86 - top) / height * 4420 + 140;
      let l = 0; for (const [len, my] of table) { if (my <= ty) l = len; else break; }
      goal = l;
    }
    if (say && say.offsetParent) {
      const r = say.getBoundingClientRect(), p = Math.min(1, Math.max(0, (vh * .82 - r.top) / (r.height + vh * .3)));
      const n = Math.round(p * words.length); words.forEach((w, i) => w.classList.toggle('on', i < n));
    }
  }
  function tick() {
    if (L) {
      drawn = calm.matches ? goal : drawn + (goal - drawn) * .075;
      path.style.strokeDashoffset = Math.max(0, L - drawn);
    }
    requestAnimationFrame(tick);
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', measure);
  addEventListener('load', measure);

  /* agents introduce themselves */
  const bubble = $('#bubble');
  if (bubble) $$('.agent').forEach((a, i) => {
    const speak = () => {
      $$('.agent').forEach(x => { x.classList.toggle('on', x === a); x.setAttribute('aria-pressed', String(x === a)); });
      bubble.innerHTML = '<b></b>'; bubble.firstChild.textContent = a.dataset.name; bubble.append(' ' + a.dataset.line);
      bubble.classList.remove('swap'); void bubble.offsetWidth; bubble.classList.add('swap');
    };
    a.addEventListener('mouseenter', speak); a.addEventListener('focus', speak); a.addEventListener('click', speak);
    if (!i) { a.classList.add('on'); a.setAttribute('aria-pressed', 'true'); }
  });

  measure(); if (path) tick();
})();
