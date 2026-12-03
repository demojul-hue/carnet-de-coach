/* Mode Nuit : un ciel étoilé par page, avec une Voie lactée propre à chaque onglet */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const vp = $('.viewport'); if (!vp) return;
  const W = 390, H = 844;
  const rnd = (i) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
  const spd = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s')) || 1;

  // Constellations : étoiles (x, y en 0..1, éclat) et traits
  const C = {
    orion: { n: 'Orion', s: [[.45, .02, 2], [.22, .14, 3], [.66, .18, 2.4], [.38, .5, 2.2], [.46, .47, 2.2], [.54, .44, 2.2], [.3, .86, 2.2], [.72, .8, 3], [.5, .6, 1.2], [.5, .66, 1]], l: [[0, 1], [0, 2], [1, 3], [2, 5], [3, 4], [4, 5], [3, 6], [5, 7], [4, 8], [8, 9]] },
    ourse: { n: 'Grande Ourse', s: [[0, .32, 2.4], [.18, .26, 2.2], [.34, .3, 2.2], [.48, .38, 1.8], [.5, .62, 2.2], [.8, .68, 2.4], [.84, .42, 2.4]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] },
    cassiopee: { n: 'Cassiopée', s: [[0, .2, 2.2], [.24, .6, 2.4], [.48, .32, 2.6], [.7, .66, 2.2], [.94, .26, 2.2]], l: [[0, 1], [1, 2], [2, 3], [3, 4]] },
    cygne: { n: 'Cygne', s: [[.5, .02, 3], [.5, .36, 2.4], [.5, .62, 1.6], [.5, .96, 2.2], [.12, .3, 2], [.88, .46, 2], [.28, .33, 1.2], [.7, .41, 1.2]], l: [[0, 1], [1, 2], [2, 3], [4, 6], [6, 1], [1, 7], [7, 5]] },
    scorpion: { n: 'Scorpion', s: [[.06, .04, 1.8], [.02, .2, 1.8], [.14, .16, 2], [.26, .26, 3], [.34, .38, 1.8], [.42, .52, 1.8], [.48, .66, 1.8], [.56, .8, 2], [.7, .88, 2], [.84, .84, 2], [.9, .72, 2.2], [.84, .62, 1.6]], l: [[0, 2], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11]] },
    lyre: { n: 'Lyre', s: [[.3, .04, 3.2], [.42, .34, 1.8], [.62, .3, 1.8], [.72, .82, 2], [.52, .86, 2], [.16, .22, 1.4]], l: [[0, 1], [0, 2], [1, 2], [2, 3], [3, 4], [4, 1], [0, 5]] }
  };
  // Une page = une constellation, une planète, une Voie lactée (angle, teinte)
  const PAGES = {
    jour: { c: 'orion', box: [36, 300, 170, 230], p: 'saturne', pp: [372, 480, 30], mw: [-28, '160,140,255'] },
    plan: { c: 'ourse', box: [170, 120, 190, 120], p: 'lune', pp: [70, 560, 40], mw: [18, '120,170,255'] },
    muscu: { c: 'cassiopee', box: [190, 130, 170, 100], p: 'mars', pp: [356, 112, 16], mw: [-60, '255,150,130'] },
    nutrition: { c: 'cygne', box: [210, 300, 150, 190], p: 'jupiter', pp: [400, 560, 62], mw: [62, '255,210,160'] },
    progres: { c: 'scorpion', box: [200, 520, 170, 230], p: 'neptune', pp: [372, 168, 22], mw: [-12, '110,200,230'] },
    moi: { c: 'lyre', box: [220, 230, 130, 140], p: 'terre', pp: [398, 330, 48], mw: [40, '200,160,255'] }
  };

  function planet(k, x, y, r, id) {
    const g = (stops) => stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
    const shade = `<radialGradient id="${id}sh" cx=".32" cy=".3" r=".9">${g([[0, 'rgba(255,255,255,.0)'], [.55, 'rgba(0,0,0,.05)'], [1, 'rgba(0,0,0,.72)']])}</radialGradient>`;
    if (k === 'saturne') return `<defs><linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1">${g([[0, '#E9D3A6'], [.35, '#C9A46A'], [.5, '#E3C78E'], [.7, '#B48A52'], [1, '#D8BB86']])}</linearGradient>${shade}</defs>
      <g transform="translate(${x} ${y}) rotate(-18)"><ellipse rx="${r * 2.1}" ry="${r * .5}" fill="none" stroke="rgba(230,210,170,.55)" stroke-width="${r * .18}"/><ellipse rx="${r * 1.7}" ry="${r * .38}" fill="none" stroke="rgba(230,210,170,.3)" stroke-width="${r * .08}"/>
      <circle r="${r}" fill="url(#${id}b)"/><circle r="${r}" fill="url(#${id}sh)"/><path d="M ${-r * 2.1} 0 A ${r * 2.1} ${r * .5} 0 0 0 ${r * 2.1} 0" fill="none" stroke="rgba(230,210,170,.6)" stroke-width="${r * .18}"/></g>`;
    if (k === 'lune') return `<defs><radialGradient id="${id}b" cx=".4" cy=".4" r=".7">${g([[0, '#F4F1E8'], [1, '#B9B6AE']])}</radialGradient><mask id="${id}m"><rect x="${x - r * 2}" y="${y - r * 2}" width="${r * 4}" height="${r * 4}" fill="#fff"/><circle cx="${x + r * .55}" cy="${y - r * .2}" r="${r * .95}" fill="#000"/></mask></defs>
      <g mask="url(#${id}m)"><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}b)"/><circle cx="${x - r * .35}" cy="${y + r * .3}" r="${r * .14}" fill="rgba(0,0,0,.12)"/><circle cx="${x - r * .6}" cy="${y - r * .25}" r="${r * .09}" fill="rgba(0,0,0,.1)"/></g><circle cx="${x}" cy="${y}" r="${r * 1.6}" fill="url(#${id}glow)" opacity=".5"/><defs><radialGradient id="${id}glow">${g([[0, 'rgba(244,241,232,.18)'], [1, 'rgba(244,241,232,0)']])}</radialGradient></defs>`;
    if (k === 'mars') return `<defs><radialGradient id="${id}b" cx=".35" cy=".35" r=".8">${g([[0, '#F08A5D'], [.6, '#C2471F'], [1, '#6E220C']])}</radialGradient></defs><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}b)"/><ellipse cx="${x - r * .2}" cy="${y - r * .78}" rx="${r * .35}" ry="${r * .12}" fill="rgba(255,255,255,.55)"/>`;
    if (k === 'jupiter') { let bands = ''; [[-.62, .1, '#C79A6B'], [-.35, .14, '#E8D3B4'], [-.12, .12, '#B5835A'], [.12, .16, '#E9D9BF'], [.38, .12, '#C08C62'], [.6, .1, '#DCC3A0']].forEach(([o, h, c]) => { bands += `<rect x="${x - r}" y="${y + o * r}" width="${r * 2}" height="${h * r * 2}" fill="${c}"/>`; });
      return `<defs><clipPath id="${id}c"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>${shade}</defs><g clip-path="url(#${id}c)"><rect x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" fill="#D9BF9A"/>${bands}<ellipse cx="${x + r * .3}" cy="${y + r * .3}" rx="${r * .2}" ry="${r * .11}" fill="#B4482A"/></g><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}sh)"/>`; }
    if (k === 'neptune') return `<defs><radialGradient id="${id}b" cx=".35" cy=".35" r=".8">${g([[0, '#8FD3F0'], [.6, '#2F6FB8'], [1, '#0E2453']])}</radialGradient></defs><g transform="translate(${x} ${y}) rotate(24)"><circle r="${r}" fill="url(#${id}b)"/><ellipse rx="${r * 1.8}" ry="${r * .32}" fill="none" stroke="rgba(170,215,240,.35)" stroke-width="1.2"/></g>`;
    if (k === 'terre') return `<defs><radialGradient id="${id}b" cx=".35" cy=".35" r=".85">${g([[0, '#7FC4E8'], [.55, '#2A6FA8'], [1, '#0C2340']])}</radialGradient><clipPath id="${id}c"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>${shade}</defs><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}b)"/><g clip-path="url(#${id}c)" fill="#6E9F5A" opacity=".85"><path d="M ${x - r * .6} ${y - r * .3} q ${r * .3} ${-r * .4} ${r * .7} ${-r * .1} q ${r * .1} ${r * .4} ${-r * .3} ${r * .6} z"/><path d="M ${x + r * .1} ${y + r * .2} q ${r * .5} ${-r * .1} ${r * .6} ${r * .4} q ${-r * .4} ${r * .3} ${-r * .6} ${-r * .1} z"/></g><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}sh)"/><circle cx="${x}" cy="${y}" r="${r + 2}" fill="none" stroke="rgba(140,200,255,.35)" stroke-width="2"/><circle cx="${x + r * 1.7}" cy="${y - r * 1.2}" r="${r * .22}" fill="#CFCBC2"/>`;
    return '';
  }

  function sky(id) {
    const P = PAGES[id]; if (!P) return '';
    const seed = Object.keys(PAGES).indexOf(id) * 1000 + 7;
    const uid = 'sk' + id;
    // Voie lactée : bande diffuse + amas d'étoiles serrées le long de la bande
    const [ang, rgb] = P.mw;
    let dense = '';
    for (let i = 0; i < 260; i++) {
      const u = rnd(seed + i) * 1.4 - .2, v = (rnd(seed + i + 500) + rnd(seed + i + 900) - 1) * 0.14;
      dense += `<circle cx="${(u * W).toFixed(1)}" cy="${(H / 2 + v * H).toFixed(1)}" r="${(0.3 + rnd(seed + i + 50) * 0.7).toFixed(2)}" fill="rgba(255,255,255,${(0.25 + rnd(seed + i + 70) * 0.5).toFixed(2)})"/>`;
    }
    let field = '';
    for (let i = 0; i < 120; i++) {
      const big = rnd(seed + i + 3000) > 0.94;
      field += `<circle class="sk-tw" cx="${(rnd(seed + i + 1000) * W).toFixed(1)}" cy="${(rnd(seed + i + 2000) * H * 1.4).toFixed(1)}" r="${big ? 1.5 : (0.4 + rnd(seed + i + 4000) * 0.8).toFixed(2)}" fill="${big && rnd(seed + i) > .5 ? '#FFDCCB' : '#F4F1E8'}" style="animation-delay:-${(rnd(seed + i + 5000) * 4).toFixed(2)}s;animation-duration:${(2 + rnd(seed + i + 6000) * 3).toFixed(2)}s"/>`;
    }
    const c = C[P.c], [bx, by, bw, bh] = P.box;
    const sx = (p) => (bx + p[0] * bw).toFixed(1), sy = (p) => (by + p[1] * bh).toFixed(1);
    const lines = c.l.map(([a, b], i) => `<path class="sk-line" pathLength="1" d="M ${sx(c.s[a])} ${sy(c.s[a])} L ${sx(c.s[b])} ${sy(c.s[b])}" style="animation-delay:${(0.5 + i * 0.12).toFixed(2)}s"/>`).join('');
    const stars = c.s.map((p, i) => `<g class="sk-cs" style="animation-delay:${(0.2 + i * 0.07).toFixed(2)}s"><circle cx="${sx(p)}" cy="${sy(p)}" r="${(p[2] * 2.6).toFixed(1)}" fill="url(#${uid}halo)"/><circle cx="${sx(p)}" cy="${sy(p)}" r="${(p[2] * 0.62).toFixed(2)}" fill="#FFF7EC"/></g>`).join('');
    const last = c.s[c.s.length - 1], lbx = bx + bw * 0.02, lby = by + bh + 22;
    return `<svg class="sk" viewBox="0 0 ${W} ${H * 1.4}" width="${W}" height="${H * 1.4}" aria-hidden="true">
      <defs>
        <radialGradient id="${uid}halo">${'<stop offset="0" stop-color="rgba(255,240,225,.55)"/><stop offset="1" stop-color="rgba(255,240,225,0)"/>'}</radialGradient>
        <linearGradient id="${uid}mw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(${rgb},0)"/><stop offset=".42" stop-color="rgba(${rgb},.10)"/><stop offset=".5" stop-color="rgba(255,240,230,.16)"/><stop offset=".58" stop-color="rgba(${rgb},.10)"/><stop offset="1" stop-color="rgba(${rgb},0)"/></linearGradient>
        <filter id="${uid}blur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
      </defs>
      <g class="sk-mw" transform="rotate(${ang} ${W / 2} ${H / 2})">
        <rect x="-300" y="${H / 2 - 190}" width="${W + 600}" height="380" fill="url(#${uid}mw)"/>
        <g filter="url(#${uid}blur)" opacity=".55"><ellipse cx="${W * .3}" cy="${H / 2 - 10}" rx="160" ry="34" fill="rgba(${rgb},.35)"/><ellipse cx="${W * .75}" cy="${H / 2 + 12}" rx="130" ry="26" fill="rgba(255,235,220,.25)"/><ellipse cx="${W * .52}" cy="${H / 2 + 4}" rx="90" ry="10" fill="rgba(20,12,30,.8)"/></g>
        <g>${dense}</g>
      </g>
      <g class="sk-field">${field}</g>
    </svg>`;
  }

  // calque du ciel, derrière les écrans
  const layer = document.createElement('div');
  layer.className = 'sky-layer'; layer.setAttribute('aria-hidden', 'true');
  vp.insertBefore(layer, vp.firstChild);
  let curId = null, curScreen = null;
  const onScroll = () => { const sv = layer.lastElementChild; if (sv && curScreen) sv.style.transform = `translateY(${(-curScreen.scrollTop * 0.12).toFixed(1)}px)`; };
  function show(id) {
    if (vp.dataset.bg !== 'nuit' || !PAGES[id]) { layer.innerHTML = ''; curId = null; return; }
    if (id === curId) return;
    curId = id;
    const holder = document.createElement('div'); holder.className = 'sk-holder';
    holder.innerHTML = sky(id);
    const old = [...layer.children];
    layer.appendChild(holder);
    const s = spd();
    holder.animate([{ opacity: 0, transform: 'scale(1.06) rotate(-2deg)' }, { opacity: 1, transform: 'none' }], { duration: 1400 * s, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both' });
    old.forEach((o) => o.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.97) rotate(2deg)' }], { duration: 900 * s, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' }).onfinish = () => o.remove());
    if (curScreen) curScreen.removeEventListener('scroll', onScroll);
    curScreen = $('#s-' + id);
    if (curScreen) { curScreen.addEventListener('scroll', onScroll, { passive: true }); onScroll(); }
  }
  const activeId = () => { const a = $('.screen.active'); return a ? a.id.replace(/^s-/, '') : null; };
  new MutationObserver(() => show(activeId())).observe(vp, { subtree: true, attributes: true, attributeFilter: ['class'] });
  new MutationObserver(() => { curId = null; show(activeId()); }).observe(vp, { attributes: true, attributeFilter: ['data-bg'] });
  show(activeId());
  window.TempoSky = { show, sky };
})();
