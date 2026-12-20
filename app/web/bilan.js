/* Bilan complet de l'entraînement (rubrique Analyses, au-dessus des sorties) : un bouton relit toutes les sorties reçues
   (core/bilan.ts par TempoDonnees.bilanComplet) et affiche, dans l'ordre : ce que les données permettent de juger, les
   erreurs qui ont pu freiner la progression, les analyses approfondies, la liste des choses à mettre en place et la
   projection (fourchette de VDOT et de temps). Rien n'est inventé : sans données suffisantes, une partie le dit ou n'apparaît pas. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const root = $('#an-bilan'); if (!root) return;
  const TD = window.TempoDonnees || {};
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const fr1 = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const jour = (t) => { const d = new Date(t); return `${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`; };
  const hms = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
  const DIST = { 5000: '5 km', 10000: '10 km', 21097.5: 'Semi', 42195: 'Marathon' };
  // sources citées (core/sources.ts) : nom court
  const SRC = { seiler2010: 'Seiler 2010', munoz2014: 'Muñoz et al. 2014', stoggl2014: 'Stöggl et Sperlich 2014', haugen2022: 'Haugen et al. 2022', daniels: 'Daniels, Running Formula',
    gabbett2016: 'Gabbett 2016', nielsen2014: 'Nielsen et al. 2014', williams2017: 'Williams et al. 2017', impellizzeri2020: 'Impellizzeri et al. 2020', danielsPause: 'Daniels 2018 (pauses)',
    mujika2000: 'Mujika et Padilla 2000', foster1998: 'Foster 1998', abbiss2008: 'Abbiss et Laursen 2008', bosquet2007: 'Bosquet et al. 2007', mujika2003: 'Mujika et Padilla 2003',
    maunder2021: 'Maunder et al. 2021', jeukendrup2014: 'Jeukendrup 2014', banister1991: 'Banister 1991', morton1990: 'Morton et al. 1990', riegel1981: 'Riegel 1981',
    jones2017: 'Jones et Vanhatalo 2017', jones2019: 'Jones et al. 2019', treff2019: 'Treff et al. 2019', coggan: 'Allen et Coggan 2019', fitzclarke1991: 'Fitz-Clarke et al. 1991',
    casado2022: 'Casado et al. 2022', friel: 'Friel 2016', hunter2025: 'Hunter et al. 2025' };
  // une phrase par élément : la traduction (v2/langue.ts) cherche la phrase entière avant de la découper
  const phr = (t) => String(t ?? '').split(/(?<=[.!?])\s+(?=[A-ZÀ-ÖØ-Ý«])/).map((x) => `<span>${esc(x)}</span>`).join(' ');
  const src = (ids) => `<span translate="no">${ids.map((s) => SRC[s] || s).join(' ; ')}</span>`;
  const RECENT = 84 * 864e5;

  function accueil() {
    const n = (window.TempoVrai && window.TempoVrai.analyses || []).length;
    root.innerHTML = `<section class="bi-card" aria-label="Bilan complet">
      <p class="bi-k mono"><span>Bilan complet</span></p>
      <p class="bi-t"><span>Toutes tes sorties relues d’un coup : ce qui a pu freiner ta progression, quoi mettre en place, et ce que ça pourrait donner.</span></p>
      ${(() => { try { const a = JSON.parse(localStorage.getItem('tempo-bilan') || 'null'); return a && a.date ? `<p class="bi-n mono"><span>Dernier bilan :</span> <span>${jour(a.date)}</span></p>` : ''; } catch { return ''; } })()}
      <button type="button" class="bi-go" data-bilan="go"${n || (TD.historique && TD.historique().length) ? '' : ' disabled'}><span>Lancer le bilan complet</span></button>
    </section>`;
  }

  const quand = (e) => {
    const L = (e.quand || []).slice(0, 6); if (!L.length) return '';
    const now = Date.now();
    return `<p class="an-h mono"><span>${e.semaines ? 'Semaines en cause' : 'Sorties en cause'}</span></p><p class="bi-q">${L.map((t) => !e.semaines && now - t < RECENT
      ? `<button type="button" class="bi-d" data-analyse="${t}"><span>${jour(t)}</span></button>` : `<span class="bi-d">${e.semaines ? '<span>semaine du</span> ' : ''}<span>${jour(t)}</span></span>`).join('')}${e.quand.length > 6 ? ` <span class="grey">+ ${e.quand.length - 6}</span>` : ''}</p>`;
  };
  const tableau = (T) => !T ? '' : `<div class="bi-tab" role="table">
    <div class="bi-r bi-hd" role="row" style="--n:${T.entetes.length}">${T.entetes.map((h) => `<span role="columnheader">${esc(h)}</span>`).join('')}</div>
    ${T.lignes.map((l) => `<div class="bi-r" role="row" style="--n:${l.length}">${l.map((c) => `<span role="cell">${esc(c)}</span>`).join('')}</div>`).join('')}</div>`;

  function erreur(e, i) {
    return `<details class="an-s bi-e${e.confirme ? '' : ' bi-afc'}">
      <summary><i class="an-band" aria-hidden="true" style="--fam:${e.confirme ? 'var(--acc)' : 'var(--grey)'}"></i><span class="an-dt mono">${i + 1}</span>
        <span class="an-t"><b>${esc(e.titre)}</b>${e.confirme ? '' : '<small><span>à confirmer</span></small>'}</span>
        <span class="bi-g" aria-label="Gravité"><i style="width:${Math.round(e.gravite * 100)}%"></i></span></summary>
      <p class="an-r1">${phr(e.constat)}</p>
      <div class="an-d">
        <p class="an-h mono"><span>Pourquoi ça freine</span></p><p class="bi-p">${phr(e.pourquoi)}</p>
        ${quand(e)}
        <div class="an-c"><span class="mono">À mettre en place</span><p class="serif">${phr(e.action)}</p></div>
        <p class="an-src mono"><span>Jugé sur ${esc(e.base)}</span> · <span>Sources</span> · ${src(e.src)}${e.terrain ? ' · <span>seuils : règles de terrain</span>' : ''}</p>
      </div>
    </details>`;
  }
  function profond(p, i) {
    return `<details class="an-s bi-e">
      <summary><i class="an-band" aria-hidden="true" style="--fam:${p.alerte ? 'var(--acc)' : 'var(--ink)'}"></i><span class="an-dt mono">${i + 1}</span>
        <span class="an-t"><b>${esc(p.titre)}</b>${p.alerte ? '<small><span>point à corriger</span></small>' : ''}</span><span></span></summary>
      <p class="an-r1">${phr(p.constat)}</p>
      <div class="an-d">
        <p class="bi-p">${phr(p.lecture)}</p>
        ${tableau(p.tableau)}
        ${p.action ? `<div class="an-c"><span class="mono">À mettre en place</span><p class="serif">${phr(p.action)}</p></div>` : ''}
        <p class="an-src mono"><span>Jugé sur ${esc(p.base)}</span> · <span>Sources</span> · ${src(p.src)}${p.terrain ? ' · <span>seuils : règles de terrain</span>' : ''}</p>
      </div>
    </details>`;
  }
  function projection(P) {
    if (!P) return `<p class="bi-p grey"><span>Pas de projection : Tempo n’a pas encore de VDOT actuel pour toi.</span></p>`;
    const r = (x) => x[0] === x[1] ? fr1(x[0]) : `${fr1(x[0])} – ${fr1(x[1])}`;
    const M = P.modele;
    return `<div class="bi-pj">
      <div class="bi-v"><span class="mono"><span>VDOT aujourd’hui</span></span><b>${fr1(P.vdot0)}</b></div>
      <div class="bi-r bi-hd" role="row" style="--n:3"><span></span><span>12 semaines</span><span>24 semaines</span></div>
      <div class="bi-r" role="row" style="--n:3"><span>Sans changement</span><span>${r(P.sansChangement.s12)}</span><span>${r(P.sansChangement.s24)}</span></div>
      <div class="bi-r bi-fort" role="row" style="--n:3"><span>Avec les actions</span><span>${r(P.avecActions.s12)}</span><span>${r(P.avecActions.s24)}</span></div>
      <p class="an-h mono"><span>Temps estimés dans 24 semaines, avec les actions</span></p>
      <div class="bi-r bi-hd" role="row" style="--n:3"><span></span><span>Aujourd’hui</span><span>Dans 24 semaines</span></div>
      ${P.temps.map((t) => `<div class="bi-r" role="row" style="--n:3"><span>${DIST[t.m] || ''}</span><span>${hms(t.t0)}</span><span>${t.t24[0] === t.t24[1] ? hms(t.t24[0]) : `${hms(t.t24[0])} – ${hms(t.t24[1])}`}</span></div>`).join('')}
      ${P.course ? `<p class="bi-p"><span>Le jour de la course, un vrai affûtage peut ajouter de l’ordre de ${fr1(P.course.bas)} à ${fr1(P.course.haut)} % (${esc(P.course.base)}).</span></p>` : ''}
      <p class="an-lim">${P.methode === 'modele'
        ? `<span>Calcul : modèle forme–fatigue de Banister calé sur tes ${M.n} courses, chronos et tests (forme ${M.tau1} j, fatigue ${M.tau2} j${M.perso ? ', constantes calées sur toi' : ', constantes usuelles'} ; il explique ${Math.round(Math.max(0, M.r2) * 100)} % de tes écarts de niveau, erreur ± ${fr1(M.sigma)} point).</span> <span>« Avec les actions » : plus de semaines creuses ni d’arrêts évitables, et le gain publié d’une meilleure répartition des intensités si elle te concerne.</span>`
        : `<span>Ton historique ne suffit pas pour le modèle personnel : ${esc(P.raison || '')}.</span> <span>« Sans changement » : ton niveau actuel gardé, aucun progrès supposé.</span> <span>« Avec les actions », repères publiés : la perte de VDOT de tes arrêts évitée (table de Daniels) et le gain d’une meilleure répartition des intensités (Muñoz 2014).</span>`}
        <span>C’est une estimation, pas une promesse.</span></p>
      <p class="an-src mono"><span>Sources</span> · ${src(P.src)}</p>
    </div>`;
  }
  function donnees(D) {
    const kv = [['Sorties relues', String(D.sorties)], ['Période', D.debut ? `${jour(D.debut)} – ${jour(D.fin)}` : '—'], ['Jugeables sur l’allure', `${D.jugeables} sur ${D.sorties}`],
      ['Avec tours', String(D.tours)], ['Temps au km seulement', String(D.km)], ['Moyennes seulement', String(D.moyennes)],
      ['Cardio ceinture', String(D.ceinture)], ['Cardio poignet', String(D.poignet)], ['Sans cardio', String(D.sansCardio)],
      ['Courses, chronos, tests', String(D.points)]];
    const notes = [];
    if (D.sansDp) notes.push(`<span>${D.sansDp} sortie${D.sansDp > 1 ? 's' : ''} sans dénivelé reçu : pas jugée${D.sansDp > 1 ? 's' : ''} sur l’allure.</span>`);
    if (D.vallonnees) notes.push(`<span>${D.vallonnees} sortie${D.vallonnees > 1 ? 's' : ''} vallonnée${D.vallonnees > 1 ? 's' : ''} (12 m/km et plus) : pas jugée${D.vallonnees > 1 ? 's' : ''} sur l’allure.</span>`);
    if (D.semainesInconnues) notes.push(`<span>${D.semainesInconnues} semaine${D.semainesInconnues > 1 ? 's' : ''} sans sortie ni rien d’autre enregistré par la montre : peut-être couru${D.semainesInconnues > 1 ? 'es' : 'e'} sans elle.</span>`);
    if (D.ecartees) notes.push(`<span>${D.ecartees} course${D.ecartees > 1 ? 's' : ''} ou chrono${D.ecartees > 1 ? 's' : ''} écarté${D.ecartees > 1 ? 's' : ''} : plus de 6 points de VDOT loin des autres.</span>`);
    notes.push('<span>Le cardio ne sert que s’il vient d’une ceinture.</span>');
    return `<dl class="an-kv bi-kv">${kv.map(([a, b]) => `<div><dt class="mono"><span>${a}</span></dt><dd>${b}</dd></div>`).join('')}</dl><p class="an-lim">${notes.join(' ')}</p>`;
  }
  function evolution(B) {
    const A = B.avant; if (!A || !A.date) return '';
    const ids = new Set(B.erreurs.map((e) => e.id)), av = new Map(A.erreurs || []);
    const reglees = [...av.keys()].filter((k) => !ids.has(k)), nouvelles = B.erreurs.filter((e) => !av.has(e.id));
    const titres = { E1: 'Footings trop rapides', E2: 'Trop de temps à intensité moyenne', E3: 'Volume irrégulier', E4: 'Hausses brusques de charge', E5: 'Arrêts', E6: 'Semaines trop uniformes', E7: 'Jours durs enchaînés', E8: 'Séances de qualité', E9: 'Sortie longue', E10: 'Toujours le même type de séance', E11: 'Départs trop rapides en course', E12: 'Affûtage manqué avant les courses', E13: 'Endurance qui lâche sur la longue' };
    return `<div class="an-cmp"><span class="mono"><span>Depuis le bilan du</span> <span>${jour(A.date)}</span></span>
      ${A.vdot != null && B.projection ? `<b><span>VDOT</span> <span>${fr1(A.vdot)} → ${fr1(B.projection.vdot0)}</span></b>` : ''}
      <small>${reglees.length ? `<span>Réglé :</span> <span>${reglees.map((k) => titres[k] || k).join(', ')}</span>. ` : ''}${nouvelles.length ? `<span>Nouveau :</span> <span>${nouvelles.map((e) => e.titre).join(', ')}</span>.` : ''}${!reglees.length && !nouvelles.length ? '<span>Mêmes points qu’au bilan précédent.</span>' : ''}</small></div>`;
  }
  function rendre(B) {
    if (!B) { root.innerHTML = '<div class="empty-card"><p><span>Pas encore de sorties à relire.</span></p></div>'; return; }
    const actions = B.erreurs.map((e) => ({ t: e.titre, a: e.action, c: e.confirme })).concat(B.profond.filter((p) => p.alerte && p.action).map((p) => ({ t: p.titre, a: p.action, c: true })));
    actions.sort((a, b) => (b.c ? 1 : 0) - (a.c ? 1 : 0));
    root.innerHTML = `<section class="bi" aria-label="Bilan complet">
      <div class="bi-head"><p class="bi-k mono"><span>Bilan complet</span> · <span>${jour(B.date)}</span></p>
        <button type="button" class="ctl" data-bilan="fermer"><span>Fermer</span></button></div>
      ${evolution(B)}
      <p class="an-m"><span>1. Ce que tes données permettent de juger</span></p>
      <div class="bi-bloc">${donnees(B.donnees)}</div>
      <p class="an-m"><span>2. Ce qui a pu freiner ta progression</span></p>
      ${B.erreurs.length ? B.erreurs.map(erreur).join('') : '<p class="bi-p bi-bloc"><span>Rien de net à reprocher sur ce que Tempo a pu juger.</span></p>'}
      ${B.profond.length ? `<p class="an-m"><span>3. En profondeur</span></p>${B.profond.map(profond).join('')}` : ''}
      <p class="an-m"><span>${B.profond.length ? '4' : '3'}. À mettre en place</span></p>
      ${actions.length ? `<ol class="bi-act">${actions.map((x) => `<li${x.c ? '' : ' class="grey"'}><b>${esc(x.t)}</b>${phr(x.a)}${x.c ? '' : '<small><span>à confirmer</span></small>'}</li>`).join('')}</ol>` : '<p class="bi-p bi-bloc"><span>Continuer comme ça.</span></p>'}
      <p class="an-m"><span>${B.profond.length ? '5' : '4'}. Ce que ça pourrait donner</span></p>
      <div class="bi-bloc">${projection(B.projection)}</div>
    </section>`;
  }
  // Animation de l'analyse (demande de judo, 20 déc. 2026) : le calcul est fait tout de suite, puis l'écran montre les étapes
  // une à une pendant quelques secondes, avec les vraies données (barres = km de chaque semaine reçue, chiffres du bilan).
  const ETAPE_MS = 1150;
  function semainesKm() {
    const H = (TD.historique ? TD.historique() : []) || []; if (!H.length) return [];
    const W = 7 * 864e5, t0 = Math.min(...H.map((r) => r.date)), n = Math.min(80, Math.floor((Date.now() - t0) / W) + 1);
    const km = Array(n).fill(0); H.forEach((r) => { const i = n - 1 - Math.floor((Date.now() - r.date) / W); if (i >= 0 && i < n) km[i] += r.km || 0; });
    return km;
  }
  function etapes(B) {
    const D = B.donnees, P = B.projection;
    return [
      ['Lecture de tes sorties', `${D.sorties} sorties · ${D.semaines} semaines`],
      ['Contrôle des données', `${D.jugeables} jugeables sur l’allure · ${D.ceinture} avec ceinture`],
      ['Allures de chaque époque', `${D.points} courses, chronos ou tests`],
      ['Recherche des erreurs', `13 règles · ${B.erreurs.length} trouvée${B.erreurs.length > 1 ? 's' : ''}`],
      ['Analyses en profondeur', `${B.profond.length} analyses possibles avec tes données`],
      ['Modèle forme–fatigue', P ? (P.methode === 'modele' ? `calé sur ${P.modele.n} points de performance` : 'repères publiés') : 'pas de VDOT actuel'],
      ['Projection à 24 semaines', P ? `VDOT ${fr1(P.vdot0)}` : '—'],
    ];
  }
  function animer(B, fin) {
    const km = semainesKm(), mx = Math.max(1, ...km), E = etapes(B);
    root.innerHTML = `<section class="bi-anim" aria-live="polite" aria-label="Analyse en cours">
      <p class="bi-k mono"><span>Bilan complet</span></p>
      <div class="bi-scan" aria-hidden="true">${km.map((k, i) => `<i style="height:${Math.max(3, Math.round(k / mx * 100))}%;animation-delay:${Math.round(i / Math.max(1, km.length) * ETAPE_MS * 2)}ms"></i>`).join('')}<b></b></div>
      <p class="bi-pc"><b>0</b><span> %</span></p>
      <ol class="bi-steps">${E.map(([t, d]) => `<li><i aria-hidden="true"></i><span class="bi-st"><span>${esc(t)}</span><small>${esc(d)}</small></span></li>`).join('')}</ol>
    </section>`;
    root.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const li = [...root.querySelectorAll('.bi-steps li')], pc = root.querySelector('.bi-pc b'), t0 = performance.now(), tot = E.length * ETAPE_MS;
    li[0].classList.add('en-cours');
    const tic = () => {
      const t = performance.now() - t0, k = Math.min(E.length, Math.floor(t / ETAPE_MS));
      li.forEach((x, i) => { x.classList.toggle('fait', i < k); x.classList.toggle('en-cours', i === k); });
      pc.textContent = String(Math.min(100, Math.round(t / tot * 100)));
      if (t < tot) requestAnimationFrame(tic); else setTimeout(fin, 350);
    };
    requestAnimationFrame(tic);
  }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bilan]'); if (!b) return;
    if (b.dataset.bilan === 'fermer') { accueil(); return; }
    b.disabled = true; b.innerHTML = '<span>Analyse de toutes tes sorties…</span>';
    setTimeout(() => {
      let B = null; try { B = TD.bilanComplet ? TD.bilanComplet() : null; } catch (err) { console.error('bilan', err); }
      if (!B) { rendre(B); return; }
      animer(B, () => { rendre(B); root.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
    }, 60);
  });
  accueil();
})();
