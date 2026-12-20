/* Analyses : chaque sortie des 12 dernières semaines, jugée sur ce qui a été couru (core/qualite.ts, core/blocs.ts).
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
  const FILTRES = [['tout', 'Toutes'], ['qualite', 'Qualité'], ['longue', 'Longues'], ['facile', 'Footings']];
  const filtre = (x, f) => f === 'tout' || (f === 'qualite' ? ['vo2', 'seuil', 'course'].includes(x.f) : x.f === f);
  let F = 'tout';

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
  function rendre() {
    if (!L.length) { root.innerHTML = '<div class="empty-card"><p>Tes sorties s’afficheront ici dès ta première synchro avec ta montre.</p></div>'; return; }
    const n = (v) => L.filter((x) => x.vd === v).length;
    const tot = L.length, P = n('prod'), C = n('part'), K = n('peu');
    const liste = L.map((x, i) => [x, i]).filter(([x]) => filtre(x, F));
    let mois = '', h = '';
    liste.forEach(([x, i]) => { const d = new Date(x.quand || 0); const m = x.quand ? `${['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'][d.getMonth()]} ${d.getFullYear()}` : ''; if (m && m !== mois) { mois = m; h += `<p class="an-m mono">${m}</p>`; } h += ligne(x, i); });
    root.innerHTML = `
      <section class="an-sum" aria-label="Bilan des sorties">
        <p class="an-big"><b>${tot}</b><span>sorties analysées</span></p>
        <div class="an-bar" aria-hidden="true"><i class="v-prod" style="flex-grow:${P}"></i><i class="v-part" style="flex-grow:${C}"></i><i class="v-peu" style="flex-grow:${K}"></i></div>
        <p class="an-cnt mono"><span class="verdict-w v-prod"><i></i><span>${P} productives</span></span><span class="verdict-w v-part"><i></i><span>${C} correctes</span></span><span class="verdict-w v-peu"><i></i><span>${K} peu productives</span></span></p>
      </section>
      <div class="an-f" role="group" aria-label="Filtrer les sorties">${FILTRES.map(([k, l]) => `<button type="button" class="ctl" data-anf="${k}" aria-pressed="${k === F}">${l}</button>`).join('')}</div>
      <div class="an-list">${h || '<p class="grey an-vide">Aucune sortie de ce type sur la période.</p>'}</div>
      <p class="an-meth">Chaque sortie est jugée sur ce que tu as couru : Tempo retrouve l’échauffement, les blocs et les récupérations dans les tours de ta montre (sinon dans les temps au kilomètre), compare l’allure des blocs à tes allures de référence et, avec une ceinture cardio, ton cardio. Le plan sert seulement à reconnaître le type de séance quand les données ne suffisent pas.</p>`;
  }
  rendre();
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-anf]'); if (!b) return;
    F = b.dataset.anf; rendre();
  });
  // ouvrir l'analyse d'une sortie depuis une autre page (fiche « Tes dernières séances »)
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-analyse]'); if (!b) return;
    e.stopPropagation(); const t = +b.dataset.analyse;
    const close = $('#sheet-close'); if (close) close.click();
    const tab = $('#tabbar .tab[data-tab="analyses"]'); if (tab) tab.click();
    if (F !== 'tout') { F = 'tout'; rendre(); }
    setTimeout(() => { const d = $(`.an-s[data-date="${t}"]`, root); if (d) { d.open = true; d.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }, 450);
  }, true);
})();
