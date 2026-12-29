/* Version en test « modules » (demande de judo, 29 déc. 2026) : le mode pro rangé en modules, réservé à l'administrateur.
   Maquettes validées : https://claude.ai/artifact/LsVDmSQd4CtSMzMVkJwoM3
   Trois niveaux : la rubrique (des modules fermés : un nom, un chiffre, une ligne), la page du module (un sujet, un bloc ouvert, les
   autres repliés), le détail (méthode, sources). Rien n'est recopié : une page de module est l'écran du mode pro, dont on ne montre
   que les blocs du sujet. Une nouveauté du mode pro sans module se voit donc dans le parcours e2e (run-modules.mjs), qui vérifie que
   chaque titre du mode pro a sa place.
   Posé sur simple.js (pages, retour, séance, ressenti, renfo guidé), qui appelle `TempoModulesEcrans(outils)` ; les classes
   `simplifie modules` sont mises par index.html si tempo-version = modules et si un code administrateur est gardé sur l'appareil.
   Le code est revérifié par le serveur à chaque ouverture (feedback.js › TempoAdmin). */
window.TempoModulesEcrans = (o) => {
  const { V, TP, P, $, $$, esc, fr, duree, hm, jourLong, jourCourt, JOURS, JC, avecPlan, ic, btn, lien, rang, nom, allure, profil, avis, sortieDuJour, dateIx } = o;
  const PR = () => window.TempoProgres && window.TempoProgres.simple, A = () => window.TEMPO_A, EP = () => V.profil && V.profil.EP;
  const lire = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };

  /* ═════ Pièces ═════ */
  const M = (k) => `data-sp="module" data-v="${k}"`;
  const tuile = (t, v, s, attr, x = {}) => `<button type="button" class="md-t${x.al ? ' al' : ''}" ${attr}><span class="h"><span>${t}</span>${ic('av')}</span><span class="v"><b>${v}</b>${x.g || ''}</span><span class="s">${s}</span></button>`;
  const grille = (L, c = 2) => `<div class="md-g c${c}">${L.filter(Boolean).join('')}</div>`;
  const ligne = (t, attr, v = '', s = '') => `<button type="button" class="md-l" ${attr}><span class="n"><span>${t}</span>${s ? `<small>${s}</small>` : ''}</span>${v ? `<span class="k">${v}</span>` : ''}${ic('av')}</button>`;
  const tete = (t, d = '') => `<header class="md-h"><h1>${t}</h1><span class="d">${d}</span><button type="button" class="md-moi" data-tab="moi" aria-label="Moi"><span translate="no">${esc((V.prenom || '·').charAt(0).toUpperCase())}</span></button></header>`;
  const kv = (L) => `<dl class="md-kv">${L.filter((x) => x && x[1]).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
  const barres = (L) => { const m = Math.max(...L, 1), w = 6, n = L.length; return `<svg class="md-mini" width="${n * w}" height="24" viewBox="0 0 ${n * w} 24" aria-hidden="true">${L.map((v, i) => { const h = Math.max(2, v / m * 24); return `<rect class="${i === n - 1 ? 'a' : ''}" x="${i * w}" y="${(24 - h).toFixed(1)}" width="${w - 2}" height="${h.toFixed(1)}"/>`; }).join('')}</svg>`; };
  const courbe = (L) => { const a = Math.min(...L), b = Math.max(...L), W = 52, H = 24; const p = L.map((v, i) => [3 + i * (W - 6) / (L.length - 1), H - 4 - (v - a) / (b - a || 1) * (H - 8)]), f = p[p.length - 1]; return `<svg class="md-mini" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline points="${p.map((q) => q.map((x) => x.toFixed(1)).join()).join(' ')}"/><circle class="a" cx="${f[0].toFixed(1)}" cy="${f[1].toFixed(1)}" r="3"/></svg>`; };
  /** Bloc qui se déplie, dans une page dessinée ici. */
  const pli = (t, v, corps, x = {}) => `<details class="md-d"${x.ouvert ? ' open' : ''}><summary><span class="n">${t}</span><span class="k${x.al ? ' al' : ''}">${v}</span><i aria-hidden="true"></i></summary><div class="c">${corps}</div></details>`;
  const auj = () => `<span>${new Date().toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</span>`;
  const cas = (id) => (V.cases || []).find((c) => c.id === id);
  const signe = (t) => esc(String(t).replace(/^-/, '−'));

  /* ═════ Aujourd'hui ═════ */
  function jour() {
    if (!avecPlan()) return o.base.jour(); // sans plan : l'invitation à choisir un objectif, commune au mode simplifié
    const D = V.dispo, J = P.jour(TP.NOW, TP.TODAY), s = J.s, F = V.faite, d0 = new Date(new Date().toDateString()).getTime(), q = F && sortieDuJour(d0), Aj = V.adaptJour;
    const go = `data-sp="seance" data-w="${TP.NOW}" data-i="${TP.TODAY}"`, dm = TP.TODAY < 6 ? P.jour(TP.NOW, TP.TODAY + 1).s : null;
    let h = tete(V.prenom ? `<span>Bonjour</span> <span translate="no">${esc(V.prenom)}</span>` : 'Aujourd’hui', auj());
    if (D) h += `<button type="button" class="md-dispo" data-sp="forme"><b>${D.score}</b><span><strong>${esc(D.titre || '')}</strong><small class="${Aj ? 'al' : ''}">${esc(Aj ? Aj.titre : 'Disponibilité du jour')}</small></span>${ic('av')}</button>`;
    h += avis();
    const repos = s.f === 'r' || s.cancel, famille = ['q', 'v', 'race'].includes(s.f) ? 'dur' : '';
    let st = '', bas = '';
    if (F) { st = `<p class="md-st">${ic('ok')}<span>Faite</span></p>`; bas = q ? btn('Voir ma sortie', `data-sp="sortie" data-i="${dateIx(q)}"`) + btn('Séance', go, 'g') : btn('Ouvrir', go, 'g'); }
    else if (repos) bas = '';
    else if (s.manual || s.skipped) { st = `<p class="md-st">${ic(s.manual ? 'ok' : 'non')}<span>${s.manual ? 'Faite' : 'Pas faite'}</span></p>`; bas = btn('Ouvrir', go, 'g'); }
    else bas = (V.montre ? btn('Vers la montre', 'data-fiche="fit"') : btn('Séance faite', `data-sp="faite" data-w="${TP.NOW}" data-i="${TP.TODAY}"`)) + btn('Ouvrir', go, 'g');
    const [al, am] = repos ? [] : allure(s);
    const mesure = F ? [['Distance', F.km ? `${fr(F.km)} km` : ''], ['Durée', F.min ? duree(F.min * 60) : '']] : [['Distance', s.km ? `${fr(s.km)} km` : ''], ['Durée', J.sec ? duree(J.sec) : ''], [am ? 'Au plus vite' : 'Allure', al ? `${al}<small>/km</small>` : '']];
    h += `<section class="md-s ${F ? '' : famille}">${st}<h2>${F && s.f === 'r' ? 'Sortie' : repos ? nom(s) : esc(s.t)}</h2>${repos && !F ? `<p class="md-p">${s.off ? 'Prévu dans ton objectif.' : 'Ton corps progresse au repos.'}</p>` : `${kv(mesure)}${F ? '' : profil(s, 40)}`}${bas ? `<div class="md-b">${bas}</div>` : ''}</section>`;
    const fra = cas('fraicheur'), tsb = ((A() || {}).pmc || []).slice(-15).map((p) => p.tsb).filter(Number.isFinite), pts = fra && Math.round(tsb[tsb.length - 1]) !== Math.round(fra.v) ? tsb.slice(0, -1) : tsb, sk = V.semaineKm, S = P.semaine(TP.NOW), rk = J.renfo, senti = !!(s.feel && s.feel.saved);
    h += grille([
      fra && fra.txt !== '—' ? tuile('Mon corps', signe(fra.txt), 'Fraîcheur', 'data-sp="forme"', { al: fra.e === 'bad', g: pts.length > 3 ? courbe(pts) : '' }) : tuile('Mes sorties', String((V.analyses || V.debrief || []).length), 'Toutes, et en ajouter une', M('sorties')),
      tuile('Ma semaine', `${sk && sk.fait ? fr(sk.fait) : 0} / ${Math.round(S.km)}<small> km</small>`, dm ? `<span>Demain :</span> <span>${nom(dm).toLowerCase()}</span>${dm.km && !dm.cancel ? ` <span>${fr(dm.km)} km</span>` : ''}` : 'Dernier jour de la semaine', 'data-tab="plan"'),
      rk ? tuile('Renfo du jour', `${TP.RF_MIN[rk]} min`, s.f === 'r' ? 'Aujourd’hui' : 'Après la course', 'data-tab="muscu"') : tuile('Renfo', 'Aucun', 'Pas de renfo aujourd’hui', 'data-tab="muscu"'),
      J.sentir ? tuile('Mon ressenti', senti ? 'Noté' : 'À noter', 'Fatigue, douleur, malade', `data-sp="ressenti" data-w="${TP.NOW}" data-i="${TP.TODAY}"`) : tuile('Nutrition', 'Repas', 'Ceux du jour', 'data-tab="nutrition"')
    ]);
    return h + ligne('Le mot du coach', 'data-tab="coach"');
  }

  /* ═════ Mon corps ═════ */
  const ETAT = { ok: 'bon', mid: 'moyen', bad: 'à surveiller' };
  function forme() {
    const D = V.dispo; if (!D) return retour('Mon corps');
    const K = Object.fromEntries(D.kv || []), L = [];
    ['VFC de la nuit', 'Sommeil', 'Stress'].forEach((k) => { if (K[k] && !/non mesuré|^—$/.test(K[k])) L.push(`<div class="md-r"><span class="n">${k}</span><span class="k">${esc(K[k])}</span></div>`); });
    (V.cases || []).forEach((c, i) => L.push(`<button type="button" class="md-r case" data-case="${i}"><span class="n">${esc(c.t)}</span><span class="k${c.e === 'bad' ? ' al' : ''}"><b>${signe(c.txt)}</b>${ETAT[c.e] ? ` <span>${ETAT[c.e]}</span>` : ''}</span>${ic('av')}</button>`));
    const c = $('#s-jour > .coach[data-show="plan"]'), mot = c && c.textContent.trim();
    return `${retour('Mon corps')}<div class="md-hero"><b>${D.score}</b><div><h2 class="${D.verdict === 'repos' ? 'al' : ''}">${esc(D.titre)}</h2><p>${esc(V.adaptJour ? V.adaptJour.titre : D.phrase || '')}</p></div></div>
      ${V.adaptJour && !V.faite ? `<div class="md-b">${btn('Garder la séance prévue', 'data-sp="garder"', 'g')}</div>` : ''}
      <div class="md-rs">${L.join('')}<button type="button" class="md-r" data-fiche="dispo"><span class="n">Comment c’est calculé</span><span class="k">sources</span>${ic('av')}</button></div>
      ${mot ? `<div class="md-mot"><small>Le coach, d’après tes 7 dernières séances</small><p>${esc(mot)}</p></div>` : ''}
      ${avecPlan() && !V.planNolio ? ligne('J’ai mal quelque part', `data-sp="ressenti" data-w="${TP.NOW}" data-i="${TP.TODAY}"`) : ''}`;
  }
  const retour = (t) => `<header class="md-h r"><button type="button" class="md-re" data-sp="retour" aria-label="Retour">${ic('re')}</button><h1>${t}</h1></header>`;

  /* ═════ Séance ═════ */
  function seance({ w, i }) {
    const J = P.jour(w, i), s = J.s, fini = J.passe || s.manual || s.skipped || s.cancel, q = sortieDuJour(J.date.getTime()), at = `data-w="${w}" data-i="${i}"`, course = s.f !== 'r' && !s.cancel;
    const x = s.f !== 'r' || s.why ? P.pourquoi(w, i) : null, E = P.etapes(s), [al, am] = course ? allure(s) : [], L = [];
    if (s.spec && course) L.push(pli('Les étapes', J.sec ? duree(J.sec) : '', `${profil(s, 44)}<ol class="md-et">${E.map((e) => `<li class="r${e.r}"><span>${esc(e.n)}</span><small>${e.rec ? `<span>${/^\d/.test(e.d) ? 'repos' : 'puis'}</span> ` : ''}<span>${esc(e.d)}</span></small><b>${esc(e.a)}</b></li>`).join('')}</ol>`, { ouvert: true }));
    if (x) L.push(pli('Pourquoi cette séance', '', `<p>${x.why}</p>`, { ouvert: !L.length }));
    if (x && x.ok) L.push(pli('Réussie si', '', `<div>${x.ok}</div>`));
    const Aj = J.auj && V.adaptJour && !fini ? V.adaptJour : null;
    if (Aj || s.adapted) L.push(pli('Adaptée', '', `<p>${esc(Aj ? Aj.titre : s.adapted)}</p>${Aj && s.adapted && s.adapted !== Aj.titre ? `<p>${esc(s.adapted)}</p>` : ''}${Aj ? `<div class="md-b">${btn('Garder la séance prévue', 'data-sp="garder"', 'g')}</div>` : ''}`, { al: 1 }));
    if (x) L.push(pli('Tout le détail', 'sources', `<div class="dc-back">${x.plus}</div>`));
    const R = [], rl = (t, a, v = '') => R.push(`<button type="button" class="md-r" ${a}><span class="n">${t}</span><span class="k">${v}</span>${ic('av')}</button>`);
    if (q) rl('Voir ma sortie', `data-sp="sortie" data-i="${dateIx(q)}"`);
    if (J.renfo) rl('Renfo après la course', 'data-tab="muscu"', `${TP.RF_MIN[J.renfo]} min`);
    if (J.sentir) rl('Mon ressenti', `data-sp="ressenti" ${at}`, s.feel && s.feel.saved ? 'noté' : 'à noter');
    if (J.bouge && !s.nolio) rl('Déplacer', `data-sp="deplacer" ${at}`);
    if (!fini && s.alt && s.alt.length && !s.nolio) rl('Changer de séance', `data-sp="changer" ${at}`, `<span>${s.alt.length} idées</span>`);
    if (course && !J.passe && J.passer && !s.skipped && !s.manual) rl('Pas faite', `data-sp="passer" ${at}`);
    let bas = '';
    if (!J.passe && course) {
      if (s.skipped) bas = btn('Annuler « pas faite »', `data-sp="passer" data-v="0" ${at}`, 'g'); else if (s.manual) bas = btn('Annuler « faite »', `data-sp="faite" data-v="0" ${at}`, 'g');
      else { const ici = w === TP.NOW && i <= TP.TODAY; bas = (J.auj && V.montre ? btn('Vers la montre', 'data-fiche="fit"') : '') + (ici ? btn('Séance faite', `data-sp="faite" ${at}`, J.auj && V.montre ? 'g' : '') : ''); }
    }
    return `${retour(`<span>${jourLong(J.date)}</span>`)}<h2 class="md-t1">${s.f === 'r' ? nom(s) : esc(s.t)}</h2>${J.statut && fini ? `<p class="md-p"><b>${esc(J.statut[1])}</b>${s.d ? ` <span>${esc(s.d)}</span>` : ''}</p>` : ''}${s.f === 'r' ? `<p class="md-p">${s.off ? 'Prévu dans ton objectif.' : 'Ton corps progresse au repos.'}</p>` : ''}
      ${course ? kv([['Distance', s.km ? `${fr(s.km)} km` : ''], ['Durée', J.sec ? duree(J.sec) : ''], [am ? 'Au plus vite' : 'Allure', al ? `${al}<small>/km</small>` : '']]) : ''}
      <div class="md-ds">${L.join('')}</div><div class="md-rs">${R.join('')}</div>${bas ? `<div class="md-pied md-b">${bas}</div>` : ''}`;
  }

  /* ═════ Plan ═════ */
  let sem = null;
  function plan() {
    if (!avecPlan()) return o.base.plan();
    const U = P.vue(), w = sem = Math.max(1, Math.min(U.total, sem || U.now)), S = P.semaine(w), gt = $('#s-plan .goal-t'), sk = V.semaineKm;
    const c = gt.cloneNode(true); $$('.grey', c).forEach((x) => x.remove()); const obj = c.textContent.trim(), g = ((V.profil || {}).O || {}).g || {};
    const date = !U.nolio && g.type === 'course' && g.date ? new Date(g.date + 'T12:00:00') : null, jx = date ? Math.round((date - new Date(new Date().toDateString() + ' 12:00')) / 864e5) : null;
    const K = U.nolio ? [] : $$('#s-plan .goal-kv > div').map((d) => [($('.n', d) || {}).textContent || '', ($('.v', d) || {}).textContent || '']).filter(([, v]) => v && v !== '—');
    let h = tete('Plan', `<span>semaine ${U.now} sur ${U.total}</span>`);
    h += `<button type="button" class="md-obj" ${M('objectif')}><span class="h"><b>${esc(obj || 'Ton objectif')}</b><span class="k">${date ? `<span>${jourCourt(date)}</span>${jx > 0 ? ` <span>J−${jx}</span>` : ''}` : ''}</span>${ic('av')}</span>${K.length ? kv(K.map(([a, v]) => [`<span>${esc(a.replace(/ · Tempo$/, ''))}</span>`, esc(v)])) : ''}</button>`;
    h += avis(); const m = $('#s-plan .goal-maj:not(.sante-ok) b'); if (m && !(V.sante && V.sante.bloque)) h += ligne(esc(m.textContent), M('objectif'), 'voir');
    h += `<section class="md-w"><div class="t"><button type="button" data-sp="md-sem" data-v="${w - 1}" aria-label="Semaine précédente"${w < 2 ? ' disabled' : ''}>${ic('re')}</button><h2><span>${w === U.now ? 'Cette semaine' : `Semaine ${w}`}</span> <small><span>${w === U.now ? `${sk && sk.fait ? fr(sk.fait) : 0} / ` : ''}${fr(S.km)} km</span>${U.legeres.includes(w) ? ' · <span>légère</span>' : ''}</small></h2><button type="button" data-sp="md-sem" data-v="${w + 1}" aria-label="Semaine suivante"${w >= U.total ? ' disabled' : ''}>${ic('av')}</button></div><ol>${S.jours.map((J, i) => {
      const s = J.s, off = s.f === 'r' || s.cancel, dur = ['q', 'v', 'race'].includes(s.f), et = s.manual || (J.statut && J.statut[0] === 'ok' && J.passe) || (s.st === 'mid' && J.passe) ? 'ok' : s.skipped || s.st === 'miss' ? 'non' : '';
      return `<li><button type="button" class="${J.auj ? 'auj' : ''}${off ? ' r' : dur ? ' dur' : s.f === 'l' ? ' lg' : ''}" data-sp="seance" data-w="${w}" data-i="${i}"><i aria-hidden="true"></i><span class="j">${JC[i]} ${J.date.getDate()}</span><span class="n"><span>${s.f === 'r' || s.cancel ? nom(s) : esc(s.t)}</span>${J.auj ? ' <small>aujourd’hui</small>' : ''}${J.renfo ? ' <small>renfo</small>' : ''}</span>${et ? ic(et) : ''}<span class="k">${s.km && !s.cancel ? `${fr(s.km)} km` : ''}</span></button></li>`; }).join('')}</ol></section>`;
    h += ligne('La semaine en détail', M('semaine'), S.log ? `<span class="al">${S.log} ${S.log > 1 ? 'adaptations' : 'adaptation'}</span>` : '');
    const n = S.jours.filter((J) => J.s.km > 0 && !J.s.cancel).length, ab = ((U.moteur || {}).absences || []).filter((x) => x && new Date(x.a + 'T23:59:00') >= new Date()).length;
    return h + grille([tuile('Saison', `${U.total}<small> sem.</small>`, `<span>Pic à ${Math.round(U.max)} km</span>`, M('saison')), U.nolio ? '' : tuile('Absences', ab ? String(ab) : 'Aucune', 'Vacances', 'data-absences'), tuile('Réglages', `${n}<small> sorties</small>`, U.nolio ? 'Nolio' : lire('coach-mode') === 'statique' ? 'Statique' : 'Dynamique', M('reglages'))], 3);
  }

  /* ═════ Progrès ═════ */
  function progres() {
    const D = A(), X = PR(); if (!D || !X || !D.vdot) return o.base.progres();
    const goal = (EP() || {}).goalM || 21097.5, [pk, pl] = goal >= 30000 ? ['mar', 'Marathon'] : goal >= 15000 ? ['semi', 'Semi'] : ['t10', '10 km'], h12 = D.proj && D.proj[1] && D.proj[1].h[3];
    const env = (D.env || []).map((e) => e.v), an = env.length > 12 ? env[env.length - 1] - env[env.length - 13] : null, L = V.analyses || V.debrief || [], ok = L.filter((x) => x.vd === 'prod').length;
    const rec = [pl, 'Semi', '10 km', '5 km', 'Marathon'].map((ev) => [ev, X.recDe(ev)]).find(([, r]) => r), po = V.polar && V.polar.q4, z = D.z12w, fac = po ? po.p1 : z ? z[0] + z[1] : null, fond = cas('forme'), wk = (D.weeks || []).slice(-8).map((x) => x.km), seuil = X.seuil();
    return `${tete('Progrès', '12 dernières semaines')}<h2 class="md-sec">Où j’en suis</h2>${grille([
      tuile('Niveau', esc(X.vdot().replace(/ \(estimé\)$/, '')), /estimé/.test(X.vdot()) ? 'VDOT estimé' : an == null ? 'VDOT de Daniels' : `<span>VDOT, ${an >= 0 ? '+' : '−'}${fr(Math.abs(an))} en 12 mois</span>`, M('niveau'), { g: env.length > 3 ? courbe(env.slice(-12)) : '' }),
      h12 ? tuile('Projection', hm(h12[pk]), `<span>${pl}, dans 12 mois</span>`, M('projection')) : '',
      tuile('Allures et zones', seuil ? `${esc(seuil)}<small>/km</small>` : '—', 'Au seuil', M('allures')),
      tuile('Records', rec ? hm(rec[1].t) : '—', rec ? `<span>${rec[0]}, ${rec[1].y}</span>` : 'Aucun temps mesuré', M('records'))])}
      <h2 class="md-sec">Ce que je cours</h2>${grille([
      tuile('Sorties', String(L.length), `<span>${ok} ${ok > 1 ? 'productives' : 'productive'}</span>`, M('sorties')),
      tuile('Volume', `${Math.round(D.km12w || 0)} km`, 'Par semaine', M('volume'), { g: wk.length > 3 ? barres(wk) : '' }),
      tuile('Intensité', fac == null ? '—' : `${Math.round(fac * 100)} %`, 'En facile, repère 80 %', M('intensite')),
      tuile('Ma charge', fond ? esc(fond.txt) : '—', 'Forme de fond, 42 jours', M('charge'))])}
      ${grille([ligne('Bilan complet', M('bilan')), ligne('Labo', M('labo'))])}`;
  }

  /* ═════ Muscu ═════ */
  function muscu() {
    const R = window.TempoRenfoCore; if (!R) return tete('Muscu');
    const F = o.rfSeance(), s = F.s, eq = o.eq(), L = [];
    if (avecPlan()) for (let i = TP.TODAY, vu = false; i < 7; i++) { const k = TP.renfoKey(TP.NOW, i); if (!k) continue; if (!vu) { vu = true; continue; } const x = TP.renfoOpts ? TP.renfoOpts(TP.NOW, eq) : { level: 1, opts: {} }, b = R.buildSession(k, eq, x.level, [], x.opts); L.push(ligne(`<span>${JOURS[i]} :</span> <span>${esc(b.title)}</span>`, M('renfo-semaine'), `${b.minutes} min`)); }
    return `${tete('Muscu', F.quand ? '' : 'séance libre')}<section class="md-s"><h2>${esc(s.title)}</h2><p class="md-p">${F.quand ? `<span>${F.quand}</span> · ` : ''}<span>${s.minutes} min</span></p><div class="md-exs">${F.items.map((it) => `<button type="button" data-sp="rf-fiche" data-v="${it.ex.id}"><span>${esc(it.ex.name)}</span><small>${esc(it.dose)}</small></button>`).join('')}</div><div class="md-b">${btn(F.fini ? 'Recommencer' : F.k || F.n ? 'Reprendre' : 'Commencer', 'data-sp="guide"')}</div></section>${L.join('') || (F.quand ? ligne('Ma semaine de renfo', M('renfo-semaine')) : '')}
      ${grille([tuile('Exercices', String(R.EXERCISES.length), 'Par type et matériel', M('exercices')), tuile('Zone fragile', `${Object.keys(R.FOCUS).length} zones`, 'Achille, tibias, genou', M('zone')), tuile('Mon matériel', ['Aucun', 'Haltères', 'Salle'][eq], 'Les séances s’adaptent', M('materiel')), tuile('Dans ton corps', '÷ 3', 'Blessures, avec du renfo', M('renfo-corps'))])}`;
  }

  /* ═════ Nutrition ═════ */
  function nutrition() {
    const N = window.TempoNutri && window.TempoNutri.simple; if (!N) return tete('Nutrition');
    const J = N.jour(), p = N.etat ? N.etat() : {};
    return `${tete('Nutrition', `<span>${esc(J.charge).toLowerCase()}</span>`)}<button type="button" class="md-obj" ${M('repas')}>${kv([['Glucides', `${J.C} g`], ['Protéines', `${J.P} g`], ['Eau', `${fr(J.eau)} L`]])}${ic('av')}</button>
      <section class="md-w rp"><h2><span>Mes repas</span> <small>${J.kcal} kcal</small></h2><ol>${J.repas.map((m) => `<li><button type="button" class="m" data-sp="recette" data-v="${m.id}" data-f="${m.f}"><span class="n"><small>${m.nom}</small><span>${m.plat}</span></span><span class="k">${m.min} min</span></button><button type="button" class="a" data-sp="autre-repas" data-v="${m.slot}" aria-label="Autre idée">${ic('tour')}</button></li>`).join('')}</ol></section>
      ${grille([tuile('Semaine', '7 jours', 'Selon la charge', M('n-semaine')), tuile('Recettes', String(p.recettes || 250), 'À ton régime', M('recettes')), tuile('Eau', `${fr(J.eau)} L`, 'Et ta sueur', M('eau')), tuile('Course', 'Jour J', 'Quoi manger', M('n-course')), tuile('Poids', p.kg ? `${fr(p.kg)}<small> kg</small>` : 'Forme', p.vise ? 'Objectif en cours' : 'Poids de forme', M('poids')), tuile('Régime', p.excl ? String(p.excl) : 'Choix', p.excl ? 'Exclusions' : 'Et allergies', M('regime'))], 3)}`;
  }

  /* ═════ Moi ═════ */
  function moi() {
    const O = (V.profil && V.profil.O) || {}, S = (V.services || []).filter((x) => x[2]).map((x) => x[0]), photo = lire('tempo-photo') || '', G = o.groupes().map((g, k) => [o.titreG(g), k]);
    const a = (r) => G.find(([t]) => r.test(t)), gr = (r, t, v, s) => { const x = a(r); return x ? ligne(t, `data-sp="moi-groupe" data-v="${x[1]}" data-t="${t}"`, v, s) : ''; };
    const connus = /^(Montres|Mes données|Affichage|Tout effacer|Administration|Une question|Groupes)/;
    return `<header class="md-h r"><button type="button" class="md-re" data-sp="retour" aria-label="Retour">${ic('re')}</button><h1>Moi</h1></header>
      <button type="button" class="md-qui" data-sp="photo"><span class="a"${photo ? ` style="background-image:url('${photo}')"` : ''} translate="no">${photo ? '' : esc((V.prenom || '·').charAt(0).toUpperCase())}</span><b translate="no">${esc(V.prenom || '')}</b></button>
      ${gr(/^Montres/, 'Montres et services', S.length ? `<span translate="no">${esc(S[0])}</span>` : 'aucune')}${O.v || V.profil ? ligne('Mon profil', 'data-sp="reponses"', '', 'Cœur, références, santé') : ''}${ligne('Mon objectif', 'data-goal-open')}
      ${gr(/^Affichage/, 'Affichage et langue')}${ligne('Mode de l’appli', 'data-sp="modes"', 'en test')}${gr(/^Groupes/, 'Groupes et défis')}${G.filter(([t]) => !connus.test(t)).map(([t, k]) => ligne(esc(t), `data-sp="moi-groupe" data-v="${k}" data-t="${esc(t)}"`)).join('')}
      ${ligne('Mes données', 'data-sp="donnees"', '', 'Exporter, tout effacer')}${ligne('Aide et retours', 'data-tab="feedback"', '', 'Écrire à l’équipe de Tempo')}${gr(/^Administration/, 'Administration')}`;
  }
  const modes = () => `${retour('Mode de l’appli')}<p class="md-p"><span>Tu essaies la version rangée en modules, réservée à l’administrateur.</span> <span>Tes données sont les mêmes dans chaque mode.</span></p><div class="md-rs">
    <button type="button" class="md-r" data-mode="pro"><span class="n">Revenir au mode pro</span>${ic('av')}</button><button type="button" class="md-r" data-mode="simplifie"><span class="n">Mode simplifié</span>${ic('av')}</button><button type="button" class="md-r" data-debutant><span class="n">Mode débutant</span>${ic('av')}</button></div>`;

  /* ═════ Les modules : quels blocs du mode pro sur quelle page ═════
     id : rubrique · p, sub : page de Progrès ou de Nutrition · seuls : éléments directs de l'écran à garder · titres : blocs gardés
     (d'après leur titre) · cache : éléments retirés · plus : blocs repris d'autres pages de Progrès · plat : rien ne se replie · nu : sans ce qui précède le premier titre */
  const Mo = {
    objectif: { id: 'plan', t: 'Objectif', seuls: '.goal, .goal-maj', plat: 1 },
    semaine: { id: 'plan', t: 'La semaine en détail', seuls: '.wk-head, .adapt, #days, .coach', plat: 1 },
    saison: { id: 'plan', t: 'Saison', seuls: '.tl', plat: 1 },
    reglages: { id: 'plan', t: 'Réglages du plan', titres: /^Réglages/, plat: 1 },
    niveau: { id: 'progres', p: 'forme', t: 'Niveau', titres: /^Temps estimés|^Les sources|^Pas utilisées|^Ce que Tempo/, plus: [['evolution', /^VDOT|^Efficacité/, 1]] },
    volume: { id: 'progres', p: 'forme', t: 'Volume', titres: /volume/i, cache: '.pg-hero, #pg-how, #pg-sources', plus: [['evolution', /^Kilomètres/], ['stats', /^Calendrier/]] },
    allures: { id: 'progres', p: 'allures', t: 'Allures et zones', titres: /./ },
    records: { id: 'progres', t: 'Records', p: 'vide', plus: [['proj', /^Tes records/], ['stats', /^Meilleurs temps/], ['evolution', /^Année par année/]] },
    projection: { id: 'progres', p: 'plus', sub: 'proj', t: 'Projection', titres: /projeté$/, cache: '.pr-sub' },
    sorties: { id: 'progres', p: 'sorties', t: 'Sorties', titres: /^Dernières sorties/, cache: '#an-bilan, .po', actions: 1, plat: 1 },
    intensite: { id: 'progres', p: 'sorties', t: 'Intensité', titres: /^Répartition/, cache: '#an-bilan, .an-sum, .an-list, .an-meth', plus: [['stats', /^Intensités/]] },
    bilan: { id: 'progres', p: 'sorties', t: 'Bilan complet', cache: '#an', titres: /./, plat: 1, plus: [['prog', /./, 1]] },
    charge: { id: 'progres', p: 'plus', sub: 'stats', t: 'Ma charge', titres: /^La forme/, cache: '.pr-sub', plus: [['labo', /^Pics de séance/]] },
    labo: { id: 'progres', p: 'plus', sub: 'labo', t: 'Labo', titres: /^(?!Pics de séance)/, cache: '.pr-sub' },
    'renfo-semaine': { id: 'muscu', t: 'Ma semaine de renfo', titres: /^Cette semaine/, nu: 1, plat: 1 },
    exercices: { id: 'muscu', t: 'Exercices', titres: /^Les exercices/, nu: 1, plat: 1 },
    zone: { id: 'muscu', t: 'Zone fragile', titres: /^Une zone/, nu: 1, plat: 1 },
    materiel: { id: 'muscu', t: 'Mon matériel', titres: /^Ton matériel/, nu: 1, plat: 1 },
    'renfo-corps': { id: 'muscu', t: 'Dans ton corps', titres: /^Les règles/ },
    repas: { id: 'nutrition', p: 'jour', t: 'La journée', titres: /./ }, 'n-semaine': { id: 'nutrition', p: 'semaine', t: 'La semaine', titres: /./, plat: 1 }, recettes: { id: 'nutrition', p: 'recettes', t: 'Recettes', titres: /./, plat: 1 },
    eau: { id: 'nutrition', p: 'eau', t: 'Eau', titres: /./, plat: 1 }, 'n-course': { id: 'nutrition', p: 'course', t: 'Avant une course', titres: /./, plat: 1 }, poids: { id: 'nutrition', p: 'poids', t: 'Poids', titres: /./, plat: 1 }, regime: { id: 'nutrition', p: 'regime', t: 'Régime', titres: /./, plat: 1 }
  };
  const ouverts = new Map(); // blocs dépliés ou repliés à la main, le temps de la page
  function ouvrir(k, x = {}) {
    const m = Mo[k]; if (!m) return; const s = $('#s-' + m.id);
    if (m.sub && PR()) PR().sous(m.sub);
    o.plein(m.id, { t: m.t, p: m.p === 'vide' ? 'forme' : m.p, module: k });
    if (m.plus && PR()) { const d = document.createElement('div'); d.className = 'pr md-plus'; m.plus.forEach(([p, r, tete1]) => d.appendChild(morceaux(p, r, tete1))); s.appendChild(d); }
    if (m.actions) $('.sp-tete', s).insertAdjacentHTML('afterend', `<div class="md-act md-plus">${avecPlan() || V.etat ? ligne('Toutes mes séances', 'data-histo') + ligne('Ajouter une sortie sans montre', 'data-sortie') : ''}</div>`);
    ranger(s); s.scrollTop = 0; if (x.vers) setTimeout(() => { const e = $(x.vers, s); if (e) e.scrollIntoView({ block: 'start' }); }, 80);
  }
  const titre = (h) => window.TempoLangue.origine($('.mono', h) || h);
  /** Blocs d'une autre page de Progrès, choisis par leur titre ; tete1 = garder aussi ce qui précède le premier titre. */
  function morceaux(p, r, tete1) {
    const f = document.createDocumentFragment(), t = document.createElement('div'); t.innerHTML = PR().html(p); let garde = !!tete1;
    [...t.children].forEach((e) => { if (e.classList.contains('sec-h')) garde = r.test(titre(e)); if (garde && !e.matches('h2.hello')) f.appendChild(e); });
    return f;
  }
  /** Montre les blocs du module, replie tout sauf le premier. Un bloc = un titre .sec-h et ce qui le suit. */
  function ranger(s) {
    const m = Mo[s.dataset.module]; $$('.md-off, .md-plie, .md-bl', s).forEach((e) => { e.classList.remove('md-off', 'md-plie', 'md-bl'); });
    if (!m || !s.classList.contains('sp-plein')) return;
    if (m.seuls) { [...s.children].forEach((e) => { if (!e.matches('.sp, .sp-tete, .md-plus') && !e.matches(m.seuls)) e.classList.add('md-off'); }); return; }
    if (m.p === 'vide') [...s.children].forEach((e) => { if (!e.matches('.sp, .sp-tete, .md-plus')) e.classList.add('md-off'); });
    if (m.cache) $$(m.cache, s).forEach((e) => e.classList.add('md-off'));
    let premier = true;
    const boites = [...new Set($$('.sec-h', s).filter((h) => !h.closest('.sp, .md-off, .rf-old, [hidden]') && getComputedStyle(h).display !== 'none').map((h) => h.parentElement))];
    boites.forEach((b) => {
      let g = null; const mien = b.classList.contains('md-plus');
      [...b.children].forEach((e) => {
        if (e.matches('.sp, .sp-tete')) return;
        if (e.classList.contains('md-plus')) { g = null; return; }
        if (e.classList.contains('sec-h')) {
          const t = titre(e); g = { ok: mien || (m.titres && m.titres.test(t)) };
          if (!g.ok) { e.classList.add('md-off'); return; }
          if (m.plat) return;
          const cle = s.dataset.module + '|' + t; g.ouvert = ouverts.has(cle) ? ouverts.get(cle) : premier; premier = false;
          e.classList.add('md-bl'); e.dataset.cle = cle; e.setAttribute('role', 'button'); e.tabIndex = 0; e.setAttribute('aria-expanded', String(g.ouvert)); return;
        }
        if (!g) { if (m.nu || (m.id === 'plan' && !$('.sec-h', e))) e.classList.add('md-off'); return; }
        if (!g.ok) e.classList.add('md-off'); else if (!m.plat && !g.ouvert) e.classList.add('md-plie');
      });
    });
  }
  const basculer = (h) => { ouverts.set(h.dataset.cle, h.getAttribute('aria-expanded') !== 'true'); ranger(h.closest('.screen')); };
  document.addEventListener('click', (e) => { const h = e.target.closest('.md-bl'); if (h && h.closest('.sp-plein')) basculer(h); });
  document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.md-bl')) { e.preventDefault(); basculer(e.target); } });
  // le mode pro redessine ses blocs (scénario, matériel, zone, recette…) : on les range à nouveau
  ['plan', 'progres', 'muscu', 'nutrition'].forEach((id) => { const s = $('#s-' + id); let t = 0; if (s) new MutationObserver(() => { if (!t && s.dataset.module) t = setTimeout(() => { t = 0; if (s.dataset.module) ranger(s); }, 0); }).observe(s, { childList: true, subtree: true }); });

  // un lien du mode pro vers une page de Progrès ouvre le module qui en parle
  const PG = { sorties: 'sorties', forme: 'niveau', evolution: 'volume', allures: 'allures', plus: 'projection' };
  window.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-pg-va]'); if (b) { e.stopPropagation(); ouvrir(PG[b.dataset.pgVa] || 'niveau'); } }, true);

  return {
    faces: { jour, plan, progres, muscu, nutrition, moi }, pages: { forme, seance, modes, guide: () => o.base.muscu() },
    act: {
      plein: (b) => { o.fermerPages(); const { v, p, vers } = b.dataset; ouvrir(v === 'plan' ? (vers === '.adapt' ? 'semaine' : 'objectif') : v === 'progres' ? PG[p] || 'niveau' : v === 'muscu' ? 'exercices' : v === 'nutrition' ? { semaine: 'n-semaine', course: 'n-course', jour: 'repas' }[p] || p : ''); if (v === 'jour') o.plein('jour', { t: b.dataset.t }); },
      module: (b) => { o.fermerPages(); ouvrir(b.dataset.v, { vers: b.dataset.vers }); }, 'md-sem': (b) => { sem = +b.dataset.v; const l = b.getAttribute('aria-label'); o.dessiner('plan'); const n = $$('#s-plan .md-w .t button').find((x) => x.getAttribute('aria-label') === l); if (n) n.focus({ preventScroll: true }); },
      guide: () => o.ouvrirPage('guide'), modes: () => o.ouvrirPage('modes'),
      donnees: () => { const G = o.groupes(), els = G.filter((g) => /^(Mes données|Tout effacer)/.test(o.titreG(g))).flatMap((g) => g.els); o.plein('moi', { t: 'Mes données', seuls: els }); }
    },
    ouvrir, modules: Mo,
    ferme: (s) => { if (!s.dataset.module) return; delete s.dataset.module; $$(':scope > .md-plus', s).forEach((e) => e.remove()); ouverts.clear(); $$('.md-bl', s).forEach((e) => { e.removeAttribute('role'); e.removeAttribute('tabindex'); e.removeAttribute('aria-expanded'); }); ranger(s); }
  };
};
