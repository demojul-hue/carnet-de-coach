/* Analyses : les 7 dernières sorties (les 12 dernières semaines résumées en diagramme), jugée sur ce qui a été couru (core/qualite.ts, core/blocs.ts).
   Une ligne par sortie ; touchée, elle s'ouvre : structure de la séance (échauffement, blocs, récupérations, retour au calme),
   tableau des blocs contre l'allure de référence, ce qui a marché, ce qui est à revoir, repères, comparaison avec la
   séance du même type la plus récente, conseil et sources. Aucune donnée d'exemple : sans sortie, l'écran le dit. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = $('#an'); if (!root) return;
  const L = (window.TempoVrai && window.TempoVrai.analyses) || [];
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const fP = (s) => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const fr1 = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
  const duree = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h} h ${String(m).padStart(2, '0')}` : s < 60 ? `${s} s` : `${m} min${s % 60 && s < 600 ? ' ' + String(s % 60).padStart(2, '0') : ''}`; };
  const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const ZONE = { R: 'vitesse', I: 'VO2max', T: 'seuil', M: 'marathon', E: 'facile' };
  const SRC = { seiler2010: 'Seiler 2010', stoggl2014: 'Stöggl et Sperlich 2014', friel: 'Friel 2016 (repère de terrain)', maunder2021: 'Maunder et al. 2021', jeukendrup2014: 'Jeukendrup 2014', daniels: 'Daniels, Running Formula', billat1996: 'Billat et Koralsztein 1996', buchheit2014: 'Buchheit 2014', abbiss2008: 'Abbiss et Laursen 2008' };
  const NB = 7; // la liste ne montre que les 7 dernières sorties (demande de judo, 24 déc.) ; le reste est résumé par le diagramme
  let ext = -1; // sortie plus ancienne ouverte depuis une autre page : ajoutée à la liste le temps de la lire
  const PO = window.TempoVrai && window.TempoVrai.polar;
  const pc = (x) => `${Math.round(x * 100)} %`;
  const barre3 = (t, cls) => `<div class="po-bar ${cls || ''}" aria-hidden="true"><i class="fam-facile" style="flex-grow:${Math.round(t.p1 * 1000)}"></i><i class="fam-seuil" style="flex-grow:${Math.round(t.p2 * 1000)}"></i><i class="fam-vo2" style="flex-grow:${Math.round(t.p3 * 1000)}"></i></div>`;
  const parts = (x) => { const t = x.s1 + x.s2 + x.s3; return { p1: x.s1 / t, p2: x.s2 / t, p3: x.s3 / t }; };
  // répartition polarisée sur 4 semaines, et semaine par semaine sur 12 (core/polarise.ts)
  function polarHTML() {
    if (!PO || !PO.q4) return '';
    const q = PO.q4, S = PO.seuils, max = Math.max(1, ...PO.semaines.map((w) => (w.t ? w.t.s1 + w.t.s2 + w.t.s3 : 0)));
    const hr = S.hr ? `<span>SV1 ${S.hr[0]} bpm</span> · <span>SV2 ${S.hr[1]} bpm</span> <span>${S.sourceHr === 'test' ? '(ton test d’effort)' : '(estimés : 82 et 87 % de ta FC max)'}</span>` : '';
    const al = S.pace ? `<span>SV1 ${fP(S.pace[0])}/km</span> · <span>SV2 ${fP(S.pace[1])}/km</span> <span>${S.sourcePace === 'test' ? '(ton test d’effort)' : '(estimées d’après ton allure marathon et ton seuil)'}</span>` : '';
    return `<section class="po" aria-label="Répartition de l’intensité">
      <div class="sec-h"><span class="mono">Répartition de l’intensité</span><span class="mono">4 dernières semaines</span></div>
      ${barre3(q, 'po-big')}
      <div class="po-leg">
        <p><b>${pc(q.p1)}</b><span class="mono"><i class="fam-facile"></i><span>sous SV1</span></span></p>
        <p><b>${pc(q.p2)}</b><span class="mono"><i class="fam-seuil"></i><span>entre SV1 et SV2</span></span></p>
        <p><b>${pc(q.p3)}</b><span class="mono"><i class="fam-vo2"></i><span>au-dessus de SV2</span></span></p>
      </div>
      <p class="po-lec ${PO.lecture.ok ? 'ok' : 'ko'}">${esc(PO.lecture.txt)}</p>
      <p class="po-rep mono"><span>Repère : environ 80 % du temps sous SV1 chez les coureurs d’endurance (Seiler 2010).</span></p>
      <div class="po-wk" aria-label="Semaine par semaine, 12 semaines">${PO.semaines.map((w, k) => { const t = w.t; const h = t ? (t.s1 + t.s2 + t.s3) / max * 100 : 0; const d = new Date(w.lundi);
        return `<span class="po-w"><span class="po-c">${t ? `<span class="po-s" style="height:${h.toFixed(1)}%"><i class="fam-vo2" style="flex-grow:${Math.round(t.p3 * 1000)}"></i><i class="fam-seuil" style="flex-grow:${Math.round(t.p2 * 1000)}"></i><i class="fam-facile" style="flex-grow:${Math.round(t.p1 * 1000)}"></i></span>` : ''}</span><small class="mono">${(PO.semaines.length - 1 - k) % 2 ? '' : `${d.getDate()}/${d.getMonth() + 1}`}</small></span>`; }).join('')}</div>
      <p class="po-note"><span>${q.n} sorties : ${q.cardio} au cardio d’une ceinture, les autres à l’allure.</span> ${hr ? `<span>Au cardio :</span> ${hr}.` : ''} ${al ? `<span>À l’allure :</span> ${al}.` : ''} <span>Au kilomètre, une répétition courte se mélange à sa récupération : la part au-dessus de SV2 est alors sous-estimée.</span></p>
      ${S.sourceHr !== 'test' ? '<button type="button" class="link-row" data-pg-va="allures"><span>Saisir mon test d’effort pour des seuils mesurés</span><span class="arr" aria-hidden="true">→</span></button>' : ''}
    </section>`;
  }

  // structure de la séance : une bande proportionnelle au temps
  function structure(q, mov) {
    const b = q.blocs; if (!b) return '';
    const segs = [];
    if (b.echauf > 0) segs.push(['ech', b.echauf, 'Échauffement']);
    b.reps.forEach((r, i) => { segs.push(['blc', r.t, `Bloc ${i + 1}`]); if (i < b.recs.length) segs.push(['rec', b.recs[i], 'Récupération']); });
    if (b.retour > 0) segs.push(['ret', b.retour, 'Retour au calme']);
    const tot = segs.reduce((s, x) => s + x[1], 0) || mov || 1;
    const fam = b.zone === 'R' || b.zone === 'I' ? 'vo2' : b.zone === 'T' ? 'seuil' : 'longue';
    return `<div class="an-st" aria-label="Structure de la séance">${segs.map(([k, t, l]) => `<i class="an-${k}${k === 'blc' ? ' fam-' + fam : ''}" style="flex-grow:${(t / tot * 1000).toFixed(0)}" title="${l}"></i>`).join('')}</div>
      <p class="an-leg mono"><span><i class="an-ech"></i><span>échauffement</span></span><span><i class="an-blc fam-${fam}"></i><span>${b.n > 1 ? `${b.n} blocs` : 'bloc'}</span></span><span><i class="an-rec"></i><span>récup / retour</span></span></p>`;
  }
  function tableau(q) {
    const b = q.blocs; if (!b || b.n < 1) return '';
    const c = b.cible;
    return `<div class="an-tab" role="table" aria-label="Blocs de travail">
      <div class="an-r an-hd" role="row"><span role="columnheader">#</span><span role="columnheader">Durée</span><span role="columnheader">Dist.</span><span role="columnheader">Allure</span><span role="columnheader">Écart</span></div>
      ${b.reps.map((r, i) => { const e = c ? Math.round(r.p - c) : null; return `<div class="an-r" role="row"><span>${i + 1}</span><span>${duree(r.t)}</span><span>${r.d >= 1000 ? fr1(r.d / 1000) + ' km' : Math.round(r.d) + ' m'}</span><span>${fP(r.p)}</span><span class="${e == null ? '' : Math.abs(e) <= Math.max(3, c * 0.03) ? 'ok' : 'ko'}">${e == null ? '—' : (e > 0 ? '+' : e < 0 ? '−' : '±') + Math.abs(e) + ' s'}</span></div>`; }).join('')}
    </div>
    <p class="an-note mono"><span>Écart à ton allure ${ZONE[b.zone] || ''}</span>${c ? ` <span>(${fP(c)}/km)</span>` : ''}${b.recs.length ? ` · <span>récupérations de ${duree(b.recs.reduce((s, x) => s + x, 0) / b.recs.length)} en moyenne</span>` : ''}</p>`;
  }
  function detail(x) {
    const q = x.q || {};
    const kv = [['Distance', `${fr1(x.km)} km`], ['Durée', x.mov ? duree(x.mov) : '—'], ['Allure', x.km && x.mov ? `${fP(x.mov / x.km)}/km` : '—']];
    if (q.plat) kv.push(['Allure au plat', `${fP(q.plat)}/km`]);
    if (x.dp != null) kv.push(['Dénivelé', `${Math.round(x.dp)} m`]);
    kv.push(['Cardio', x.hr ? `${Math.round(x.hr)} bpm${x.capteur === 'ceinture' ? ' · ceinture' : x.capteur === 'poignet' ? ' · poignet' : ''}` : '—']);
    const cmp = q.comparaison;
    const ok = x.plus.filter((t) => t !== q.resume), rep = (x.info || []).filter((t) => !(cmp && /séance comparable/.test(t)));
    const liste = (arr, cls, mark) => arr.map((t) => `<li class="${cls}"><b aria-hidden="true">${mark}</b><span>${esc(t)}</span></li>`).join('');
    return `<div class="an-d">
      <dl class="an-kv">${kv.map(([a, b]) => `<div><dt class="mono">${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      ${structure(q, x.mov)}${tableau(q)}
      ${x.pol ? (() => { const t = parts(x.pol); return `<p class="an-h mono">Intensité</p>${barre3(t)}<p class="an-note mono"><span>Sous SV1 ${pc(t.p1)}</span> · <span>entre SV1 et SV2 ${pc(t.p2)}</span> · <span>au-dessus ${pc(t.p3)}</span> · <span>${x.pol.methode === 'cardio' ? 'au cardio (ceinture)' : 'à l’allure'}</span></p>`; })() : ''}
      ${cmp ? `<div class="an-cmp"><span class="mono">Par rapport à ta dernière séance comparable</span><b>${Math.abs(Math.round(cmp.ecart)) < 2 ? '<span>même allure</span>' : `<span>${Math.abs(Math.round(cmp.ecart))} s/km</span> <span>${cmp.ecart < 0 ? 'plus rapide' : 'plus lent'}</span>`}</b><small><span>le ${new Date(cmp.date).getDate()} ${MOIS[new Date(cmp.date).getMonth()]}</span> · <span>${fP(cmp.allure)}/km</span>${cmp.hr && cmp.hrAvant ? ` · <span>cardio ${cmp.hr} bpm contre ${cmp.hrAvant}</span>` : ''}</small></div>` : ''}
      ${ok.length ? `<p class="an-h mono">Ce qui a marché</p><ul class="an-l">${liste(ok, 'ok', '✓')}</ul>` : ''}
      ${x.moins.length ? `<p class="an-h mono">À revoir</p><ul class="an-l">${liste(x.moins, 'ko', '!')}</ul>` : ''}
      ${rep.length ? `<p class="an-h mono">Repères</p><ul class="an-l">${liste(rep, 'in', '·')}</ul>` : ''}
      ${x.conseil ? `<div class="an-c"><span class="mono">Le conseil du coach</span><p class="serif">${esc(x.conseil)}</p></div>` : ''}
      ${x.limite ? `<p class="an-lim">${esc(x.limite)}</p>` : ''}
      ${q.src && q.src.length ? `<p class="an-src mono"><span>Sources</span> · <span translate="no">${q.src.map((s) => SRC[s] || s).join(' ; ')}</span> · <span>écarts d’allure et de durée : règles de terrain</span></p>` : ''}
    </div>`;
  }
  function ligne(x, i) {
    return `<details class="an-s fam-${x.f}" data-i="${i}" data-date="${x.date || ''}">
      <summary><i class="an-band" aria-hidden="true"></i><span class="an-dt mono">${x.d}</span>
        <span class="an-t"><b>${esc(x.t)}</b>${x.nom ? `<small translate="no">${esc(x.nom)}</small>` : ''}</span>
        <span class="an-v"><b>${x.v}</b><span class="verdict-w v-${x.vd}"><i></i><span>${x.w}</span></span></span></summary>
      <p class="an-r1">${esc(x.r)}</p>
      ${x.q ? detail(x) : ''}
    </details>`;
  }
  // productives et non productives, semaine par semaine (toutes les sorties analysées) : un carré par sortie
  function verdicts() {
    const DAY = 864e5, l0 = new Date(); l0.setHours(0, 0, 0, 0); l0.setDate(l0.getDate() - ((l0.getDay() + 6) % 7));
    const N = 13; // 84 jours de sorties couvrent jusqu'à 13 semaines commencées un lundi
    const sem = Array.from({ length: N }, (_, k) => ({ lundi: l0.getTime() - (N - 1 - k) * 7 * DAY, xs: [] }));
    L.forEach((x) => { if (!x.quand) return; const k = N - 1 - Math.floor((l0.getTime() + 7 * DAY - 1 - x.quand) / (7 * DAY)); if (k >= 0 && k < N) sem[k].xs.push(x); });
    const ord = { prod: 0, part: 1, peu: 2 };
    return `<div class="an-vw" aria-label="Sorties semaine par semaine, 13 semaines">${sem.map((w, k) => { const d = new Date(w.lundi);
      return `<span class="an-vc"><span class="an-vq">${w.xs.slice().sort((a, b) => (ord[a.vd] ?? 3) - (ord[b.vd] ?? 3)).map((x) => `<i class="v-${x.vd || 'na'}"></i>`).join('')}</span><small class="mono">${(N - 1 - k) % 2 ? '' : `${d.getDate()}/${d.getMonth() + 1}`}</small></span>`; }).join('')}</div>`;
  }
  function rendre() {
    if (!L.length) { root.innerHTML = '<div class="empty-card"><p>Tes sorties s’afficheront ici dès ta première synchro avec ta montre.</p></div>'; return; }
    const n = (v) => L.filter((x) => x.vd === v).length;
    const tot = L.length, P = n('prod'), C = n('part'), K = n('peu');
    const liste = L.map((x, i) => [x, i]).filter(([, i]) => i < NB || i === ext);
    let mois = '', h = '';
    liste.forEach(([x, i]) => { const d = new Date(x.quand || 0); const m = x.quand ? `${['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'][d.getMonth()]} ${d.getFullYear()}` : ''; if (m && m !== mois) { mois = m; h += `<p class="an-m mono">${m}</p>`; } h += ligne(x, i); });
    root.innerHTML = `
      <section class="an-sum" aria-label="Bilan des sorties">
        <p class="an-big"><b>${tot}</b><span>sorties analysées</span></p>
        <div class="an-bar" aria-hidden="true"><i class="v-prod" style="flex-grow:${P}"></i><i class="v-part" style="flex-grow:${C}"></i><i class="v-peu" style="flex-grow:${K}"></i></div>
        <p class="an-cnt mono"><span class="verdict-w v-prod"><i></i><span>${P} productives</span></span><span class="verdict-w v-part"><i></i><span>${C} correctes</span></span><span class="verdict-w v-peu"><i></i><span>${K} peu productives</span></span></p>
        ${verdicts()}
      </section>
      ${polarHTML()}
      <div class="sec-h an-lh"><span class="mono">Dernières sorties</span><span class="mono">${Math.min(NB, tot)} sur ${tot}</span></div>
      <div class="an-list">${h}</div>
      <p class="an-meth">Chaque sortie est jugée sur ce que tu as couru : Tempo retrouve l’échauffement, les blocs et les récupérations dans les tours de ta montre (sinon dans les temps au kilomètre), compare l’allure des blocs à tes allures de référence et, avec une ceinture cardio, ton cardio. Le plan sert seulement à reconnaître le type de séance quand les données ne suffisent pas.</p>`;
  }
  rendre();
  // ouvrir l'analyse d'une sortie depuis une autre page (fiche « Tes dernières séances »)
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-analyse]'); if (!b) return;
    e.stopPropagation(); const t = +b.dataset.analyse;
    const close = $('#sheet-close'); if (close) close.click();
    window.TempoNav.go('analyses');
    const i = L.findIndex((x) => +x.date === t); if (i >= NB && i !== ext) { ext = i; rendre(); }
    setTimeout(() => { const d = $(`.an-s[data-date="${t}"]`, root); if (d) { d.open = true; d.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }, 450);
  }, true);
})();
