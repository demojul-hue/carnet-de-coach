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
  const fr = (n) => (n % 1 ? n.toFixed(1).replace('.', ',') : String(n));
  const anchor = $('#s-jour > .link-row[data-tab="plan"]'); // après la séance du jour et celle de demain : la séance d'abord
  const semaine = () => {
    const old = $('.wk7', jour); if (old) old.remove();
    const WK = V.semaine || [];
    const SK = V.semaineKm || { fait: 0, prevu: 0, nFait: 0, nPrevu: 0 }, r1 = (n) => Math.round(n * 10) / 10;
    const done = r1(SK.fait), tot = r1(SK.prevu), nDone = SK.nFait, nAll = SK.nPrevu;
    if (anchor && WK.length) anchor.insertAdjacentHTML('beforebegin', `
    <section class="wk7" data-show="plan" aria-label="Ta semaine">
      <div class="sec-h"><span class="mono">Ta semaine</span><span class="mono"><b class="ink">${fr(done)}</b> / ${fr(tot)} km · ${nDone} / ${nAll} sorties</span></div>
      <button type="button" class="wk7-row" data-tab="plan" aria-label="Voir le plan de la semaine : ${fr(done)} sur ${fr(tot)} kilomètres">
        ${WK.map(([d, km, f, st]) => `<span class="wk7-d ${st} fam-${f}"><span class="wk7-c">${km ? `<i class="wk7-b" style="height:${Math.max(14, km / 18 * 100).toFixed(0)}%"></i>` : '<i class="wk7-r"></i>'}</span><b>${d}</b><small>${st === 'today' ? 'auj.' : km ? fr(km) : '—'}</small></span>`).join('')}
      </button>
      <div class="wk7-p" aria-hidden="true"><i style="width:${(tot ? Math.min(100, done / tot * 100) : 0).toFixed(1)}%"></i></div>
    </section>`);
  };

  // 3. Pourquoi cette séance, et à quoi on reconnaît qu'elle est réussie
  const pourquoi = () => {
  const old = $('#card-today .why-box'); if (old) old.remove();
  const kv = $('#card-today .card-kv');
  const x = V.seance, P = (V.plan && V.plan.wk && V.plan.wk.paces) || (V.profil && V.profil.EP && V.profil.EP.paces); // allures de la semaine en cours
  const mm = (v) => { v = Math.round(v); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; }; // arrondi d'abord : jamais « 3:60 »
  const WHY = {
    facile: ['Du volume facile : il construit l’endurance sans laisser de fatigue pour la séance suivante.', [P ? (x && x.rec && P.REC ? `${mm(P.REC)}/km ou plus lent` : `Allure entre ${mm(P.E[0])} et ${mm(P.E[1])}/km`) : 'Allure facile', x && x.hr ? x.hr : 'Tu peux parler en courant']],
    longue: ['La sortie longue développe l’endurance musculaire et l’économie de course.', ['Départ lent, allure facile tout du long', x && x.hr ? x.hr : 'Cardio stable', 'Tu finis sans avoir puisé dans tes réserves']],
    seuil: ['Courir autour du seuil le fait reculer : tu tiendras une allure plus rapide plus longtemps.', [P ? `Blocs entre ${mm(P.T * 0.985)} et ${mm(P.T * 1.015)}/km` : 'Blocs réguliers', x && x.hr ? x.hr : 'Cardio stable sur les blocs', 'Le dernier bloc n’est pas plus rapide']],
    vo2: ['Des répétitions près de la VMA accumulent du temps près de la VO2 max, le stimulus qui la développe.', [P ? `Répétitions entre ${mm(P.I * 0.98)} et ${mm(P.I * 1.02)}/km` : 'Répétitions régulières', 'Récupérations respectées', 'Tu pourrais en faire une de plus']],
    course: ['Le jour J : tout ce qui a été construit.', ['Départ à l’allure prévue, pas plus vite', 'Ravitaillement testé à l’entraînement']]
  };
  const wy = x && WHY[x.f];
  const dj = V.plan && V.plan.wk && V.plan.wk.days[V.plan.jour]; // séance cochée faite, pas faite ou annulée : plus de « réussie si »
  if (kv && wy && !V.faite && !(dj && (dj.manual || dj.skipped || dj.cancel))) ($('#card-today .adapt-j') || kv).insertAdjacentHTML('afterend', `
    <div class="why-box">
      <div class="why-k"><span class="mono">Pourquoi</span><p>${wy[0]}</p></div>
      <div class="why-k"><span class="mono">Réussie si</span><ul>${wy[1].map((t) => `<li>${t}</li>`).join('')}</ul></div>
    </div>`);
  };
  semaine(); pourquoi();
  document.addEventListener('tempo-plan-maj', () => { semaine(); pourquoi(); }); // plan changé : ces deux blocs suivent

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
  const D = (V.debrief || []).map((x) => ({ k: x.d + ' · ' + x.t.toLowerCase(), plus: x.plus || [], moins: x.moins || [], info: x.info || [], why: x.conseil || '', date: x.date }));
  // le détail de la séance : résumé, tours de la montre (ou temps au km), comme dans l'appli de la montre (core/detail.ts)
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const detailHTML = (x) => {
    if (!x) return '';
    const res = x.resume.length ? `<div class="kv">${x.resume.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}</div>` : '';
    const tours = x.source === 'tours' ? `<p class="dt-h mono"><span>Tours</span><span>${x.tours.length} tours enregistrés par ta montre</span></p><div class="dt-tab" role="table" aria-label="Tours"><div class="dt-r dt-hd" role="row"><span role="columnheader">Tour</span><span role="columnheader">Temps</span><span role="columnheader">km</span><span role="columnheader">Allure</span><span role="columnheader">FC</span></div>${x.tours.map((t) => `<div class="dt-r${t.rapide ? ' fast' : ''}" role="row"><span role="cell">${t.n}</span><span role="cell">${t.temps}</span><span role="cell">${t.dist}</span><span role="cell">${t.allure}</span><span role="cell">${t.fc}</span></div>`).join('')}</div><p class="src">En couleur : tours au moins 10 % plus rapides que la moyenne de tes tours (repère d’affichage).</p>` : '';
    const km = x.source === 'km' ? `<p class="dt-h mono"><span>Temps au kilomètre</span><span>d’après ton fichier de montre</span></p><div class="dt-tab km" role="table" aria-label="Temps au kilomètre"><div class="dt-r dt-hd" role="row"><span role="columnheader">km</span><span role="columnheader">Temps</span><span role="columnheader">Écart</span></div>${x.km.map((k) => `<div class="dt-r" role="row"><span role="cell">${k.n}</span><span role="cell">${k.temps}</span><span role="cell">${k.ecart > 0 ? '+' : k.ecart < 0 ? '−' : ''}${Math.abs(k.ecart)} s</span></div>`).join('')}</div>` : '';
    const none = x.source === 'aucun' ? `<p class="grey">${x.montre ? 'Pas de tours ni de temps au kilomètre dans le fichier de ta montre pour cette séance.' : 'Pas de fichier détaillé pour cette séance : seul le résumé est connu.'}</p>` : '';
    return `<div class="dt"><p class="dt-k mono">Le détail · <span translate="no">${esc(x.titre)}</span></p>${res}${tours}${km}${none}</div>`;
  };
  const DF = D;
  const openDetail = (k, t, body) => window.TempoFiche.ouvrir(k, t, body);
  document.addEventListener('click', (e) => {
    const c = e.target.closest('#debrief .dcard, #debrief-free .dcard'); if (!c) return;
    e.stopPropagation();
    const free = !!c.closest('#debrief-free'), i = $$('.dcard', c.parentElement).indexOf(c);
    const x = (free ? DF : D)[i]; if (!x) return;
    const verdict = (c.querySelector('.verdict-w') || {}).textContent || '';
    const TD = window.TempoDonnees, det = x.date && TD && TD.seance ? TD.seance(x.date) : null;
    openDetail(x.k, verdict, `${detailHTML(det)}${x.plus.map((t) => `<p>✓ ${t}</p>`).join('')}${x.moins.map((t) => `<p>! ${t}</p>`).join('')}${x.info.map((t) => `<p class="grey">· ${t}</p>`).join('')}${x.why ? `<p class="serif">${x.why}</p>` : ''}${x.date ? `<button type="button" class="link-row" data-analyse="${x.date}" style="width:100%;margin:6px 0 0"><span>Voir l’analyse complète</span><span class="arr" aria-hidden="true">→</span></button>` : ''}<p class="src">Type de séance déduit de ce que tu as couru (blocs, allures, durée). Repères : Daniels, Seiler 2010, Billat 1996 ; écarts d’allure et de durée : règles de terrain.</p>`);
    // séance synchronisée avant que Tempo garde les tours : relecture du fichier de la montre, puis mise à jour de la fiche
    if (det && det.montre && det.source !== 'tours' && TD.seanceTours) TD.seanceTours(x.date).then((d2) => { const el = $('#sheet-b .dt'); if (d2 && el && d2.source === 'tours') { el.outerHTML = detailHTML(d2); } });
  }, true);

  // toutes les séances : liste par mois ; une séance touchée ouvre son détail (résumé, tours ou temps au km)
  const MOISL = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const JOURC = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  const dureeC = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`; };
  const AJOUT = '<button type="button" class="pill ghost" data-sortie>Ajouter une sortie</button>';
  function histo() {
    const TD = window.TempoDonnees, L = TD && TD.historique ? TD.historique() : [];
    if (!L.length) { openDetail('Tes séances', 'Aucune pour l’instant', '<p><span>Tes séances s’affichent ici dès ta première synchro.</span> <span>Sans montre, note-les à la main.</span></p>' + AJOUT); return; }
    // nom automatique de la montre : le type retrouvé dans la séance dit plus que « Course à pied »
    const TYPE = new Map((V.analyses || []).filter((x) => x.date).map((x) => [x.date, x.t]));
    let mois = '', h = '';
    L.forEach((r) => { const d = new Date(r.date), m = MOISL[d.getMonth()] + ' ' + d.getFullYear();
      if (m !== mois) { if (mois) h += '</div>'; mois = m; h += `<p class="hs-m mono">${m}</p><div class="hs-l">`; }
      h += `<button type="button" class="hs-r" ${r.manuel ? `data-sm="${r.manuel}"` : `data-sd="${r.date}"`}><span class="mono">${JOURC[d.getDay()]} ${d.getDate()}</span>${r.auto && TYPE.has(r.date) ? `<b>${esc(TYPE.get(r.date))}</b>` : r.manuel ? `<b>${r.name}</b>` : `<b translate="no">${esc(r.name)}</b>`}<span>${[r.km ? String(Math.round(r.km * 10) / 10).replace('.', ',') + ' km' : '', r.mov ? dureeC(r.mov) : ''].filter(Boolean).join(' · ')}</span></button>`; });
    openDetail('Tes séances', `${L.length} séance${L.length > 1 ? 's' : ''}`, AJOUT + h + '</div>');
  }
  function uneSeance(date) {
    const TD = window.TempoDonnees, det = TD && TD.seance ? TD.seance(date) : null; if (!det) return;
    const d = new Date(date);
    openDetail(`${JOURC[d.getDay()]} ${d.getDate()} ${MOISL[d.getMonth()]}`, det.titre, `${detailHTML(det)}<button type="button" class="link-row" data-histo style="width:100%;margin:6px 0 0"><span>Toutes tes séances</span><span class="arr" aria-hidden="true">←</span></button>`);
    if (det.montre && det.source !== 'tours' && TD.seanceTours) TD.seanceTours(date).then((d2) => { const el = $('#sheet-b .dt'); if (d2 && el && d2.source === 'tours') el.outerHTML = detailHTML(d2); });
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-histo]')) { e.stopPropagation(); histo(); return; }
    const r = e.target.closest('[data-sd]'); if (r) { e.stopPropagation(); uneSeance(+r.dataset.sd); }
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
