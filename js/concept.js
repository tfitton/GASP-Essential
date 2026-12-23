/* GASP! Essential · free concept page: the dot-board and shop sign that take the visitor's company name, and the before/after shop. */
(() => {
  const $ = s => document.querySelector(s);
  const DEFAULT = 'Your brand';

  /* 5x7 dot font, one byte per column, lowest bit at the top. Starts at the space character. */
  const FONT = ('0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649562050 0000070300 001C224100 0041221C00 2A1C7F1C2A 08083E0808 0000603000 0808080808 0000606000 2010080402 ' +
    '3E5149453E 00427F4000 7249494946 2141494D33 1814127F10 2745454539 3C4A494931 4121110907 3649494936 464949291E 0000140000 0040340000 0814224100 1414141414 0041221408 0201590906 3E415D594E ' +
    '7C1211127C 7F49494936 3E41414122 7F4141413E 7F49494941 7F09090901 3E41415173 7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F021C027F 7F0408107F 3E4141413E 7F09090906 3E4151215E 7F09192946 2649494932 03017F0103 3F4040403F 1F2040201F 3F4038403F 6314081463 0304780403 6159494D43')
    .split(' ').map(h => h.match(/../g).map(b => parseInt(b, 16)));
  const plain = s => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u2013\u2014]/g, '-').replace(/\u00df/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toUpperCase().replace(/[^ -Z]/g, ' ').replace(/\s+/g, ' ').trim();

  /* break into lines of at most n characters, or null when it needs more than max lines */
  const wrap = (t, n, max) => {
    const out = [];
    for (let w of t.split(' ')) {
      const last = out[out.length - 1];
      if (last !== undefined && (last + ' ' + w).length <= n) { out[out.length - 1] = last + ' ' + w; continue; }
      if (w.length > n) return null;
      out.push(w);
    }
    return out.length <= max ? out : null;
  };
  const fit = t => {
    if (t.length <= 5) return { lines: [t], cols: 63, rows: 19, k: 2 };
    for (const [n, max, cols, rows] of [[10, 2, 63, 19], [13, 2, 81, 24], [16, 3, 99, 30], [20, 3, 123, 37]]) {
      const lines = wrap(t, n, max); if (lines) return { lines, cols, rows, k: 1 };
    }
    const words = t.split(' ').flatMap(w => w.match(/.{1,20}/g) || []);
    while (words.length > 1 && !wrap(words.join(' '), 20, 3)) words.pop();
    return { lines: wrap(words.join(' '), 20, 3), cols: 123, rows: 37, k: 1 };
  };

  const dots = $('#dots'), board = $('#board-svg'), off = $('#dots-off');
  const draw = (text, sweep) => {
    if (!dots) return;
    const { lines, cols, rows, k } = fit(plain(text) || plain(DEFAULT));
    board.setAttribute('viewBox', `0 0 ${cols} ${rows}`);
    off.setAttribute('width', cols); off.setAttribute('height', rows);
    const h = (lines.length * 9 - 2) * k, top = Math.floor((rows - h) / 2);
    let svg = '';
    lines.forEach((line, r) => {
      const left = Math.floor((cols - (line.length * 6 - 1) * k) / 2);
      [...line].forEach((ch, i) => (FONT[ch.charCodeAt(0) - 32] || FONT[0]).forEach((bits, c) => {
        for (let y = 0; y < 7; y++) if (bits >> y & 1) for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) {
          const x = left + (i * 6 + c) * k + a;
          svg += `<circle cx="${x + .5}" cy="${top + (r * 9 + y) * k + b + .5}" r=".41"${sweep ? ` style="--c:${x}"` : ''}/>`;
        }
      }));
    });
    dots.classList.toggle('sweep', !!sweep);
    dots.innerHTML = svg;
  };

  const signs = [...document.querySelectorAll('.shop-name')];
  const paint = text => {
    const t = text.length > 26 ? text.slice(0, 25).trim() + '\u2026' : text;
    signs.forEach(s => { s.textContent = t; s.setAttribute('font-size', Math.min(+s.dataset.max, +s.dataset.w / (t.length * .56)).toFixed(1)); });
  };

  const field = $('form.lead [name=company]');
  const co = (new URLSearchParams(location.search).get('co') || '').replace(/[<>{}$]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  const start = co && !/^(your )?company( name)?$/i.test(co) ? co : DEFAULT;
  draw(start, true); paint(start);
  if (field) field.addEventListener('input', () => { const v = field.value.trim() || start; draw(v); paint(v); });

  const range = $('#ba-range'), ba = $('.ba');
  if (range) { const set = () => { ba.style.setProperty('--x', range.value + '%'); range.setAttribute('aria-valuetext', `${100 - range.value}% designed`); }; range.addEventListener('input', set); set(); }
})();
