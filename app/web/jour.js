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
  const WK = [
    ['L', 8, 'facile', 'done'], ['M', 12, 'vo2', 'done'], ['M', 0, 'repos', 'rest'], ['J', 10, 'facile', 'done'],
    ['V', 7.3, 'facile', 'done'], ['S', 13.2, 'seuil', 'today'], ['D', 18, 'longue', 'plan']
  ];
  const fr = (n) => (n % 1 ? n.toFixed(1).replace('.', ',') : String(n));
  const done = WK.filter((d) => d[3] === 'done').reduce((s, d) => s + d[1], 0), tot = WK.reduce((s, d) => s + d[1], 0);
  const nDone = WK.filter((d) => d[3] === 'done').length, nAll = WK.filter((d) => d[1]).length;
  const anchor = $('#s-jour > .sec-h[data-show~="plan"]');
  if (anchor) anchor.insertAdjacentHTML('beforebegin', `
    <section class="wk7" data-show="plan" aria-label="Ta semaine">
      <div class="sec-h"><span class="mono">Ta semaine</span><span class="mono"><b class="ink">${fr(done)}</b> / ${fr(tot)} km · ${nDone} sur ${nAll} sorties</span></div>
      <button type="button" class="wk7-row" data-tab="plan" aria-label="Voir le plan de la semaine : ${fr(done)} sur ${fr(tot)} kilomètres">
        ${WK.map(([d, km, f, st]) => `<span class="wk7-d ${st} fam-${f}"><span class="wk7-c">${km ? `<i class="wk7-b" style="height:${Math.max(14, km / 18 * 100).toFixed(0)}%"></i>` : '<i class="wk7-r"></i>'}</span><b>${d}</b><small>${st === 'today' ? 'auj.' : km ? fr(km) : '—'}</small></span>`).join('')}
      </button>
      <div class="wk7-p" aria-hidden="true"><i style="width:${(done / tot * 100).toFixed(1)}%"></i></div>
    </section>`);

  // 3. Pourquoi cette séance, et à quoi on reconnaît qu'elle est réussie
  const kv = $('#card-today .card-kv');
  if (kv) kv.insertAdjacentHTML('afterend', `
    <div class="why-box">
      <div class="why-k"><span class="mono">Pourquoi</span><p>On passe de 25 à 30 min au seuil cette semaine. C'est l'allure qui porte ton marathon.</p></div>
      <div class="why-k"><span class="mono">Réussie si</span><ul><li>3 blocs à 3:55 ±5 s, cardio sous 178</li><li>Le dernier bloc n'est pas plus rapide</li><li>Tu finis en pouvant en faire un 4<sup>e</sup></li></ul></div>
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
  const D = [
    { k: 'Ven 27 · footing récupération', rows: [['Allure', '5:30–5:45', '5:31', 1], ['FC moyenne', '< 140', '132', 1], ['Distance', '7 km', '7,3 km', 1]],
      why: 'Allure et cardio sous le plafond de la zone 2 : la séance a fait son travail, récupérer.',
      sci: 'Une séance facile reste sous le premier seuil ventilatoire : elle construit l’endurance sans laisser de fatigue pour la séance dure suivante.', src: ['seiler'] },
    { k: 'Jeu 26 · endurance fondamentale', rows: [['Allure', '5:10–5:25', '5:12', 1], ['FC moyenne', '135–150', '141', 1], ['Distance', '10 km', '10,0 km', 1]],
      why: 'Allure régulière et cardio stable en zone 2 du début à la fin.',
      sci: 'Chez des coureurs entraînés, plus de temps passé en intensité basse a donné de meilleurs progrès sur 10 km qu’un entraînement plus intense.', src: ['esteve'] },
    { k: 'Mar 24 · fractionné 6 × 1000 m', rows: [['Allure des 1000', '3:34 ±5 s', '3:32–3:37', 1], ['Récupération', '3 min de trot', '3 min', 1], ['FC en fin de bloc', '≥ 179', '172 → 183', 1]],
      why: 'Les six répétitions tiennent la cible. La FC monte de 2 bpm par répétition : c’est attendu, pas un signe de fatigue.',
      sci: 'Des répétitions de 3 à 5 min proches de la VMA accumulent du temps près de la VO2 max, le stimulus qui la développe. La hausse du cardio à allure constante est la dérive cardiaque, normale à l’effort prolongé.', src: ['billat', 'coyle'] },
    { k: 'Lun 23 · endurance et lignes droites', rows: [['Allure du footing', '5:20', '5:02', 0], ['FC moyenne', '< 150', '152', 0], ['Lignes droites', '6 × 80 m', '6', 1]],
      why: 'Le footing était 18 s/km trop rapide, en zone 3 : ni vraiment facile, ni vraiment dur. Les lignes droites suffisaient pour la vitesse.',
      sci: 'Ce « milieu » fatigue sans apporter le stimulus d’une vraie séance de qualité : les progrès viennent surtout du volume facile et de quelques séances dures.', src: ['esteve', 'seiler'] },
    { k: 'Dim 22 · sortie longue progressive', rows: [['Allure moyenne', '5:15', '5:02', 1], ['5 derniers km', '4:45', '4:44', 1], ['Distance', '24 km', '24,0 km', 1]],
      why: 'Volume complet et fin à l’allure prévue, sans dérapage du cardio.',
      sci: 'La sortie longue améliore l’endurance musculaire et l’économie de course. Finir plus vite habitue à l’allure sur jambes fatiguées : c’est une règle de terrain, pas un résultat d’étude.', src: ['midgley'] },
    { k: 'Ven 20 · footing', rows: [['Séance', '8 km facile', 'aucune', 0]],
      why: 'Aucune sortie synchronisée ce jour-là. Inutile de la rattraper : le plan continue.',
      sci: 'Une séance facile manquée ne coûte rien de mesurable : les adaptations de l’endurance ne commencent à se perdre qu’après environ deux semaines sans entraînement.', src: ['mujika'] },
    { k: 'Jeu 19 · tempo 2 × 15 min', rows: [['Allure des blocs', '3:55 ±5 s', '3:56 · 3:54', 1], ['FC des blocs', '170–178', '174', 1], ['Récupération', '3 min de trot', '3 min', 1]],
      why: 'Deux blocs dans la fourchette, le second plus régulier que le premier.',
      sci: 'Courir autour du seuil lactique fait reculer ce seuil, l’un des meilleurs prédicteurs de la performance du semi au marathon.', src: ['jones'] }
  ];
  // Sans plan : chaque séance est comparée à des repères tirés de tes données (seuils, VMA) et de la science, pas à une consigne
  const DF = [
    { k: 'Ven 27 · footing', rows: [['Temps sous le 1er seuil', '≥ 90 %', '100 %', 1], ['FC moyenne', '< 145 (ton seuil)', '138', 1], ['Distance', '—', '7,3 km', 1]],
      why: 'Une vraie sortie facile : du volume d’endurance qui ne laisse pas de fatigue.',
      sci: 'Sous le premier seuil, l’effort construit l’endurance sans coûter de récupération : c’est la base de la répartition des meilleurs fondeurs.', src: ['seiler'] },
    { k: 'Jeu 26 · footing', rows: [['Temps sous le 1er seuil', '≥ 90 %', '38 %', 0], ['Temps en zone 3', '< 10 %', '62 %', 0], ['FC moyenne', '< 145 (ton seuil)', '152', 0]],
      why: 'Prévue facile ou pas, cette sortie s’est passée surtout en zone 3 : trop dure pour récupérer, trop douce pour un vrai stimulus de seuil. Ralentis de 15 à 20 s/km la prochaine fois.',
      sci: 'Chez des coureurs entraînés, plus de temps en intensité basse et moins en zone intermédiaire a donné de meilleurs progrès sur 10 km.', src: ['esteve', 'seiler'] },
    { k: 'Mar 24 · fractionné', rows: [['Temps près de la VMA', '≥ 10 min', '22 min', 1], ['Écart entre blocs', '≤ 5 s/km', '±3 s', 1], ['Récupération', '≤ durée du bloc', '2 min', 1]],
      why: 'Six blocs réguliers, près de ta VMA estimée : le temps passé à haute intensité suffit pour stimuler ta VO2 max.',
      sci: 'Des répétitions de 3 à 5 min proches de la VMA accumulent du temps près de la VO2 max, le stimulus qui la développe.', src: ['billat'] },
    { k: 'Dim 22 · sortie longue', rows: [['Durée', '≥ 90 min', '2 h 05', 1], ['Dérive cardio (1re vs 2e moitié)', '< 5 %', '3 %', 1], ['Fin de sortie', 'pas de chute d’allure', 'plus rapide', 1]],
      why: 'Assez longue pour un stimulus d’endurance, et ton cardio est resté stable : tu tiens bien l’effort prolongé.',
      sci: 'La capacité à ne pas se dégrader pendant un effort long, la durabilité, est un déterminant de la performance au-delà de la VO2 max. Le seuil de 5 % de dérive est un repère de terrain.', src: ['maunder', 'friel'] },
    { k: 'Jeu 19 · tempo', rows: [['Temps autour du seuil', '≥ 20 min', '15 min', 0], ['Allure des blocs', 'stable ±5 s', '4:06 → 4:14', 0], ['FC des blocs', 'stable', '168 → 176', 0]],
      why: 'Le premier bloc a fait le travail. Au second, l’allure baisse et le cardio monte : tu étais au-dessus de ton seuil, la séance a surtout fatigué. Coupe en blocs plus courts (3 × 10 min) ou pars 5 s plus lent.',
      sci: 'Courir autour du seuil lactique le fait reculer, mais au-dessus, la fatigue s’accumule vite et le temps utile à cette intensité baisse.', src: ['jones'] }
  ];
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
    const src = `<p class="src">Source : ${x.src.map((k) => SRC[k]).join(' · ')}</p>`;
    if (free) {
      openDetail(x.k, verdict, `<div class="cmp3"><span class="h">Mesure</span><span class="h">Repère</span><span class="h">Fait</span>${x.rows.map(([a, p, f, ok]) => `<span>${a}</span><span>${p}</span><span class="${ok ? 'ok' : 'off'}">${f}</span>`).join('')}</div><p><b>Pourquoi</b> — ${x.why}</p><div class="sci"><span class="mono">Ce que dit la science</span><p>${x.sci}</p></div>${src}<p class="note-np">Pas de plan : Tempo juge ce que la séance a stimulé, avec tes seuils et ta VMA estimés sur tes données.</p>`);
      return;
    }
    openDetail(x.k, verdict, `<div class="cmp3"><span class="h">Mesure</span><span class="h">Prévu</span><span class="h">Fait</span>${x.rows.map(([a, p, f, ok]) => `<span>${a}</span><span>${p}</span><span class="${ok ? 'ok' : 'off'}">${f}</span>`).join('')}</div><p><b>Pourquoi</b> — ${x.why}</p><div class="sci"><span class="mono">Ce que dit la science</span><p>${x.sci}</p></div>${src}`);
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
