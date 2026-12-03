/* Aujourd'hui · v3 : ta semaine d'un coup d'œil, le pourquoi de la séance, la voix du coach signée, états cohérents */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const jour = $('#s-jour'); if (!jour) return;
  const spd = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s')) || 1;
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const A = (el, kf, o = {}) => el && el.animate(kf, { duration: rm ? 1 : (o.d || 600) * spd(), delay: rm ? 0 : (o.delay || 0) * spd(), easing: o.e || 'cubic-bezier(.16,1,.3,1)', fill: 'both' });

  // 1. Un seul état à la fois : sans plan, le Plan affiche son écran vide ; avec plan, tout revient
  const syncNoPlan = () => $('.viewport').classList.toggle('no-plan', jour.dataset.state !== 'plan');
  new MutationObserver(syncNoPlan).observe(jour, { attributes: true, attributeFilter: ['data-state'] });

  // 2. Ta semaine, d'un coup d'œil
  const V = window.TempoVrai || {};
  // vraie semaine du plan (app/src/v2/vrai.ts) : fait, aujourd'hui, à venir, manqué
  const WK = V.semaine || [];
  const fr = (n) => (n % 1 ? n.toFixed(1).replace('.', ',') : String(n));
  const done = WK.filter((d) => d[3] === 'done').reduce((s, d) => s + d[1], 0), tot = WK.reduce((s, d) => s + d[1], 0);
  const nDone = WK.filter((d) => d[3] === 'done').length, nAll = WK.filter((d) => d[1]).length;
  const anchor = $('#s-jour > .sec-h[data-show~="plan"]');
  if (anchor && WK.length) anchor.insertAdjacentHTML('beforebegin', `
    <section class="wk7" data-show="plan" aria-label="Ta semaine">
      <div class="sec-h"><span class="mono">Ta semaine</span><span class="mono"><b class="ink">${fr(done)}</b> / ${fr(tot)} km · ${nDone} sur ${nAll} sorties</span></div>
      <button type="button" class="wk7-row" data-tab="plan" aria-label="Voir le plan de la semaine : ${fr(done)} sur ${fr(tot)} kilomètres">
        ${WK.map(([d, km, f, st]) => `<span class="wk7-d ${st} fam-${f}"><span class="wk7-c">${km ? `<i class="wk7-b" style="height:${Math.max(14, km / 18 * 100).toFixed(0)}%"></i>` : '<i class="wk7-r"></i>'}</span><b>${d}</b><small>${st === 'today' ? 'auj.' : km ? fr(km) : '—'}</small></span>`).join('')}
      </button>
      <div class="wk7-p" aria-hidden="true"><i style="width:${(done / tot * 100).toFixed(1)}%"></i></div>
    </section>`);

  // 3. Pourquoi cette séance, et à quoi on reconnaît qu'elle est réussie
  const kv = $('#card-today .card-kv');
  const x = V.seance, P = V.profil && V.profil.EP && V.profil.EP.paces;
  const mm = (v) => `${Math.floor(v / 60)}:${String(Math.round(v % 60)).padStart(2, '0')}`;
  const WHY = {
    facile: ['Du volume facile : il construit l’endurance sans laisser de fatigue pour la séance suivante.', [P ? `Allure entre ${mm(P.E[0])} et ${mm(P.E[1])}/km` : 'Allure facile', x && x.hr ? x.hr : 'Tu peux parler en courant']],
    longue: ['La sortie longue développe l’endurance musculaire et l’économie de course.', ['Départ lent, allure facile tout du long', x && x.hr ? x.hr : 'Cardio stable', 'Tu finis sans avoir puisé dans tes réserves']],
    seuil: ['Courir autour du seuil le fait reculer : tu tiendras une allure plus rapide plus longtemps.', [P ? `Blocs à ${mm(P.T)}/km ±5 s` : 'Blocs réguliers', x && x.hr ? x.hr : 'Cardio stable sur les blocs', 'Le dernier bloc n’est pas plus rapide']],
    vo2: ['Des répétitions près de la VMA accumulent du temps près de la VO2 max, le stimulus qui la développe.', [P ? `Répétitions à ${mm(P.I)}/km ±3 s` : 'Répétitions régulières', 'Récupérations respectées', 'Tu pourrais en faire une de plus']],
    course: ['Le jour J : tout ce qui a été construit.', ['Départ à l’allure prévue, pas plus vite', 'Ravitaillement testé à l’entraînement']]
  };
  const wy = x && WHY[x.f];
  if (kv && wy) kv.insertAdjacentHTML('afterend', `
    <div class="why-box">
      <div class="why-k"><span class="mono">Pourquoi</span><p>${wy[0]}</p></div>
      <div class="why-k"><span class="mono">Réussie si</span><ul>${wy[1].map((t) => `<li>${t}</li>`).join('')}</ul></div>
    </div>`);

  // 4. La voix du coach, signée
  $$('#s-jour > p.coach').forEach((p) => {
    const l = document.createElement('span');
    l.className = 'coach-sig mono reveal';
    if (p.dataset.show) l.dataset.show = p.dataset.show;
    l.textContent = 'Le coach · d\'après tes 7 dernières séances';
    p.before(l);
  });


  // 5. Toucher une séance passée : le détail, le verdict expliqué, la science et sa source
  const SRC = {
    seiler: 'Seiler 2010, Int J Sports Physiol Perform 5:276-291',
    esteve: 'Esteve-Lanao et al. 2007, J Strength Cond Res 21:943-949',
    billat: 'Billat 2001, Sports Med 31:13-31',
    coyle: 'Coyle et González-Alonso 2001, Exerc Sport Sci Rev 29:88-92',
    midgley: 'Midgley, McNaughton et Jones 2007, Sports Med 37:857-880',
    mujika: 'Mujika et Padilla 2000, Sports Med 30:79-87',
    jones: 'Jones et Carter 2000, Sports Med 29:373-386',
    maunder: 'Maunder et al. 2021, Sports Med 51:1619-1628',
    friel: 'Friel 2016, The Triathlete’s Training Bible (repère de terrain)'
  };
  // détail des dernières séances : ce qui a fonctionné, ce qui a manqué, le conseil (core/qualite.ts)
  const D = (V.debrief || []).map((x) => ({ k: x.d + ' · ' + x.t.toLowerCase(), plus: x.plus || [], moins: x.moins || [], why: x.conseil || '' }));
  const DF = D;
  const sheet = $('#sheet'), scrim = $('#scrim');
  function openDetail(title, verdict, body) {
    $('#sheet-k').textContent = title; $('#sheet-t').textContent = verdict; $('#sheet-b').innerHTML = body;
    sheet.hidden = false; scrim.hidden = false;
    A(scrim, [{ opacity: 0 }, { opacity: 1 }], { d: 400 });
    A(sheet, [{ transform: 'translateY(100%)' }, { transform: 'none' }], { d: 620, e: 'cubic-bezier(.2,.9,.25,1)' });
    $$('#sheet-b > *').forEach((el, i) => A(el, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { d: 600, delay: 180 + i * 70 }));
    $('#sheet-close').focus({ preventScroll: true });
  }
  document.addEventListener('click', (e) => {
    const c = e.target.closest('#debrief .dcard, #debrief-free .dcard'); if (!c) return;
    e.stopPropagation();
    const free = !!c.closest('#debrief-free'), i = $$('.dcard', c.parentElement).indexOf(c);
    const x = (free ? DF : D)[i]; if (!x) return;
    const verdict = (c.querySelector('.verdict-w') || {}).textContent || '';
    openDetail(x.k, verdict, `${x.plus.map((t) => `<p>✓ ${t}</p>`).join('')}${x.moins.map((t) => `<p>! ${t}</p>`).join('')}${x.why ? `<p class="serif">${x.why}</p>` : ''}<p class="src">Type de séance déduit de tes données (cardio, allures, durée). Repères : Seiler 2010, Billat 2001, Jones et Carter 2000 ; seuils de dérive et de durée : règles de terrain.</p>`);
  }, true);

  // entrée animée quand Aujourd'hui s'ouvre
  const enter = () => {
    $$('.wk7-b, .wk7-r', jour).forEach((b, i) => A(b, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { d: 700, delay: 500 + i * 60, e: 'cubic-bezier(.34,1.56,.64,1)' }));
    A($('.wk7-p i', jour), [{ transform: 'scaleX(0)' }, { transform: 'none' }], { d: 1100, delay: 700, e: 'cubic-bezier(.7,0,.2,1)' });
    $$('.why-k', jour).forEach((w, i) => A(w, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { d: 700, delay: 1500 + i * 120 }));
  };
  let was = false;
  new MutationObserver(() => { const on = jour.classList.contains('active'); if (on && !was) enter(); was = on; }).observe(jour, { attributes: true, attributeFilter: ['class'] });
  if (jour.classList.contains('active')) { was = true; enter(); }
  syncNoPlan();
})();
