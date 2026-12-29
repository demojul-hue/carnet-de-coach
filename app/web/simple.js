/* Mode simplifié (choix de judo, 28 déc. 2026) : la même appli que le mode pro, avec les mêmes données et les mêmes actions,
   en plus clair. Ce n'est pas la version débutant (app/debutant), qui est une autre appli.
   Actif seulement si la clé tempo-version vaut « simplifie » (index.html pose alors la classe `simplifie` sur <html>) ;
   le mode pro reste celui de tout le monde.
   Chaque rubrique a deux faces dans la même <section> :
   - la face simple (.sp), dessinée ici : une question, une réponse, un bouton ;
   - la face complète (.sp-plein) : l'écran du mode pro tel quel, nettoyé par simple.css, ouvert par « Tout… ».
   Une nouveauté du mode pro est donc toujours là, dans la face complète, sans rien faire ici.
   Règles : 3 rubriques en bas ; rouge = aujourd'hui et effort dur, rien d'autre ; texte ≥ 13 px ; aucune donnée d'exemple. */
(() => {
  if (!document.documentElement.classList.contains('simplifie')) return;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const vp = $('.viewport'), V = window.TempoVrai || {}, TP = window.TempoPlan, P = TP && TP.simple; if (!vp || !P) return;
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const fr = (n, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toString().replace('.', ',');
  const ms = (s) => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const hm = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
  const duree = (s) => { const m = Math.round(s / 60); return m < 100 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
  const maj = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const jourLong = (d) => maj(new Date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));
  const jourCourt = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'], JC = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];
  const avecPlan = () => V.etat === 'plan' && !!(V.plan && V.plan.wk);

  /* ═════ Petites pièces ═════ */
  const IC = {
    av: '<path d="M9 5l7 7-7 7"/>', re: '<path d="M15 5l-7 7 7 7"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.500"/>', non: '<path d="M6 12h12"/>', tour: '<path d="M19 12a7 7 0 1 1-2.200-5.100M19 4v4h-4"/>',
    jour: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/>', plan: '<rect x="4" y="5.500" width="16" height="14.500" rx="3"/><path d="M4 10h16M8.500 3v4M15.500 3v4"/>', progres: '<path d="M4 17l5.500-6 4 3.500L20 7M15 7h5v5"/>',
    renfo: '<path d="M3 12h18M6 8v8M18 8v8"/>', repas: '<path d="M8 4v6a2.500 2.500 0 0 0 5 0V4M10.500 4v16M17 4c-2 1.500-2 6 0 7.500V20"/>'
  };
  const ic = (k, c = '') => `<svg class="sp-ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
  const tete = (t, o = {}) => `<header class="sp-h">${o.retour ? `<button type="button" class="sp-re" data-sp="retour" aria-label="Retour">${ic('re')}</button>` : ''}<span class="sp-ht">${t}</span>${o.moi ? `<button type="button" class="sp-moi" data-tab="moi" aria-label="Moi"><span translate="no">${esc((V.prenom || '·').charAt(0).toUpperCase())}</span></button>` : o.droite ? `<span class="sp-hd">${o.droite}</span>` : ''}</header>`;
  const btn = (t, attr, c = '') => `<button type="button" class="sp-b ${c}" ${attr}><span>${t}</span></button>`;
  const lien = (t, attr) => `<button type="button" class="sp-l" ${attr}><span>${t}</span>${ic('av', 'g')}</button>`;
  const rang = (t, attr, v = '') => `<li><button type="button" class="sp-r" ${attr}><span class="sp-rt">${t}</span><span class="sp-rv">${v}</span>${ic('av', 'g')}</button></li>`;
  const fig = (v, l) => `<div class="sp-f"><b>${v}</b><span>${l}</span></div>`;
  const carte = (k, t, c = '') => `<div class="sp-c ${c}"><span class="sp-k">${k}</span><p>${t}</p></div>`;
  const batterie = (v, c = '') => `<svg class="sp-bat ${c}" viewBox="0 0 50 24" aria-hidden="true"><rect class="o" x="1" y="1" width="44" height="22" rx="7"/><rect class="p" x="5" y="5" width="${Math.max(3, Math.round(36 * Math.min(100, v) / 100))}" height="14" rx="3"/><rect class="p" x="47" y="8" width="3" height="8" rx="1.500"/></svg>`;

  /** Nom court d'une séance : un mot que tout le monde comprend ; le nom complet est dans la page de la séance. */
  function nom(s) {
    const t = String(s.t || '');
    if (s.f === 'r') return s.off ? 'Sans course' : 'Repos';
    if (s.f === 'race') return 'Course';
    if (s.nolio) return t.replace(/\s*[·:].*$/, '').slice(0, 26);
    if (s.cancel) return 'Annulée';
    if (/course-marche|marche/i.test(t)) return 'Course et marche';
    if (s.f === 'l') return 'Sortie longue';
    if (/test/i.test(t)) return 'Test';
    if (/fartlek|allègre/i.test(t)) return 'Fartlek';
    if (/côte/i.test(t)) return 'Côtes';
    if (/descente/i.test(t)) return 'Descentes';
    if (s.f === 'v') return 'Vitesse';
    if (s.f === 'q') return /progressif/i.test(t) ? 'Progressif' : /tempo/i.test(t) ? 'Tempo' : /seuil/i.test(t) ? 'Seuil' : 'Allure course';
    return 'Footing';
  }
  /** Dessin de la séance : largeur = durée, hauteur = effort, rouge = effort dur. Une séance facile est une forme pleine. */
  function profil(s, h = 150) {
    const L = P.profil(s); if (!L.length) return '';
    const W = 320, tot = L.reduce((a, x) => a + x.t, 0) || 1;
    if (L.every((x) => !x.r)) return `<svg class="sp-pf" viewBox="0 0 ${W} ${h}" preserveAspectRatio="none" aria-hidden="true"><path class="z" d="M0 ${h}V${h * .62}C26 ${h * .5} 48 ${h * .46} 76 ${h * .46}H250C278 ${h * .46} 300 ${h * .52} ${W} ${h * .62}V${h}Z"/><path class="t" d="M0 ${h * .62}C26 ${h * .5} 48 ${h * .46} 76 ${h * .46}H250C278 ${h * .46} 300 ${h * .52} ${W} ${h * .62}"/></svg>`;
    const g = L.length > 30 ? 1 : 2; let x = 0;
    return `<svg class="sp-pf" viewBox="0 0 ${W} ${h}" aria-hidden="true">${L.map((p) => { const w = p.t / tot * W, H = Math.max(10, p.h * h), r = `<rect class="r${p.r}" x="${(x + g / 2).toFixed(1)}" y="${(h - H).toFixed(1)}" width="${Math.max(1.5, w - g).toFixed(1)}" height="${H.toFixed(1)}" rx="${Math.min(5, Math.max(1, w / 3)).toFixed(1)}"/>`; x += w; return r; }).join('')}</svg>`;
  }
  /** Allure principale de la séance, pour les trois chiffres. */
  const allure = (s) => { if (P.lente(s)) return [P.lente(s), 'ou plus lent']; const E = P.etapes(s), x = E.find((e) => e.r === 2) || E.find((e) => e.a && e.n !== 'Échauffement') || E[0]; return x && /^\d/.test(x.a) ? [x.a] : []; };
  const trois = (km, sec, al, m) => `<div class="sp-3">${km ? fig(`${fr(km)} km`, 'distance') : ''}${sec ? fig(duree(sec), 'durée') : ''}${al ? fig(al, m || 'par km') : ''}</div>`;

  /* ═════ Aujourd'hui ═════ */
  const VERDICT = { pret: 'Tu es prêt', doucement: 'Va doucement', repos: 'Repose-toi' };
  const sortieDuJour = (d0) => (V.debrief || []).find((x) => x.sport === 'run' && x.quand >= d0 && x.quand < d0 + 864e5);
  const dateIx = (x) => (V.analyses || V.debrief || []).indexOf(x);
  function avis() { // santé : dit avant tout le reste
    if (!V.sante || !V.sante.bloque) return '';
    return `<div class="sp-c alerte" role="note"><span class="sp-k">Avis médical attendu</span><p>${V.sante.niveau >= 4 ? '<span>Consulte un médecin avant de courir.</span> <span>Si la douleur est là maintenant, appelle le 112.</span>' : '<span>Reste sur des sorties très faciles en attendant ton médecin.</span>'}</p>${lien('Mon médecin est d’accord', 'data-sp="plein" data-v="plan" data-t="Tout le plan"')}</div>`;
  }
  function jour() {
    const d0 = new Date(new Date().toDateString()).getTime(), D = V.dispo;
    let h = tete(jourLong(Date.now()), { moi: 1 });
    if (D) h += `<button type="button" class="sp-dispo" data-sp="forme">${batterie(D.score)}<b>${esc(D.titre || VERDICT[D.verdict] || '')}</b><span class="n">${D.score}</span>${ic('av', 'g')}</button>`;
    h += avis();
    if (avecPlan()) {
      const J = P.jour(TP.NOW, TP.TODAY), s = J.s, F = V.faite, q = F && sortieDuJour(d0), dm = TP.TODAY < 6 ? P.jour(TP.NOW, TP.TODAY + 1).s : null;
      const go = `data-sp="seance" data-w="${TP.NOW}" data-i="${TP.TODAY}"`;
      if (F) h += `<section class="sp-hero"><button type="button" class="sp-hb" ${q ? `data-sp="sortie" data-i="${dateIx(q)}"` : go}><span class="sp-fait">${ic('ok')}<span>Faite</span></span><span class="sp-t1">${s.f === 'r' ? 'Sortie' : nom(s)}</span>${trois(F.km, (F.min || 0) * 60, F.km && F.min ? ms(F.min * 60 / F.km) : '')}</button>${q ? btn('Voir ma sortie', `data-sp="sortie" data-i="${dateIx(q)}"`) : ''}</section>`;
      else if (s.f === 'r' || s.cancel) h += `<section class="sp-hero"><button type="button" class="sp-hb" ${go}><span class="sp-t1">${nom(s)}</span><span class="sp-p">${s.off ? 'Prévu dans ton objectif.' : 'Ton corps progresse au repos.'}</span></button></section>`;
      else if (s.manual || s.skipped) h += `<section class="sp-hero"><button type="button" class="sp-hb" ${go}><span class="sp-fait">${ic(s.manual ? 'ok' : 'non')}<span>${s.manual ? 'Faite' : 'Pas faite'}</span></span><span class="sp-t1">${nom(s)}</span></button></section>`;
      else {
        const A = V.adaptJour, mot = A ? `<p class="sp-note"><b>${esc(A.titre)}</b></p>` : s.adapted ? '<p class="sp-note"><b>Séance adaptée</b></p>' : '';
        h += `<section class="sp-hero"><button type="button" class="sp-hb" ${go}><span class="sp-t1${nom(s).length > 12 ? ' long' : ''}">${nom(s)}</span>${mot}${profil(s)}${trois(s.km, J.sec, ...allure(s))}</button>${V.montre && V.connecte ? btn('Envoyer à la montre', 'data-fiche="fit"') : btn('Séance faite', `data-sp="faite" data-w="${TP.NOW}" data-i="${TP.TODAY}"`)}${A ? lien('Garder la séance prévue', 'data-sp="garder"') : ''}</section>`;
      }
      const rk = J.renfo;
      h += tuiles(rk ? `${TP.RF_MIN[rk]} min` : '');
      if (dm) h += `<ul class="sp-ul">${rang('Demain', `data-sp="seance" data-w="${TP.NOW}" data-i="${TP.TODAY + 1}"`, `<span>${nom(dm)}</span>${dm.km && !dm.cancel ? ` <span>${fr(dm.km)} km</span>` : ''}`)}</ul>`;
    } else {
      h += `<section class="sp-hero"><span class="sp-t1 long">Ton objectif</span><span class="sp-p">Une course, une distance ou juste courir : Tempo fait ton plan.</span>${btn('Choisir mon objectif', 'data-goal-open')}</section>${tuiles('')}`;
      const M = V.manuel || [];
      if (V.etat === 'deb') h += `<ul class="sp-ul">${rang('Noter une sortie', 'data-sortie', M.length ? `<span>${M.length} ${M.length > 1 ? 'sorties' : 'sortie'}</span>` : '')}${rang('Relier une montre', 'data-ob-goto="montre"')}</ul>`;
    }
    h += `<ul class="sp-ul">${avecPlan() && V.etat === 'plan' && !V.connecte ? rang('Noter une sortie', 'data-sortie') : ''}${rang('Le mot du coach', 'data-tab="coach"')}${rang('Tout voir', 'data-sp="plein" data-v="jour" data-t="Aujourd’hui"')}</ul>`;
    return h;
  }
  const repasN = () => { const N = window.TempoNutri; try { return N && N.simple ? N.simple.jour().repas.length : 0; } catch (e) { return 0; } };
  const tuiles = (rf) => { const n = repasN(); return `<div class="sp-tu"><button type="button" data-tab="muscu">${ic('renfo')}<span><b>Renfo</b><small>${rf}</small></span></button><button type="button" data-tab="nutrition">${ic('repas')}<span><b>Repas</b><small>${n ? `<span>${n} idées</span>` : ''}</small></span></button></div>`; };

  /* ═════ Forme du jour ═════ */
  const NIV = { ok: ['bon', 'Bon'], mid: ['moyen', 'Moyen'], bad: ['bas', 'À surveiller'] };
  function forme() {
    const D = V.dispo; if (!D) return tete('Forme du jour', { retour: 1 });
    const kv = Object.fromEntries(D.kv || []), L = [];
    const mesure = (k) => kv[k] && !/non mesuré|^—$/.test(kv[k]);
    (V.cases || []).forEach((c, i) => L.push(`<li><button type="button" class="sp-g case" data-case="${i}"><span class="sp-rt">${esc(c.t)}</span><span class="sp-rv">${esc(String(c.txt).replace(/^-/, '−'))}</span><i class="sp-pt ${c.e}" aria-hidden="true"></i><span class="sp-gm">${NIV[c.e] ? NIV[c.e][1] : ''}</span></button></li>`));
    ['Sommeil', 'Stress', 'VFC de la nuit'].forEach((k) => { if (mesure(k)) L.unshift(`<li><div class="sp-g"><span class="sp-rt">${k === 'VFC de la nuit' ? 'Récupération de la nuit' : k}</span><span class="sp-rv">${esc(kv[k])}</span></div></li>`); });
    const conseil = V.adaptJour ? V.adaptJour.titre : D.phrase;
    return `${tete('Forme du jour', { retour: 1 })}<div class="sp-score"><b class="${String(D.score).length > 2 ? 'x3' : ''}">${D.score}</b>${batterie(D.score, 'xl')}</div><h1 class="sp-t2">${esc(D.titre)}</h1>
      ${carte('Aujourd’hui', esc(conseil), 'auj')}
      <ul class="sp-ul sp-gs">${L.join('')}</ul>
      <div class="sp-ls">${lien(`Pourquoi ${D.score}`, 'data-fiche="dispo"')}${avecPlan() && !V.planNolio ? lien('J’ai mal', `data-sp="ressenti" data-w="${TP.NOW}" data-i="${TP.TODAY}"`) : ''}</div>`;
  }

  /* ═════ Séance ═════ */
  function seance({ w, i }) {
    const J = P.jour(w, i), s = J.s, auj = J.auj, fini = J.passe || s.manual || s.skipped || s.cancel, d0 = J.date.getTime(), q = sortieDuJour(d0);
    let h = tete(jourLong(J.date), { retour: 1, droite: J.sec && !s.cancel ? duree(J.sec) : '' });
    h += `<h1 class="sp-t1${nom(s).length > 12 ? ' long' : ''}">${nom(s)}</h1>`;
    if (s.f !== 'r' && s.t !== nom(s)) h += `<p class="sp-p"><span>${esc(s.t)}</span></p>`;
    if (J.statut && fini) h += `<p class="sp-note"><b>${esc(J.statut[1])}</b>${s.d ? ` <span>${esc(s.d)}</span>` : ''}</p>`;
    if (s.adapted) h += carte('Séance adaptée', esc(s.adapted));
    if (s.f === 'r') h += `<p class="sp-p">${s.off ? 'Prévu dans ton objectif.' : 'Ton corps progresse au repos.'}</p>`;
    if (s.spec && !s.cancel) h += `<div class="sp-pfw">${profil(s, 130)}</div>${P.etapes(s).length < 2 ? trois(s.km, J.sec, ...allure(s)) : `<ol class="sp-et">${P.etapes(s).map((e) => `<li><i class="r${e.r}" aria-hidden="true"></i><b><span>${esc(e.n)}</span>${e.rec ? `<small><span>${/^\d/.test(e.d) ? 'repos' : 'puis'}</span> <span>${esc(e.d)}</span></small>` : ''}</b><span class="d">${e.rec ? '' : esc(e.d)}</span><span class="a">${esc(e.a)}</span></li>`).join('')}</ol><p class="sp-leg"><span>Allure en minutes par km.</span></p>`}`;
    const L = [];
    if (q) L.push(rang('Voir ma sortie', `data-sp="sortie" data-i="${dateIx(q)}"`));
    if (s.f !== 'r' || s.why) L.push(rang('Pourquoi cette séance', `data-sp="pourquoi" data-w="${w}" data-i="${i}"`));
    if (J.bouge && !s.nolio) L.push(rang('Déplacer', `data-sp="deplacer" data-w="${w}" data-i="${i}"`));
    if (!fini && s.alt && s.alt.length && !s.nolio) L.push(rang('Changer de séance', `data-sp="changer" data-w="${w}" data-i="${i}"`, `<span>${s.alt.length} idées</span>`));
    if (J.sentir) L.push(rang(s.st === 'miss' || s.skipped ? 'Dire pourquoi' : fini ? 'Comment ça s’est passé' : 'Ça ne va pas', `data-sp="ressenti" data-w="${w}" data-i="${i}"`));
    if (J.renfo) L.push(rang('Renfo après la course', 'data-tab="muscu"', `${TP.RF_MIN[J.renfo]} min`));
    h += `<ul class="sp-ul">${L.join('')}</ul>`;
    if (!J.passe && s.f !== 'r' && !s.cancel) {
      if (s.skipped) h += `<div class="sp-bas">${btn('Annuler « pas faite »', `data-sp="passer" data-v="0" data-w="${w}" data-i="${i}"`, 'g')}</div>`;
      else if (s.manual) h += `<div class="sp-bas">${btn('Annuler « faite »', `data-sp="faite" data-v="0" data-w="${w}" data-i="${i}"`, 'g')}</div>`;
      else {
        const envoi = auj && V.montre && V.connecte, faite = `data-sp="faite" data-w="${w}" data-i="${i}"`;
        h += `<div class="sp-bas">${envoi ? btn('Envoyer à la montre', 'data-fiche="fit"') : w === TP.NOW && i <= TP.TODAY ? btn('Séance faite', faite) : ''}<div class="sp-ls">${envoi ? lien('Séance faite', faite) : V.montre && auj ? lien('Fichier pour la montre', 'data-fiche="fit"') : ''}${J.passer ? lien('Pas faite', `data-sp="passer" data-w="${w}" data-i="${i}"`) : ''}</div></div>`;
      }
    }
    return h;
  }
  function pourquoi(w, i) {
    const s = P.jour(w, i).s, x = P.pourquoi(w, i);
    window.TempoFiche.ouvrir('Pourquoi', nom(s), `<p class="sp-gd">${x.why}</p>${x.ok ? `<p class="bk-h">Réussie si</p><p class="sp-gd">${x.ok}</p>` : ''}<details class="sp-plus"><summary><span>Tout le détail</span></summary><div class="dc-back">${x.plus}</div></details>`);
  }
  function deplacer(w, i) {
    const S = P.semaine(w);
    window.TempoFiche.ouvrir('Déplacer', nom(S.jours[i].s), `<p class="sp-p">Choisis le nouveau jour : les deux séances s’échangent.</p><ul class="sp-ul">${S.jours.map((J, k) => (k === i || !J.bouge ? '' : `<li><button type="button" class="sp-r" data-sp="deplacer-a" data-w="${w}" data-i="${i}" data-k="${k}"><span class="sp-rt">${JOURS[k]}</span><span class="sp-rv">${P.risque(w, i, k) ? '<span class="sp-al">deux jours durs</span>' : `<span>${nom(J.s)}</span>`}</span>${ic('av', 'g')}</button></li>`)).join('')}</ul>`);
  }
  function changer(w, i) {
    const s = P.jour(w, i).s;
    window.TempoFiche.ouvrir('Changer de séance', nom(s), `<p class="sp-p">Même travail, dans le même temps.</p><ul class="sp-ul">${s.alt.map((x, k) => `<li><button type="button" class="sp-r" data-sp="changer-a" data-w="${w}" data-i="${i}" data-k="${k}"><span class="sp-rt">${esc(x.t)}</span><span class="sp-rv">${fr(Math.round(x.km))} km</span>${ic('av', 'g')}</button></li>`).join('')}</ul>`);
  }

  /* ═════ Ressenti : une question, puis la semaine s'adapte (mêmes règles que le mode pro) ═════ */
  const RPE = ['Très facile', 'Facile', 'Correct', 'Dur', 'Très dur'];
  function ressenti(o) {
    const { w, i, q } = o, J = P.jour(w, i), s = J.s, fait = s.f !== 'r' && ((J.passe && s.st !== 'miss') || s.manual), avant = !J.passe && !s.manual && s.f !== 'r';
    const ch = (t, attr) => `<li><button type="button" class="sp-r" ${attr}><span class="sp-rt">${t}</span>${ic('av', 'g')}</button></li>`, S = (x) => `data-sp="sentir" data-x='${JSON.stringify(x)}'`, Q = (k) => `data-sp="question" data-v="${k}"`;
    let t = s.st === 'miss' || s.skipped ? 'Qu’est-ce qui n’allait pas ?' : 'Qu’est-ce qui ne va pas ?', L = '', p = '';
    if (q === 'mal') { t = 'Où as-tu mal ?'; L = P.zones.map((z) => ch(z, Q('mal:' + z))).join(''); }
    else if (q && q.startsWith('mal:')) { const z = q.slice(4); t = 'À quel point ?'; L = ch('Une gêne, je peux courir', S({ pain: { on: true, zone: z, lvl: 2 } })) + ch('Ça me gêne en courant', S({ pain: { on: true, zone: z, lvl: 5 } })) + ch('Forte, je ne peux pas courir', S({ pain: { on: true, zone: z, lvl: 8 } })); p = 'Une douleur qui dure plus de 3 jours ou te fait boiter : consulte.'; }
    else if (q === 'malade') { t = 'Tes symptômes ?'; L = ch('Nez ou gorge seulement', S({ mal: 'haut' })) + ch('Fièvre, toux ou courbatures', S({ mal: 'bas' })); }
    else if (q === 'temps') { t = 'Combien de temps as-tu ?'; L = [['20 min', 20], ['30 min', 30], ['45 min', 45], ['1 h', 60], ['Aucun', 0]].map(([l, v]) => ch(l, S({ tps: v }))).join(''); }
    else if (q === 'effort') { t = 'C’était comment ?'; L = RPE.map((l, k) => ch(l, S({ rpe: k + 1 }))).join(''); }
    else L = (fait ? ch('Dire si c’était dur', Q('effort')) : '') + ch('Fatigue', S({ fat: true })) + ch('Douleur', Q('mal')) + ch('Maladie', Q('malade')) + (avant ? ch('Pas le temps', Q('temps')) : '') + ch('Blessure, je ne peux pas courir', S({ bless: true }));
    if (!q && fait) t = 'Comment ça s’est passé ?';
    return `${tete(jourLong(J.date), { retour: 1 })}<h1 class="sp-t2">${t}</h1><ul class="sp-ul sp-gr">${L}</ul>${p ? `<p class="sp-p">${p}</p>` : ''}${!q ? '<p class="sp-p">Ta semaine s’adapte toute seule.</p>' : ''}`;
  }

  /* ═════ Plan ═════ */
  let sem = null;
  function planVue() {
    let h = tete('Plan', { moi: 1 });
    if (!avecPlan()) return `${h}<h1 class="sp-t1 long">Choisis ton objectif</h1><p class="sp-p">Une course, une distance à améliorer ou juste courir régulièrement.</p><div class="sp-esp">${btn('Choisir mon objectif', 'data-goal-open')}</div>`;
    const U = P.vue(), w = sem = Math.max(1, Math.min(U.total, sem || U.now)), S = P.semaine(w), gt = $('#s-plan .goal-t'), L = gt ? [((c) => { $$('.grey', c).forEach((x) => x.remove()); return c.textContent.trim(); })(gt.cloneNode(true)).replace(/^Semi-marathon$/, 'Semi')] : [], g = ((V.profil || {}).O || {}).g || {};
    const cible = U.nolio ? '' : g.target || (U.est && (U.est.target || U.moteur.target || U.moteur.pred) ? hm(U.est.target || U.moteur.target || U.moteur.pred) : ''), date = !U.nolio && g.type === 'course' && g.date ? jourCourt(g.date + 'T12:00:00') : '';
    h += `<div class="sp-obj"><div><h1 class="sp-t1${(L[0] || '').length > 9 ? ' long' : ''}">${/^(Semi|Half marathon|Marathon|5 km|10 km|Régularité|Reprise|Progresser.*|Trail.*|Séances de ton coach)$/.test(L[0] || '') ? esc(L[0]) : `<span translate="no">${esc(L[0] || 'Ton objectif')}</span>`}</h1><p class="sp-p">${date ? `<span>${date}</span> · ` : ''}<span>${U.total - U.now + 1} ${U.total - U.now ? 'semaines' : 'semaine'}</span></p></div>${cible ? `<div class="d"><b>${esc(cible.replace(/^(\d:\d\d):\d\d$/, '$1'))}</b><p class="sp-p">à viser</p></div>` : ''}</div>`;
    h += avis();
    if (!(V.sante && V.sante.bloque)) { const m = $('#s-plan .goal-maj:not(.sante-ok) b'); if (m) h += `<div class="sp-c"><p>${esc(m.textContent)}</p>${lien('Voir', 'data-sp="plein" data-v="plan" data-t="Tout le plan"')}</div>`; }
    const mx = Math.max(...U.vol, 1);
    h += `<div class="sp-sem" role="group" aria-label="Les semaines du plan">${U.vol.map((v, k) => `<button type="button" class="${k + 1 === U.now ? 'now' : k + 1 < U.now ? 'av' : ''}${U.courses.includes(k + 1) ? ' co' : ''}${k + 1 === w ? ' sel' : ''}" data-sp="semaine" data-v="${k + 1}" aria-label="Semaine ${k + 1}, ${fr(v)} km"${k + 1 === w ? ' aria-current="true"' : ''}><i style="height:${Math.max(4, v / mx * 100).toFixed(0)}%"></i></button>`).join('')}</div>`;
    const T = w === U.now ? 'Cette semaine' : `Semaine ${w}`, leg = U.legeres.includes(w);
    h += `<div class="sp-sh"><div><h2>${T}</h2><p class="sp-p">${w === U.now && V.semaineKm && V.semaineKm.fait ? `<span>${fr(V.semaineKm.fait)} sur ${fr(S.km)} km</span>` : `<span>${fr(S.km)} km</span>`}${leg ? ' · <span>semaine légère</span>' : ''}</p></div><button type="button" class="sp-fl" data-sp="semaine" data-v="${w - 1}" aria-label="Semaine précédente"${w < 2 ? ' disabled' : ''}>${ic('re')}</button><button type="button" class="sp-fl" data-sp="semaine" data-v="${w + 1}" aria-label="Semaine suivante"${w >= U.total ? ' disabled' : ''}>${ic('av')}</button></div>`;
    const mk = Math.max(8, ...S.jours.map((J) => (J.s.f === 'race' ? 0 : J.s.km || 0)));
    h += `<ol class="sp-js">${S.jours.map((J, i) => { const s = J.s, c = s.cancel ? 0 : s.km, dur = ['q', 'v', 'race'].includes(s.f), et = J.statut && /^(ok)$/.test(J.statut[0]) ? 'ok' : s.skipped || s.st === 'miss' ? 'non' : s.st === 'mid' && J.passe ? 'ok' : '';
      return `<li><button type="button" class="${J.auj ? 'auj' : ''}${s.f === 'r' || s.cancel ? ' r' : ''}" data-sp="seance" data-w="${w}" data-i="${i}"><span class="j">${JC[i]}</span><span class="n">${nom(s)}</span><span class="b"><i class="${dur ? 'dur' : ''}" style="width:${c ? Math.min(100, Math.max(8, c / mk * 100)).toFixed(0) : 0}%"></i></span>${et ? ic(et, et === 'ok' ? '' : 'g') : `<span class="k">${c ? `${fr(c)} km` : ''}</span>`}</button></li>`; }).join('')}</ol>`;
    if (S.log) h += `<ul class="sp-ul">${rang('Le plan s’est adapté', 'data-sp="plein" data-v="plan" data-t="Tout le plan" data-vers=".adapt"', 'Voir')}</ul>`;
    h += `<ul class="sp-ul">${U.nolio ? '' : rang('Changer mon objectif', 'data-goal-open') + rang('Jours où je ne peux pas courir', 'data-absences')}${rang('Tout le plan et ses réglages', 'data-sp="plein" data-v="plan" data-t="Tout le plan"')}</ul>`;
    return h;
  }

  /* ═════ Progrès ═════ */
  const DIST = [['5 km', 5000], ['10 km', 10000], ['Semi', 21097.5], ['Marathon', 42195]];
  let dist = null;
  const TA = () => window.TEMPO_A;
  function progres() {
    let h = tete('Progrès', { moi: 1 }); const A = TA(), TE = window.TempoEngine, EP = V.profil && V.profil.EP;
    let N = null; try { N = window.TempoDonnees.niveau(); } catch (e) { N = null; }
    const vd = (N && N.vdot > 15 && N.vdot) || (A && A.vdot) || null;
    if (!A || !vd) return `${h}<h1 class="sp-t1 long">Pas encore de sortie mesurée</h1><p class="sp-p">Relie ta montre : Tempo te dira en combien de temps tu courrais un 10 km.</p><div class="sp-esp">${btn('Relier une montre', 'data-ob-goto="montre"')}</div><ul class="sp-ul">${rang('Importer mon historique Strava', 'data-strava')}${rang('Noter une sortie', 'data-sortie')}${rang('Toutes mes sorties', 'data-histo')}</ul>`;
    if (dist == null) dist = Math.max(0, DIST.findIndex(([, m]) => EP && Math.abs(m - EP.goalM) < 100)) || (EP && EP.goalM === 5000 ? 0 : 1);
    const m = DIST[dist][1], t = TE && TE.predict ? TE.predict(vd, m, (EP && EP.kmNow) || A.km4w || 0) : 0;
    h += `<p class="sp-p">Aujourd’hui, tu courrais en</p><p class="sp-tps${t >= 36000 ? ' x' : ''}">${t ? hm(t).replace(/^(\d+:\d\d):\d\d$/, '$1') : '—'}</p><div class="sp-ch" role="group" aria-label="Distance">${DIST.map(([l], k) => `<button type="button" data-sp="dist" data-v="${k}" aria-pressed="${k === dist}">${l}</button>`).join('')}</div>`;
    const env = (A.env || []).slice(-12);
    if (env.length >= 3) {
      const v = env.map((x) => x.v), lo = Math.min(...v), hi = Math.max(...v), W = 320, H = 110, X = (k) => 8 + k * (W - 16) / (v.length - 1), Y = (x) => 12 + (hi - x) / Math.max(0.8, hi - lo) * (H - 34), dv = v[v.length - 1] - v[0];
      const pts = v.map((x, k) => [X(k), Y(x)]), d = pts.map(([x, y], k) => { if (!k) return `M${x.toFixed(1)} ${y.toFixed(1)}`; const [a, b] = pts[k - 1], c = (a + x) / 2; return `C${c.toFixed(1)} ${b.toFixed(1)} ${c.toFixed(1)} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; }).join(''), f = pts[pts.length - 1];
      h += `<div class="sp-cb"><div class="sp-cb-h"><h2>${Math.abs(dv) < 0.5 ? 'Stable' : dv > 0 ? 'En progrès' : 'En baisse'}</h2><span class="sp-p">${env.length} derniers mois</span></div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Courbe de ton niveau, plus haut = plus rapide"><path class="z" d="${d}V${H}H8Z"/><path class="t" d="${d}"/><circle cx="${f[0].toFixed(1)}" cy="${f[1].toFixed(1)}" r="7"/></svg></div>`;
    }
    const L = (V.analyses || V.debrief || []).slice(0, 4);
    if (L.length) h += `<h2 class="sp-h2">Dernières sorties</h2><ol class="sp-so">${L.map((x, i) => `<li><button type="button" data-sp="sortie" data-i="${i}"><span class="j">${JC[(new Date(x.quand).getDay() + 6) % 7]}</span><span class="n">${esc(x.t)}</span><span class="k">${esc(String(x.v).replace(/,0(?= )/, ''))}</span>${ic(x.vd === 'peu' ? 'non' : 'ok', x.vd === 'peu' ? 'g' : '')}</button></li>`).join('')}</ol>`;
    const pg = (t2, p2) => rang(t2, `data-sp="plein" data-v="progres" data-p="${p2}" data-t="${t2}"`);
    h += `<ul class="sp-ul">${pg('Toutes les sorties et le bilan', 'sorties')}${pg('Mon niveau', 'forme')}${pg('Mes allures et mon cardio', 'allures')}${pg('Mon évolution', 'evolution')}${pg('Records et projections', 'plus')}</ul>`;
    return h;
  }

  /* ═════ Une sortie ═════ */
  const VD = { prod: 'Réussie', part: 'Correcte', peu: 'À côté' };
  function sortie({ i }) {
    const x = (V.analyses || V.debrief || [])[i]; if (!x) return tete('Sortie', { retour: 1 });
    const q = x.q || {}, B = q.blocs, R = B && B.reps && B.reps.length >= 2 ? B.reps.slice(0, 12) : null, run = x.sport === 'run' && x.km && x.mov;
    let g = '';
    if (R) {
      const c = B.cible, all = R.map((r) => r.p).concat(c ? [c * 0.97, c * 1.03] : []), lo = Math.min(...all), hi = Math.max(...all), W = 320, H = 120, X = (k) => 22 + k * (W - 44) / Math.max(1, R.length - 1), Y = (p) => 38 + (p - lo) / Math.max(4, hi - lo) * 44, pas = Math.ceil(R.length / 6);
      g = `<svg class="sp-rep" viewBox="0 0 ${W} ${H}" role="img" aria-label="Allure de chaque bloc">${c ? `<rect class="z" x="0" y="${(Y(c * 0.98) - 6).toFixed(1)}" width="${W}" height="${(Y(c * 1.02) - Y(c * 0.98) + 12).toFixed(1)}" rx="6"/>` : ''}${R.map((r, k) => `<circle cx="${X(k).toFixed(1)}" cy="${Y(r.p).toFixed(1)}" r="${R.length > 8 ? 6 : 8}"/>${k % pas ? '' : `<text x="${X(k).toFixed(1)}" y="20" text-anchor="middle">${ms(r.p)}</text>`}<text class="n" x="${X(k).toFixed(1)}" y="${H - 4}" text-anchor="middle">${k + 1}</text>`).join('')}</svg>${c ? '<p class="sp-leg"><i></i><span>allure visée</span></p>' : ''}`;
    }
    return `${tete(esc(x.t), { retour: 1, droite: x.quand ? jourCourt(x.quand) : '' })}<h1 class="sp-t1">${VD[x.vd] || esc(x.w)}</h1><p class="sp-p gd">${esc(q.resume || x.r || '')}</p>${g}
      ${trois(x.km, x.mov, run ? ms(x.mov / x.km) : '')}
      ${x.conseil ? carte('La prochaine fois', esc(x.conseil)) : ''}
      <ul class="sp-ul">${x.date ? rang('Tous les détails', `data-analyse="${+x.date}"`) : ''}${x.date ? rang('Les tours et les km', `data-sd="${+x.date}"`) : rang('Toutes les sorties et le bilan', 'data-sp="plein" data-v="progres" data-p="sorties" data-t="Toutes les sorties et le bilan"')}</ul>`;
  }

  /* ═════ Renfo : un exercice à la fois ═════ */
  const RC = window.TempoRenfoCore; let RF = null;
  const eq = () => { try { const v = JSON.parse(localStorage.getItem('tempo-renfo-eq') || '1'); return [0, 1, 2].includes(v) ? v : 1; } catch (e) { return 1; } };
  function rfSeance() {
    let k = null, quand = '';
    if (avecPlan()) { for (let i = TP.TODAY; i < 7 && !k; i++) if ((k = TP.renfoKey(TP.NOW, i))) quand = i === TP.TODAY ? 'Aujourd’hui' : JOURS[i]; }
    const o = avecPlan() && TP.renfoOpts ? TP.renfoOpts(TP.NOW, eq()) : { level: 1, opts: {} };
    const s = RC.buildSession(k || 'base-A', eq(), o.level, [], o.opts), cle = `${s.key}|${eq()}`;
    if (!RF || RF.cle !== cle) RF = { cle, s, quand, items: s.items.slice(), k: 0, n: 0, fini: false };
    return RF;
  }
  const dose = (d) => { const m = /^(\d+)\s*×\s*(\d+(?:\s*(?:à|–|-)\s*\d+)?(?:\s*s\b)?)(.*)$/.exec(d); return m ? { n: +m[1], r: m[2], x: m[3].replace(/^\s*[,·]?\s*/, '') } : { n: 1, r: d, x: '' }; };
  function renfo() {
    if (!RC) return tete('Renfo', { retour: 1 });
    const F = rfSeance(), it = F.items[F.k];
    const liens = `<ul class="sp-ul">${rang('Tous les exercices', 'data-sp="plein" data-v="muscu" data-t="Tous les exercices"')}</ul>`;
    if (F.fini) return `${tete('Renfo', { retour: 1 })}<h1 class="sp-t1 long">Séance terminée</h1><p class="sp-p">Deux fois par semaine suffisent.</p><div class="sp-esp">${btn('Recommencer', 'data-sp="rf-debut"', 'g')}</div>${liens}`;
    const d = dose(it.dose);
    return `${tete('Renfo', { retour: 1, droite: `<span>${F.k + 1} sur ${F.items.length}</span>` })}<div class="sp-seg" aria-hidden="true">${F.items.map((_, k) => `<i class="${k < F.k ? 'f' : k === F.k ? 'c' : ''}"></i>`).join('')}</div>
      ${F.quand && F.quand !== 'Aujourd’hui' ? `<p class="sp-p"><span>Prévu ${F.quand.toLowerCase()}</span></p>` : ''}
      <button type="button" class="sp-ex" data-sp="rf-fiche" data-v="${it.ex.id}" aria-label="Voir l’exercice en détail">${RC.figureSvg(it.ex, 250, !matchMedia('(prefers-reduced-motion: reduce)').matches)}</button>
      <div class="sp-exn"><h1 class="sp-t2">${esc(it.ex.name)}</h1><b>${d.n > 1 ? `${d.n} × ` : ''}${esc(d.r)}</b></div>
      <p class="sp-p">${esc(it.ex.how[0])}</p>${d.x ? `<p class="sp-p"><span>${esc(d.x)}</span></p>` : ''}
      ${d.n > 1 ? `<div class="sp-se" aria-label="Séries faites : ${F.n} sur ${d.n}">${Array.from({ length: d.n }, (_, k) => `<i class="${k < F.n ? 'f' : ''}"></i>`).join('')}</div>` : ''}
      <div class="sp-esp">${btn(d.n > 1 ? 'Série faite' : 'Exercice fait', 'data-sp="rf-serie"')}</div>
      <div class="sp-ls">${lien('Remplacer', 'data-sp="rf-autre"')}${lien('Passer', 'data-sp="rf-passe"')}</div>${liens}`;
  }
  const rfMaj = () => (MD ? redessiner() : dessiner('muscu')); // en modules, l'exercice est une page posée sur la rubrique
  function rfSuite() { const F = RF; F.n = 0; F.k++; if (F.k >= F.items.length) { F.k = 0; F.fini = true; } rfMaj(); $('#s-muscu').scrollTop = 0; }
  function rfAutre() {
    const it = RF.items[RF.k], pris = new Set(RF.items.map((x) => x.ex.id)), vus = (RF.vus = RF.vus || new Set()); vus.add(it.ex.id);
    const L = RC.EXERCISES.filter((e) => e.cat === it.ex.cat && e.eq <= eq() && !pris.has(e.id) && !!e.hold === !!it.ex.hold), x = L.find((e) => !vus.has(e.id)) || L[0];
    if (!x) return dire('Pas d’autre exercice du même type avec ton matériel.');
    RF.items[RF.k] = { ex: x, dose: it.dose }; rfMaj();
  }

  /* ═════ Repas ═════ */
  function repas() {
    const N = window.TempoNutri && window.TempoNutri.simple; if (!N) return tete('Repas', { retour: 1 });
    const J = N.jour(), C = J.C * 4, Pr = J.P * 4, L = Math.max(0, J.kcal - C - Pr), tot = C + Pr + L || 1, r = 84, T = 2 * Math.PI * r; let a = 0;
    const arc = (p, c) => { const s = `<circle class="${c}" cx="110" cy="110" r="${r}" stroke-dasharray="${Math.max(0, T * p - 5).toFixed(1)} ${T.toFixed(1)}" stroke-dashoffset="${(-T * a).toFixed(1)}" transform="rotate(-90 110 110)"/>`; a += p; return s; };
    return `${tete('Repas', { retour: 1, droite: jourCourt(Date.now()) })}<div class="sp-do"><svg viewBox="0 0 220 220" aria-hidden="true">${arc(C / tot, 'c')}${arc(Pr / tot, 'p')}${arc(L / tot, 'l')}</svg><b>${J.charge}</b></div>
      <div class="sp-3 lg"><div class="sp-f c"><b>${J.C} g</b><span>glucides</span></div><div class="sp-f p"><b>${J.P} g</b><span>protéines</span></div><div class="sp-f"><b>${fr(J.eau)} L</b><span>eau</span></div></div>
      <ol class="sp-re-l">${J.repas.map((m) => `<li><button type="button" class="m" data-sp="recette" data-v="${m.id}" data-f="${m.f}"><span class="j">${m.nom}</span><span class="n">${m.plat}</span><span class="k">${m.min} min</span></button><button type="button" class="sp-fl" data-sp="autre-repas" data-v="${m.slot}" aria-label="Autre idée">${ic('tour')}</button></li>`).join('')}</ol>
      ${J.pendant ? carte('Pendant ta séance', `<span>${J.pendant.gPerH} g de glucides par heure, et bois ${fr(J.pendant.fluidPerH / 1000, 1)} L par heure.</span>`) : ''}
      <ul class="sp-ul">${rang('Recettes', vue('recettes', 'Recettes'))}${rang('La semaine et les courses', vue('semaine', 'La semaine'))}${rang('Bien boire', vue('eau', 'Bien boire'))}${rang('Manger avant une course', vue('course', 'Avant une course'))}${rang('Poids de forme', vue('poids', 'Poids de forme'))}${rang('Mon régime et mes allergies', vue('regime', 'Mon régime'))}</ul>`;
  }
  const vue = (v, t) => `data-sp="plein" data-v="nutrition" data-p="${v}" data-t="${t}"`;

  /* ═════ Moi : une ligne par groupe de l'écran du mode pro ═════ */
  const MOI = [[/^Montres/, 'Montres et services'], [/^Tes données/, 'Mes données'], [/^Réglages/, 'Affichage et langue'], [/^Groupes/, 'Groupes et défis'], [/^Zone sensible/, 'Tout effacer']];
  function groupes() { // un titre .sec-h et ce qui le suit, jusqu'au titre suivant
    const G = []; let g = null;
    $$('#s-moi > :not(.sp):not(.sp-tete)').forEach((e) => { if (e.classList.contains('sec-h')) { g = { t: window.TempoLangue.origine($('.mono', e) || e), els: [e] }; G.push(g); } else if (g) g.els.push(e); });
    return G.filter((x) => x.els[0].style.display !== 'none' && x.els.some((e, k) => k && e.style.display !== 'none'));
  }
  const titreG = (g) => { const t = g.t, x = MOI.find(([r]) => r.test(t)); return x ? x[1] : t; };
  function moi() {
    const O = (V.profil && V.profil.O) || {}, S = (V.services || []).filter((x) => x[2]).map((x) => x[0]), G = groupes(), photo = (() => { try { return localStorage.getItem('tempo-photo') || ''; } catch (e) { return ''; } })();
    const L = G.map((g, k) => { const t = titreG(g); if (/^(Une question|Tout effacer|Administration)/.test(t)) return ''; return rang(t, `data-sp="moi-groupe" data-v="${k}" data-t="${t}"`, /^Montres/.test(t) ? `<span translate="no">${esc(S[0] || '')}</span>` : ''); }).join('');
    const F = G.map((g, k) => [titreG(g), k]).filter(([t]) => /^(Tout effacer|Administration)/.test(t)).map(([t, k]) => rang(t, `data-sp="moi-groupe" data-v="${k}" data-t="${t}"`)).join('');
    return `${tete('Moi', { retour: 1 })}<button type="button" class="sp-qui" data-sp="photo"><span class="a${photo ? ' ph' : ''}"${photo ? ` style="background-image:url('${photo}')"` : ''} translate="no">${photo ? '' : esc((V.prenom || '·').charAt(0).toUpperCase())}</span><b translate="no">${esc(V.prenom || '')}</b></button>
      <ul class="sp-ul">${rang('Mon objectif', 'data-goal-open')}${O.v || V.profil ? rang('Mes réponses', 'data-sp="reponses"') : ''}${rang('Mes allures et mon cardio', 'data-sp="plein" data-v="progres" data-p="allures" data-t="Mes allures et mon cardio"')}${L}${rang('Aide et avis', 'data-tab="feedback"')}</ul>
      <h2 class="sp-h2">Ton appli</h2><div class="sp-mode"><p><b>Mode simplifié</b><span>L’essentiel, en plus clair. Tout le reste est à une touche.</span></p>${btn('Passer au mode pro', 'data-mode="pro"', 'g')}</div>
      <ul class="sp-ul">${rang('Mode débutant', 'data-debutant', 'je n’ai jamais couru')}${F}</ul>`;
  }

  /* ═════ Pages posées par-dessus une rubrique (forme, séance, sortie, ressenti) ═════ */
  const PAGES = { forme, seance, sortie, ressenti }, pile = [];
  function ouvrirPage(k, o = {}) {
    const el = document.createElement('div'); el.className = 'sp-pg sp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    const x = { el, k, o, avant: document.activeElement }; x.jeton = window.TempoRetour.ouvre(() => { x.jeton = null; fermerPage(x); });
    pile.push(x); vp.appendChild(el); remplirPage(x); inertie();
    el.tabIndex = -1; el.focus({ preventScroll: true });
  }
  function remplirPage(x) { const y = x.el.scrollTop; x.el.innerHTML = PAGES[x.k](x.o); x.el.setAttribute('aria-label', ($('.sp-ht', x.el) || {}).textContent || ''); x.el.scrollTop = y; }
  function fermerPage(x) { const i = pile.indexOf(x); if (i < 0) return; pile.splice(i, 1); if (x.jeton) window.TempoRetour.ferme(x.jeton); x.el.remove(); inertie(); if (x.avant && x.avant.isConnected) x.avant.focus({ preventScroll: true }); }
  const fermerPages = () => { while (pile.length) fermerPage(pile[pile.length - 1]); };
  const inertie = () => setTimeout(() => window.TempoRetour.inertie(), 0);

  /* ═════ Les deux faces d'une rubrique ═════ */
  const FACES = { jour, plan: planVue, progres, muscu: renfo, nutrition: repas, moi };
  // version en test « modules » (modules.js) : d'autres faces, posées sur les mêmes pages ; null dans le mode simplifié
  const MD = window.TempoModulesEcrans && document.documentElement.classList.contains('modules') ? window.TempoModulesEcrans({
    V, TP, P, $, $$, esc, fr, duree, hm, jourLong, jourCourt, JOURS, JC, avecPlan, ic, btn, lien, rang, nom, allure, profil, avis, sortieDuJour, dateIx, groupes, titreG, rfSeance, eq,
    plein: (...a) => plein(...a), dessiner: (id) => dessiner(id), ouvrirPage: (...a) => ouvrirPage(...a), fermerPages: () => fermerPages(), base: { ...FACES } }) : null;
  if (MD) { Object.assign(FACES, MD.faces); Object.assign(PAGES, MD.pages); }
  const TITRE = { coach: 'Le mot du coach', feedback: 'Aide et avis' };
  Object.keys(FACES).forEach((id) => {
    const s = $('#s-' + id); if (!s) return; s.dataset.sp = '1';
    s.insertAdjacentHTML('afterbegin', `<div class="sp-tete"><button type="button" class="sp-re" data-sp="ferme-plein" data-v="${id}" aria-label="Retour">${ic('re')}</button><span class="sp-ht"></span></div><div class="sp"></div>`);
  });
  Object.keys(TITRE).forEach((id) => { const w = $(`#s-${id} .wordmark`); if (w) w.textContent = TITRE[id]; });
  function dessiner(id) { const s = $('#s-' + id), b = s && $(':scope > .sp', s); if (!b) return; if (V.etat === 'plan' && !P.vue().moteur) { b.innerHTML = ''; return; } /* plan pas encore remis en place : rien, plutôt qu'un écran faux */ try { b.innerHTML = FACES[id](); } catch (e) { console.error('mode simplifié', id, e); if (!s.classList.contains('sp-plein')) plein(id, { t: '', force: true }); } }
  const jetons = {};
  /** Ouvre l'écran complet du mode pro. p = page (Progrès, Repas) ; vers = élément à montrer ; seuls = les seuls éléments à garder. */
  function plein(id, o = {}) {
    fermerPages(); const s = $('#s-' + id); if (!s) return;
    if (id === 'progres' && window.TempoProgres && o.p) window.TempoProgres.page(o.p);
    if (id === 'nutrition' && window.TempoNutri) window.TempoNutri.simple.vue(o.p || 'jour');
    if (id === 'muscu' && window.TempoRenfo) window.TempoRenfo.render();
    if (MD) { MD.ferme(s); if (o.module) s.dataset.module = o.module; }
    s.classList.add('sp-plein'); $('.sp-tete .sp-ht', s).textContent = o.t || '';
    $$(':scope > .sp-seul', s).forEach((e) => e.classList.remove('sp-seul')); s.classList.toggle('sp-filtre', !!o.seuls); (o.seuls || []).forEach((e) => e.classList.add('sp-seul'));
    if (!s.classList.contains('active')) window.TempoNav.go(id, true);
    if (!jetons[id]) jetons[id] = window.TempoRetour.ouvre(() => { jetons[id] = null; fermerPlein(id); });
    s.scrollTop = 0; $$('.reveal', s).forEach((e) => { e.style.opacity = ''; });
    if (o.vers) setTimeout(() => { const e = $(o.vers, s); if (e) e.scrollIntoView({ block: 'start' }); }, 80);
  }
  // les longues explications du mode pro tiennent sur deux lignes ; on touche pour lire la suite. Jamais les avis de santé, le conseil du coach ni les consignes de nutrition
  function courts(s) {
    if (!s.classList.contains('sp-plein')) return;
    $$('p, small', s).forEach((p) => {
      if (p.dataset.court || p.textContent.trim().length < 110 || p.closest('.sp, button, summary, label, .goal-maj, .an-c, #s-nutrition, .src, [role="status"], [role="alert"]') || $('button, a, input, p', p)) return;
      p.dataset.court = '1'; p.classList.add('sp-court'); p.tabIndex = 0; p.setAttribute('role', 'button'); p.setAttribute('aria-expanded', 'false');
    });
  }
  const deplier = (p) => p.setAttribute('aria-expanded', String(!p.classList.toggle('sp-court')));
  document.addEventListener('click', (e) => { const p = e.target.closest('[data-court]'); if (p && p.closest('.sp-plein')) deplier(p); });
  document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-court]')) { e.preventDefault(); deplier(e.target); } });
  Object.keys(FACES).forEach((id) => { const s = $('#s-' + id); if (!s) return; let t = 0; new MutationObserver(() => { if (!t && s.classList.contains('sp-plein')) t = setTimeout(() => { t = 0; courts(s); }, 0); }).observe(s, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); });
  function fermerPlein(id) {
    const s = $('#s-' + id); if (jetons[id]) { const j = jetons[id]; jetons[id] = null; window.TempoRetour.ferme(j); }
    if (!s || !s.classList.contains('sp-plein')) return; s.classList.remove('sp-plein', 'sp-filtre'); if (MD) MD.ferme(s); dessiner(id); s.scrollTop = 0;
  }
  // une rubrique qui s'ouvre est redessinée ; en la quittant, elle revient à sa face simple
  const etaient = {};
  const suivre = (id) => { const s = $('#s-' + id), on = s.classList.contains('active'); if (on === !!etaient[id]) return; etaient[id] = on; if (on) { if (!s.classList.contains('sp-plein')) dessiner(id); } else fermerPlein(id); };
  Object.keys(FACES).forEach((id) => { const s = $('#s-' + id); if (s) new MutationObserver(() => suivre(id)).observe(s, { attributes: true, attributeFilter: ['class'] }); });

  // le renfo touché dans le plan complet ouvre l'exercice dans la face complète
  if (window.TempoRenfo) { const f0 = window.TempoRenfo.focus; window.TempoRenfo.focus = (k, ex) => { if (MD) MD.ouvrir('renfo-semaine'); else plein('muscu', { t: 'Tous les exercices' }); f0(k, ex); }; }

  /* ═════ Message bref en bas de l'écran ═════ */
  let tm = 0;
  function dire(html) { let t = $('.sp-dit', vp); if (!t) { t = document.createElement('p'); t.className = 'sp-dit'; t.setAttribute('role', 'status'); vp.appendChild(t); } t.innerHTML = `<span>${html}</span>`; t.hidden = false; clearTimeout(tm); tm = setTimeout(() => { t.hidden = true; }, 4200); }
  document.addEventListener('tempo-dit', (e) => { if (!$('#s-plan').classList.contains('sp-plein')) dire(e.detail); });
  const redessiner = () => { Object.keys(FACES).forEach((id) => { const s = $('#s-' + id); if (s && s.classList.contains('active') && !s.classList.contains('sp-plein')) dessiner(id); }); pile.forEach(remplirPage); };
  document.addEventListener('tempo-plan-maj', redessiner); document.addEventListener('tempo-renfo', redessiner); document.addEventListener('tempo-plan-pret', redessiner);

  /* ═════ Touches ═════ */
  const num = (b) => ({ w: +b.dataset.w, i: +b.dataset.i });
  const ACT = {
    retour: () => { if (pile.length) fermerPage(pile[pile.length - 1]); else if (window.TempoRetour.taille) window.TempoRetour.arriere(); else window.TempoNav.go('jour'); },
    'ferme-plein': (b) => fermerPlein(b.dataset.v),
    plein: (b) => plein(b.dataset.v, { p: b.dataset.p, t: b.dataset.t, vers: b.dataset.vers }),
    forme: () => ouvrirPage('forme'), seance: (b) => ouvrirPage('seance', num(b)), sortie: (b) => ouvrirPage('sortie', { i: +b.dataset.i }),
    ressenti: (b) => ouvrirPage('ressenti', num(b)),
    question: (b) => { const x = pile[pile.length - 1]; ouvrirPage('ressenti', { ...x.o, q: b.dataset.v }); },
    sentir: (b) => { const o = pile[pile.length - 1].o; pile.filter((x) => x.k === 'ressenti').reverse().forEach(fermerPage); P.sentir(o.w, o.i, JSON.parse(b.dataset.x)); redessiner(); },
    pourquoi: (b) => pourquoi(+b.dataset.w, +b.dataset.i), deplacer: (b) => deplacer(+b.dataset.w, +b.dataset.i), changer: (b) => changer(+b.dataset.w, +b.dataset.i),
    'deplacer-a': (b) => { window.TempoFiche.fermer(); fermerPages(); P.deplacer(+b.dataset.w, +b.dataset.i, +b.dataset.k); redessiner(); },
    'changer-a': (b) => { window.TempoFiche.fermer(); P.changer(+b.dataset.w, +b.dataset.i, +b.dataset.k); redessiner(); },
    faite: (b) => { P.faite(+b.dataset.w, +b.dataset.i, b.dataset.v !== '0'); redessiner(); }, passer: (b) => { P.passer(+b.dataset.w, +b.dataset.i, b.dataset.v !== '0'); redessiner(); },
    garder: () => { const b = $('#card-today .adapt-j-undo'); if (b) b.click(); },
    semaine: (b) => { sem = +b.dataset.v; const f = b.classList.contains('sp-fl') ? b.getAttribute('aria-label') : null; dessiner('plan'); const n = f ? $$('#s-plan .sp-fl').find((x) => (x.dataset.i18nAriaLabel || x.getAttribute('aria-label')) === f) : $('#s-plan .sp-sem .sel'); if (n) n.focus({ preventScroll: true }); },
    dist: (b) => { dist = +b.dataset.v; dessiner('progres'); const n = $('#s-progres .sp-ch [aria-pressed="true"]'); if (n) n.focus({ preventScroll: true }); },
    'rf-serie': () => { const d = dose(RF.items[RF.k].dose); if (++RF.n >= d.n) rfSuite(); else rfMaj(); }, 'rf-passe': rfSuite, 'rf-autre': rfAutre, 'rf-debut': () => { RF = null; rfMaj(); }, 'rf-fiche': (b) => window.TempoRenfo.sheet(b.dataset.v),
    recette: (b) => window.TempoNutri.recette(b.dataset.v, b.dataset.f), 'autre-repas': (b) => { const v = b.dataset.v; window.TempoNutri.simple.autre(v); dessiner('nutrition'); const n = $(`#s-nutrition [data-sp="autre-repas"][data-v="${v}"]`); if (n) n.focus({ preventScroll: true }); },
    'moi-groupe': (b) => { const g = groupes()[+b.dataset.v]; if (g) plein('moi', { t: b.dataset.t, seuls: g.els.slice(1) }); },
    photo: () => { const a = $('#s-moi .me-av'); if (a) a.click(); },
    reponses: () => window.TempoOnboarding.start()
  };
  if (MD) Object.assign(ACT, MD.act);
  // avant tout le monde : ce que le mode pro ouvre sur ses écrans s'ouvre ici sur la face complète ou une page simple
  window.addEventListener('click', (e) => {
    if (!e.target.closest) return;
    if (e.target.closest('[data-ressenti]') && avecPlan()) { e.stopPropagation(); fermerPages(); ouvrirPage('ressenti', { w: TP.NOW, i: TP.TODAY }); return; }
    if (e.target.closest('[data-analyse]')) { window.TempoFiche.fermer(); if (MD) { fermerPages(); MD.ouvrir('sorties'); return; } plein('progres', { p: 'sorties', t: 'Toutes les sorties et le bilan' }); return; }
    const t = e.target.closest('[data-tab]'); if (!t) return; const id = t.dataset.tab;
    if (MD && (id === 'analyses' || id === 'niveau')) { MD.ouvrir(id === 'niveau' ? 'niveau' : 'sorties'); e.stopPropagation(); return; }
    if (id === 'analyses' || id === 'niveau') { plein('progres', { p: id === 'niveau' ? 'forme' : 'sorties', t: id === 'niveau' ? 'Mon niveau' : 'Toutes les sorties et le bilan' }); e.stopPropagation(); return; }
    fermerPages(); if (t.closest('#tabbar')) { const s = $('#s-' + id); if (s && s.classList.contains('active')) { fermerPlein(id); s.scrollTop = 0; } }
  }, true);
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-sp]'); if (!b || !ACT[b.dataset.sp] || b.disabled) return; e.preventDefault(); ACT[b.dataset.sp](b); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && pile.length && $('#sheet').hidden) fermerPage(pile[pile.length - 1]); });
  // onboarding ouvert par-dessus une page simple : la page se ferme, elle serait périmée au retour
  const ob = $('#ob'); if (ob) new MutationObserver(() => { if (!ob.hidden) fermerPages(); }).observe(ob, { attributes: true, attributeFilter: ['hidden'] });

  const act = $('.screen.active'); if (act) suivre(act.id.slice(2));
  document.documentElement.classList.add('sp-pret'); // jusqu'ici, les écrans restent masqués (simple.css) : rien du mode pro ne clignote
  window.TempoSimple = { dessiner, plein, page: ouvrirPage, nom, modules: MD };
})();
