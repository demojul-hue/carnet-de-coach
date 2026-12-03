/* Muscu · reprise de l'ancienne appli (core/muscu.ts, exosMuscu.ts, muscuVoix.ts compilés dans muscu-core.js)
   au style de la v2 : 8 questions, prochaine séance et charges visées, séance guidée à la voix, cycle de 5 semaines,
   remplacements, volume par muscle, récupération, records, historique. Données d'exemple : 3 semaines de séances. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = $('#s-muscu'), M = window.TempoMuscuCore; if (!root || !M) return;
  const spd = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s')) || 1;
  const anim = (el, k, o) => el && el.animate && el.animate(k, { duration: (o.d || 600) * spd(), delay: (o.delay || 0) * spd(), easing: o.e || 'cubic-bezier(.16,1,.3,1)', fill: o.fill || 'both' });
  const kg = M.voix.kg, H = 3600e3, DAY = 24 * H;
  const NOW = new Date(2026, 10, 28, 9).getTime(); // samedi 28 novembre, comme le reste du prototype
  const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const NOMM = Object.fromEntries(M.MUSCLES);
  const store = { get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const SRC = 'Schoenfeld 2016 et 2017, Pelland 2024 (volume et fréquence) · Zourdos 2016, Helms 2016 (RIR) · Epley 1985 (1RM estimé) · Schoenfeld 2016 (repos) · Bell 2023 (décharge) · Wilson 2012, Schumann 2022 (course et musculation)';

  /* ═════════ État ═════════ */
  const REP0 = { objectif: 'mixte', niveau: 2, jours: [0, 3], duree: 45, materiel: 'salle', priorites: [], genes: [], course: 2 };
  let st = store.get('tempo-muscu', null) || { rep: REP0, debut: NOW - 16 * DAY };
  let choix = store.get('tempo-muscu-choix', {});
  let voix = store.get('tempo-muscu-voix', 'complet');
  let log = store.get('tempo-muscu-log', null);
  // Historique d'exemple : les séances des 16 derniers jours, charges qui montent un peu chaque semaine
  const E1 = { squat: 95, 'sdt-roumain': 100, souleve: 125, dc: 72, militaire: 46, rowing: 70, bulgare: 22, 'dev-epaules-h': 20, 'dc-h': 28, 'tirage-vertical': 70, 'tirage-horizontal': 68, presse: 180, hack: 120, 'hip-thrust': 120, 'elev-lat': 10, 'ecarte-poulie': 18 };
  if (!log) {
    log = [];
    const nS = M.decoupage(st.rep.jours.length, st.rep.niveau).types.length; let idx = 0;
    for (let d = st.debut; d < NOW - DAY; d += DAY) {
      const dow = (new Date(d).getDay() + 6) % 7; if (!st.rep.jours.includes(dow)) continue;
      const sem = Math.floor((d - st.debut) / (7 * DAY)), prog = M.genere(st.rep, sem, choix), s = prog.seances[idx % nS];
      const exos = s.exos.map((p, j) => {
        const base = (E1[p.exo.id] || (p.exo.poly ? 50 : 14)) * (1 + 0.025 * sem);
        const reps = p.reps[1] - (j % 2), w = p.exo.pdc ? 0 : M.chargePour(base, reps, p.rir, p.exo.inc || 1);
        return { id: p.exo.id, cle: p.cle, series: Array.from({ length: p.series }, (_, k) => ({ w, reps: Math.max(p.reps[0], reps - (k === p.series - 1 ? 1 : 0)), rir: p.rir })) };
      });
      log.push({ t: d + 9 * H, type: s.type, idx: idx % nS, sem, duree: s.minutes + 3, exos }); idx++;
    }
  }
  const save = () => { store.set('tempo-muscu', st); store.set('tempo-muscu-log', log); store.set('tempo-muscu-choix', choix); store.set('tempo-muscu-voix', voix); };
  const prog = () => M.genere(st.rep, M.semaineMeso(st.debut, NOW), choix);

  /* ═════════ Écran ═════════ */
  $$('#s-muscu > :not(header)').forEach((n) => { n.hidden = true; n.classList.add('mu-old'); });
  const view = document.createElement('div'); view.className = 'mu'; root.appendChild(view);
  const enRes = (r) => r === 0 ? 'à l’échec' : r === 1 ? '1 en réserve' : `${r} en réserve`;
  const repsTxt = (p) => p.reps[0] === p.reps[1] ? `${p.reps[0]}` : `${p.reps[0]}–${p.reps[1]}`;
  const reposTxt = (s) => s >= 120 ? `${Math.floor(s / 60)} min${s % 60 ? ' ' + s % 60 : ''}` : `${s} s`;
  const dateC = (t) => new Date(t).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  let ouvertes = new Set();

  function render() {
    const P = prog(), nx = M.prochaine(log, P.seances.length), S = P.seances[nx];
    const vol = M.volumeSemaine(log, NOW), rec = M.recuperation(log, NOW), recs = Object.entries(M.records(log)).sort((a, b) => b[1].e1 - a[1].e1).slice(0, 8);
    const fat = !P.decharge && M.fatigue(log);
    const top = $('#s-muscu .top .r'); if (top) top.innerHTML = `${P.nom} · ${P.seances.length} séances/sem.<br>${P.decharge ? 'semaine de décharge' : `semaine ${P.semaine + 1} sur 5`}`;
    const nextDay = S.jour != null ? JOURS[S.jour].toLowerCase() : '';
    view.innerHTML = `
      <h2 class="hello mu-h">${S.nom.replace(/ ([AB])$/, '<br>$1')}.</h2>
      ${fat ? `<div class="mu-alert"><b>Tes performances baissent depuis deux séances.</b><span>C’est le signe qu’il faut récupérer : une semaine de décharge, et tu repars plus fort.</span><button type="button" class="pill ghost" data-a="decharge">Passer en décharge</button></div>` : ''}
      <article class="card fam-muscu mu-next">
        <i class="card-band" aria-hidden="true"></i>
        <div class="card-in">
          <div class="row-between"><span class="mono ink">Prochaine séance${nextDay ? ' · ' + nextDay : ''}</span><span class="fam-tag"><i aria-hidden="true"></i>Salle</span></div>
          <dl class="card-kv"><div><dt class="mono">Durée</dt><dd>${S.minutes} min</dd></div><div><dt class="mono">Exercices</dt><dd>${S.exos.length}</dd></div><div><dt class="mono">Réserve</dt><dd>${P.decharge ? '4' : P.rir} rép.</dd></div></dl>
          <ol class="mu-exos">${S.exos.map((p, i) => { const c = M.cible(p, log, P.decharge); return `<li><span class="n mono">${String(i + 1).padStart(2, '0')}</span><span><b>${p.exo.nom}</b><small>${p.series} × ${repsTxt(p)} · repos ${reposTxt(p.repos)}${p.main ? ' · exercice principal' : ''}</small></span><span class="mu-w">${c.w == null ? '<em>à trouver</em>' : c.w > 0 ? `<b>${kg(c.w)}</b><small>kg${p.exo.parMain ? '/main' : ''}</small>` : '<small>poids du corps</small>'}${c.note === 'monte' ? '<i class="up">+ charge</i>' : c.note === 'baisse' ? '<i class="dn">− charge</i>' : ''}</span></li>`; }).join('')}</ol>
          <p class="mu-why"><b>Pourquoi</b> — ${P.decharge ? 'Semaine de décharge : moitié des séries, charges allégées de 10 %, loin de l’échec. Le corps assimile les 4 semaines précédentes.' : `Semaine ${P.semaine + 1} sur 5 : garde ${enRes(P.rir)} sur les gros exercices. Les charges montent quand toutes les répétitions passent avec de la marge.`}</p>
          <div class="card-actions"><button type="button" class="pill mu-go" data-a="go" data-i="${nx}">Démarrer avec la voix</button></div>
          <div class="mu-voix"><span class="mono">Voix</span><div class="seg2" role="radiogroup" aria-label="Voix">${[['complet', 'Complète'], ['essentiel', 'Essentielle'], ['bips', 'Bips']].map(([k, l]) => `<button type="button" role="radio" aria-checked="${voix === k}" data-voix="${k}">${l}</button>`).join('')}</div></div>
        </div>
      </article>

      <div class="sec-h"><span class="mono">Ton programme</span><button type="button" class="mono mu-link" data-a="questions">Modifier mes réponses →</button></div>
      <div class="mu-prog">
        <p class="mu-pn"><b>${P.nom}</b> · ${P.seances.length} séances par semaine · ${st.rep.duree} min</p>
        <div class="mu-meso" role="img" aria-label="Semaine ${P.semaine + 1} sur 5">${Array.from({ length: M.SEMAINES }, (_, w) => `<div class="${w === P.semaine ? 'cur' : ''} ${w === M.SEMAINES - 1 ? 'dch' : ''} ${w < P.semaine ? 'past' : ''}"><i style="height:${[55, 70, 85, 100, 40][w]}%"></i><b>${w === M.SEMAINES - 1 ? 'Décharge' : 'S' + (w + 1)}</b></div>`).join('')}</div>
        <p class="mu-n">Quatre semaines où la charge et le volume montent, puis une semaine de décharge. ${P.decharge ? '' : `Cette semaine : ${enRes(P.rir)}.`}</p>
        ${P.notes.map((n) => `<p class="mu-note">${n}</p>`).join('')}
        <div class="mu-seances">${P.seances.map((s, i) => `
          <div class="mu-s ${ouvertes.has(i) ? 'open' : ''}">
            <button type="button" class="mu-sh" aria-expanded="${ouvertes.has(i)}" data-a="toggle" data-i="${i}"><span class="mono">${s.jour != null ? JOURS[s.jour] : 'Séance ' + (i + 1)}</span><b>${s.nom}</b><span class="mono">${s.minutes} min ${ouvertes.has(i) ? '−' : '+'}</span></button>
            ${ouvertes.has(i) ? `<ol class="mu-exos sm">${s.exos.map((p) => `<li><span class="n mono">${p.main ? '★' : '·'}</span><span><b>${p.exo.nom}</b><small>${p.series} × ${repsTxt(p)} · ${enRes(p.rir)} · repos ${reposTxt(p.repos)}</small><small class="cue">${p.exo.cue}</small>
              ${p.alt.length > 1 ? `<label class="mu-alt"><span class="mono">Remplacer par</span><select data-cle="${p.cle}">${p.alt.map((id) => `<option value="${id}" ${id === p.exo.id ? 'selected' : ''}>${M.EXO[id].nom}</option>`).join('')}</select></label>` : ''}</span></li>`).join('')}</ol>
              <button type="button" class="pill ghost mu-do" data-a="go" data-i="${i}">Faire cette séance</button>` : ''}
          </div>`).join('')}</div>
      </div>

      <div class="sec-h"><span class="mono">Volume de la semaine</span><span class="mono">séries dures · 7 jours</span></div>
      <ul class="mu-vol">${M.MUSCLES.map(([k, l]) => { const c = P.cible[k], f = vol[k]; return `<li><span class="vl">${l}</span><span class="vb"><i class="zone" style="left:${c[0] / 24 * 100}%;width:${(c[1] - c[0]) / 24 * 100}%"></i><i class="fait ${f >= c[0] ? 'ok' : ''}" style="width:${Math.min(100, f / 24 * 100)}%"></i></span><span class="vn mono">${kg(Math.round(f * 2) / 2)}<small>/${c[0]}–${c[1]}</small></span></li>`; }).join('')}</ul>
      <p class="mu-src mono">Zone grise : ta cible. Un muscle secondaire compte pour une demi-série.</p>

      <div class="sec-h"><span class="mono">Récupération</span><span class="mono">estimation</span></div>
      <div class="mu-rec">${M.MUSCLES.map(([k, l]) => `<span class="rc ${rec[k] >= 85 ? 'frais' : rec[k] >= 60 ? 'moyen' : 'fatigue'}"><b>${rec[k]} %</b><span>${l}</span><i style="width:${rec[k]}%"></i></span>`).join('')}</div>
      <p class="mu-src mono">Chaque série fatigue le muscle ; cette fatigue s’efface de moitié en 24 h environ. Règle de terrain, pas une mesure.</p>

      <div class="sec-h"><span class="mono">Records</span><span class="mono">1RM estimé · Epley</span></div>
      <div class="mu-recs">${recs.length ? recs.map(([id, r], i) => `<div class="${i < 2 ? 'big' : ''}"><span class="rv">${kg(Math.round(r.e1 * 2) / 2)}<small>kg</small></span><span class="rl">${M.EXO[id] ? M.EXO[id].nom : id}</span><span class="rd mono">${kg(r.w)} kg × ${r.reps} · ${dateC(r.t)}</span></div>`).join('') : '<p class="mu-n">Tes records apparaîtront après tes premières séances.</p>'}</div>

      <div class="sec-h"><span class="mono">Historique</span><span class="mono">${log.length} séances</span></div>
      <ul class="mu-hist">${log.slice(-8).reverse().map((s) => `<li><b>${(P.seances.find((x) => x.type === s.type) || {}).nom || s.type}</b><span class="mono">${dateC(s.t)} · ${s.duree} min · ${M.nbSeries(s)} séries · ${kg(Math.round(M.tonnage(s) / 100) / 10)} t</span></li>`).join('')}</ul>
      <div class="card-actions mu-end"><button type="button" class="pill ghost" data-a="restart">Recommencer le cycle à la semaine 1</button></div>
      <p class="mu-src mono">Sources : ${SRC}.</p>`;
  }
  render();

  view.addEventListener('click', (e) => {
    const v = e.target.closest('[data-voix]'); if (v) { voix = v.dataset.voix; save(); $$('[data-voix]', view).forEach((b) => b.setAttribute('aria-checked', b === v)); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'toggle') { const i = +b.dataset.i; ouvertes.has(i) ? ouvertes.delete(i) : ouvertes.add(i); render(); const el = $$('.mu-s', view)[i]; if (el) anim(el, [{ opacity: .6 }, { opacity: 1 }], { d: 300 }); return; }
    if (a === 'go') return seance(+b.dataset.i);
    if (a === 'questions') return questions();
    if (a === 'decharge') { st.debut = M.debutPourDecharge(NOW); save(); render(); return; }
    if (a === 'restart') { st.debut = NOW; save(); render(); return; }
  });
  view.addEventListener('change', (e) => { const s = e.target.closest('select[data-cle]'); if (s) { choix[s.dataset.cle] = s.value; save(); render(); } });

  /* ═════════ Les 8 questions ═════════ */
  const OBJ = [['muscle', 'Prendre du muscle', 'Hypertrophie : 6 à 15 répétitions, volume qui monte'], ['force', 'Gagner en force', 'Charges lourdes sur les gros exercices, 3 à 6 répétitions'], ['mixte', 'Les deux', 'Un exercice lourd par séance, le reste pour le muscle'], ['forme', 'Rester en forme', 'Séances simples, loin de l’échec']];
  const NIV = [[1, 'Je débute', 'Moins de 6 mois de musculation régulière'], [2, 'Intermédiaire', 'De 6 mois à 2 ans'], [3, 'Confirmé', 'Plus de 2 ans, je connais les gros exercices']];
  const MAT = [['salle', 'Salle complète', 'Barres, haltères, machines, poulies'], ['base', 'Salle de base', 'Barres, haltères, banc, poulie, barre de traction'], ['maison', 'À la maison', 'Haltères, banc, barre de traction'], ['pdc', 'Poids du corps', 'Une barre de traction au plus']];
  const GENES = [['epaule', 'Épaule'], ['dos', 'Bas du dos'], ['genou', 'Genou'], ['coude', 'Coude ou poignet']];
  const COURSE = [[0, 'Non', 'La musculation est mon sport principal'], [1, 'Un peu', '1 à 3 sorties par semaine'], [2, 'Beaucoup', '4 sorties ou plus, ou une course en vue']];
  function overlay(cls) { const o = document.createElement('div'); o.className = 'mu-ov ' + cls; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); $('.viewport').appendChild(o); anim(o, [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], { d: 500 }); return o; }
  const close = (o) => anim(o, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(30px)' }], { d: 350 }).onfinish = () => o.remove();
  function questions() {
    const r = JSON.parse(JSON.stringify(st.rep)); let k = 0; const N = 8; const o = overlay('mu-q');
    const opt = (v, l, s, on, act) => `<button type="button" class="mq-o" aria-pressed="${on}" data-q="${act}" data-v="${v}"><b>${l}</b>${s ? `<span>${s}</span>` : ''}</button>`;
    const draw = () => {
      const body = [
        () => `<h3>Quel est ton objectif ?</h3><div class="mq-opts">${OBJ.map(([v, l, s]) => opt(v, l, s, r.objectif === v, 'objectif')).join('')}</div>`,
        () => `<h3>Ton expérience en musculation ?</h3><div class="mq-opts">${NIV.map(([v, l, s]) => opt(v, l, s, r.niveau === v, 'niveau')).join('')}</div>`,
        () => `<h3>Quels jours peux-tu t’entraîner ?</h3><p class="mq-s">Au moins 2. Chaque muscle sera travaillé deux fois par semaine. Évite la veille d’une séance dure ou d’une sortie longue.</p><div class="mq-jours">${JOURS.map((j, d) => `<button type="button" class="mq-j" aria-pressed="${r.jours.includes(d)}" data-q="jour" data-v="${d}" aria-label="${j}">${j.slice(0, 3)}</button>`).join('')}</div><p class="mq-s"><b>${r.jours.length}</b> séance${r.jours.length > 1 ? 's' : ''} par semaine</p>`,
        () => `<h3>Combien de temps par séance ?</h3><div class="mq-opts row">${[45, 60, 75, 90].map((v) => opt(v, v + ' min', '', r.duree === v, 'duree')).join('')}</div>`,
        () => `<h3>Où t’entraînes-tu ?</h3><div class="mq-opts">${MAT.map(([v, l, s]) => opt(v, l, s, r.materiel === v, 'materiel')).join('')}</div>`,
        () => `<h3>Des muscles à privilégier ?</h3><p class="mq-s">Deux au plus : ils auront plus de séries. Tu peux n’en choisir aucun.</p><div class="mq-chips">${M.MUSCLES.map(([v, l]) => `<button type="button" class="mq-c" aria-pressed="${r.priorites.includes(v)}" data-q="prio" data-v="${v}">${l}</button>`).join('')}</div>`,
        () => `<h3>Une gêne ou une douleur quelque part ?</h3><p class="mq-s">Les exercices qui la chargent seront remplacés. En cas de douleur forte ou qui dure, vois un médecin ou un kiné.</p><div class="mq-chips">${GENES.map(([v, l]) => `<button type="button" class="mq-c" aria-pressed="${r.genes.includes(v)}" data-q="gene" data-v="${v}">${l}</button>`).join('')}<button type="button" class="mq-c" aria-pressed="${!r.genes.length}" data-q="nogene">Aucune</button></div>`,
        () => `<h3>Tu cours aussi ?</h3><div class="mq-opts">${COURSE.map(([v, l, s]) => opt(v, l, s, r.course === v, 'course')).join('')}</div>`
      ][k]();
      o.innerHTML = `<div class="mq-top"><button type="button" class="mq-x" data-q="back" aria-label="${k ? 'Retour' : 'Fermer'}">${k ? '←' : '×'}</button><span class="mono">Question ${k + 1} / ${N}</span></div><div class="mq-bar"><i style="width:${(k + 1) / N * 100}%"></i></div><div class="mq-b">${body}</div>
        ${k === 2 || k >= 5 ? `<button type="button" class="mq-next" data-q="next" ${k === 2 && r.jours.length < 2 ? 'disabled' : ''}>${k === N - 1 ? 'Voir mon programme' : 'Continuer'}</button>` : ''}`;
      $$('.mq-b > *', o).forEach((el, i) => anim(el, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { d: 450, delay: i * 50 }));
    };
    const next = () => { if (k < N - 1) { k++; draw(); } else { st.rep = r; if (!st.debut) st.debut = NOW; choix = {}; save(); render(); close(o); } };
    o.addEventListener('click', (e) => {
      const b = e.target.closest('[data-q]'); if (!b) return; const q = b.dataset.q, v = b.dataset.v;
      if (q === 'back') { if (k) { k--; draw(); } else close(o); return; }
      if (q === 'next') return next();
      if (q === 'objectif') { r.objectif = v; return next(); }
      if (q === 'niveau') { r.niveau = +v; return next(); }
      if (q === 'duree') { r.duree = +v; return next(); }
      if (q === 'materiel') { r.materiel = v; return next(); }
      if (q === 'course') { r.course = +v; draw(); return; }
      if (q === 'jour') { const d = +v; r.jours = r.jours.includes(d) ? r.jours.filter((x) => x !== d) : [...r.jours, d].sort(); draw(); return; }
      if (q === 'prio') { r.priorites = r.priorites.includes(v) ? r.priorites.filter((x) => x !== v) : r.priorites.length < 2 ? [...r.priorites, v] : r.priorites; draw(); return; }
      if (q === 'gene') { r.genes = r.genes.includes(v) ? r.genes.filter((x) => x !== v) : [...r.genes, v]; draw(); return; }
      if (q === 'nogene') { r.genes = []; draw(); }
    });
    draw();
  }

  /* ═════════ Séance guidée à la voix ═════════ */
  let ac = null;
  const bip = (f = 880, d = 0.12) => { if (voix === 'off') return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.value = 0.08; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + d); } catch {} };
  const dire = (parts, ess = false) => {
    if (voix === 'bips' || !window.speechSynthesis) { bip(); return; }
    if (voix === 'essentiel' && !ess) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(parts.join('. ')); u.lang = 'fr-FR'; u.rate = 1.02; speechSynthesis.speak(u); } catch {}
  };
  function seance(idx) {
    const P = prog(), S = P.seances[idx]; const o = overlay('mu-live'); let timer = null;
    const defaut = (e) => e.pdc ? 0 : e.barre ? 20 : e.eq.includes('M') ? 20 : e.eq.includes('P') ? 15 : e.eq.includes('H') ? 8 : 10;
    const prep = (p) => { const c = M.cible(p, log, P.decharge), cal = c.w == null, w = c.w ?? defaut(p.exo); return { p, w, cal, reps: c.reps, ech: p.main && !cal ? M.echauffement(w, p.exo) : [], faites: [] }; };
    const X = { i: 0, k: 0, phase: 'intro', t0: Date.now(), ex: S.exos.map(prep), recs: [], fin: 0, dureeR: 0, rS: 0, wS: 0 };
    const cur = () => X.ex[X.i], nE = () => cur().ech.length, estE = () => X.k < nE();
    const cW = () => estE() ? cur().ech[X.k].w : cur().w, cR = () => estE() ? cur().ech[X.k].reps : cur().reps;
    const seg = () => `<div class="lv-seg">${X.ex.map((x, j) => `<i class="${X.phase === 'fin' || j < X.i ? 'f' : j === X.i && X.phase !== 'intro' ? 'c' : ''}"></i>`).join('')}</div>`;
    const plates = (w, e) => { const d = e.barre && w >= 20 ? M.disques(w) : null; return d && d.length ? `<p class="lv-pl mono">Par côté : ${d.map((x) => kg(x)).join(' + ')} kg</p>` : ''; };
    const head = (t) => `<div class="lv-top"><button type="button" class="mq-x" data-l="quit" aria-label="Quitter">×</button>${seg()}<button type="button" class="lv-v mono" data-l="voix">${{ complet: 'Voix', essentiel: 'Voix ess.', bips: 'Bips' }[voix]}</button></div><p class="mono lv-k">${t}</p>`;
    const draw = () => {
      const e = cur(), p = e && e.p;
      if (X.phase === 'intro') o.innerHTML = `${head(S.nom)}<h2 class="lv-t">${S.nom}.</h2><p class="lv-s">${S.exos.length} exercices · environ ${S.minutes} min · ${P.decharge ? 'décharge' : enRes(P.rir)}</p><ol class="mu-exos sm">${X.ex.map((x) => `<li><span class="n mono">${x.p.main ? '★' : '·'}</span><span><b>${x.p.exo.nom}</b><small>${x.p.series} × ${repsTxt(x.p)}${x.cal ? ' · charge à trouver' : x.w ? ` · ${kg(x.w)} kg` : ''}</small></span></li>`).join('')}</ol><p class="lv-s">Commence par 5 minutes de cardio léger pour te chauffer.</p><button type="button" class="mq-next" data-l="start">C’est parti</button>`;
      else if (X.phase === 'serie') {
        const n = estE() ? nE() : p.series, kk = estE() ? X.k : X.k - nE();
        o.innerHTML = `${head(`Exercice ${X.i + 1} sur ${X.ex.length}${estE() ? ' · échauffement' : ''}`)}<h2 class="lv-t sm">${p.exo.nom}</h2><p class="lv-ser mono">${estE() ? 'Échauffement' : kk === n - 1 && n > 1 ? 'Dernière série' : `Série ${kk + 1} sur ${n}`}</p>
          <div class="lv-big"><div><b>${cR()}</b><span>répétitions</span></div><div><b>${e.cal && !e.faites.some((f) => !f.ech) && !estE() ? '?' : kg(cW())}</b><span>${p.exo.pdc ? 'kg de lest' : 'kg' + (p.exo.parMain ? ' par main' : '')}</span></div></div>
          ${e.cal && !estE() && !e.faites.some((f) => !f.ech) ? '<p class="lv-s">Choisis une charge que tu pourrais soulever environ 12 fois, fais-en ' + cR() + ', puis dis-moi comment c’était.</p>' : plates(cW(), p.exo)}
          <p class="lv-cue">${p.exo.cue}</p><button type="button" class="mq-next" data-l="done">Série finie</button>
          <div class="lv-row"><button type="button" class="pill ghost" data-l="skip">Passer l’exercice</button>${p.alt.length > 1 ? `<button type="button" class="pill ghost" data-l="alt">Remplacer</button>` : ''}</div>`;
      } else if (X.phase === 'saisie') o.innerHTML = `${head(p.exo.nom)}<h2 class="lv-t sm">Comment c’était ?</h2>
          <div class="lv-step"><span>Répétitions</span><button type="button" data-l="r-">−</button><b>${X.rS}</b><button type="button" data-l="r+">+</button></div>
          ${p.exo.pdc && !p.exo.inc ? '' : `<div class="lv-step"><span>Charge (kg)</span><button type="button" data-l="w-">−</button><b>${kg(X.wS)}</b><button type="button" data-l="w+">+</button></div>`}
          <p class="lv-s">Combien de répétitions aurais-tu encore pu faire ?</p><div class="lv-rir">${[[0, 'Aucune', 'à l’échec'], [1, '1', ''], [2, '2', ''], [3, '3 ou plus', '']].map(([v, l, s]) => `<button type="button" data-l="rir" data-v="${v}"><b>${l}</b>${s ? `<small>${s}</small>` : ''}</button>`).join('')}</div>
          <p class="lv-s mono">Échelle RIR : répétitions en réserve (Zourdos 2016).</p>`;
      else if (X.phase === 'repos') { const r = Math.max(0, Math.ceil((X.fin - Date.now()) / 1000)), f = r / X.dureeR;
        o.innerHTML = `${head('Repos')}<div class="lv-ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="bg"/><circle cx="60" cy="60" r="52" class="fg" pathLength="100" stroke-dasharray="${(f * 100).toFixed(1)} 100"/></svg><b>${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}</b></div>
          ${X.msg ? `<p class="lv-msg">${X.msg}</p>` : ''}<p class="lv-s">Ensuite : ${X.i < X.ex.length ? `<b>${cur().p.exo.nom}</b>, ${estE() ? 'échauffement' : 'série ' + (X.k - nE() + 1)}` : ''}</p>
          <div class="lv-row"><button type="button" class="pill ghost" data-l="r-15">− 15 s</button><button type="button" class="pill ghost" data-l="r+30">+ 30 s</button><button type="button" class="pill" data-l="rgo">Passer le repos</button></div>`; }
      else if (X.phase === 'alt') o.innerHTML = `${head('Remplacer')}<h2 class="lv-t sm">Remplacer ${p.exo.nom} par…</h2><div class="mq-opts">${p.alt.filter((id) => id !== p.exo.id).map((id) => `<button type="button" class="mq-o" data-l="altgo" data-v="${id}"><b>${M.EXO[id].nom}</b><span>${M.EXO[id].cue}</span></button>`).join('')}</div><button type="button" class="pill ghost" data-l="altno">Annuler</button>`;
      else if (X.phase === 'quit') o.innerHTML = `${head('Quitter')}<h2 class="lv-t sm">Tu t’arrêtes ?</h2><div class="mq-opts"><button type="button" class="mq-o" data-l="end"><b>Terminer et enregistrer</b></button><button type="button" class="mq-o" data-l="abort"><b>Abandonner sans enregistrer</b></button><button type="button" class="mq-o" data-l="cont"><b>Continuer</b></button></div>`;
      else if (X.phase === 'fin') { const R = X.res;
        o.innerHTML = `${head('Séance terminée')}<h2 class="lv-t">Bravo.</h2><div class="lv-sum"><div><b>${R.series}</b><span>séries</span></div><div><b>${kg(Math.round(R.tonnes * 10) / 10)}</b><span>tonnes</span></div><div><b>${R.duree}</b><span>min</span></div><div><b>${R.recs}</b><span>record${R.recs > 1 ? 's' : ''}</span></div></div>
          ${X.recs.map((r) => `<p class="lv-msg">Nouveau record : ${M.EXO[r.id].nom}, 1RM estimé ${kg(Math.round(r.e1 * 2) / 2)} kg</p>`).join('')}<p class="lv-s">Mange des protéines dans les deux heures et dors bien.</p><button type="button" class="mq-next" data-l="close">Fermer</button>`; }
    };
    const repos = (sec, parts) => { X.dureeR = sec; X.fin = Date.now() + sec * 1000; X.phase = 'repos'; X.dits = new Set(); dire([...parts, M.voix.reposTxt(sec)], true); draw(); };
    const suivant = (parts = []) => {
      const e = cur(), total = nE() + e.p.series, etaitE = estE();
      X.msg = parts.join(' · ');
      if (X.k + 1 < total) { X.k++; return repos(X.k < nE() ? 45 : etaitE ? 75 : e.p.repos, parts); }
      let j = X.i + 1; while (j < X.ex.length && X.ex[j].saute) j++;
      if (j >= X.ex.length) return terminer(parts);
      X.i = j; X.k = 0; repos(e.p.repos, parts);
    };
    const annonceSerie = () => { const e = cur(), p = e.p; dire(M.voix.serie(estE() ? X.k : X.k - nE(), estE() ? nE() : p.series, cR(), e.cal && !e.faites.some((f) => !f.ech) ? null : cW(), p.exo, estE()), true); };
    const annonceExo = () => { const p = cur().p; dire([...M.voix.exercice(X.i, X.ex.length, p, voix === 'essentiel' ? 'essentiel' : 'complet'), ...M.voix.serie(0, estE() ? nE() : p.series, cR(), cur().cal ? null : cW(), p.exo, estE())], true); };
    const terminer = (parts = []) => {
      const duree = Math.max(1, Math.round((Date.now() - X.t0) / 60000));
      const exos = X.ex.filter((x) => x.faites.length).map((x) => ({ id: x.p.exo.id, cle: x.p.cle, series: x.faites }));
      const sf = { t: NOW + 2 * H, type: S.type, idx, sem: P.semaine, duree, exos };
      if (exos.length) { log.push(sf); save(); }
      X.res = { series: M.nbSeries(sf), tonnes: M.tonnage(sf) / 1000, duree, recs: X.recs.length }; X.phase = 'fin';
      dire([...parts, ...M.voix.fin(X.res.series, X.res.tonnes, X.res.recs, duree)], true); draw();
    };
    const tic = () => {
      if (X.phase !== 'repos') return; const r = Math.max(0, Math.ceil((X.fin - Date.now()) / 1000));
      if (r === 30 && X.dureeR >= 50 && !X.dits.has(30)) { X.dits.add(30); dire([M.voix.ALERTES[30]]); }
      if (r === 10 && !X.dits.has(10)) { X.dits.add(10); dire([M.voix.ALERTES[10]], true); }
      if (r <= 3 && r > 0 && !X.dits.has(r)) { X.dits.add(r); bip(520); }
      if (r === 0) { X.phase = 'serie'; X.msg = ''; bip(990, 0.3); X.k === 0 ? annonceExo() : annonceSerie(); }
      draw();
    };
    timer = setInterval(tic, 250);
    o.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-l]'); if (!b) return; const l = b.dataset.l, e = cur();
      if (l === 'start') { X.phase = 'serie'; dire(M.voix.intro(S.nom, X.ex.length, S.minutes, P.semaine, P.rir, P.decharge)); setTimeout(annonceExo, 50); draw(); return; }
      if (l === 'voix') { voix = { complet: 'essentiel', essentiel: 'bips', bips: 'complet' }[voix]; save(); draw(); render(); return; }
      if (l === 'done') { X.rS = cR(); X.wS = cW(); X.phase = 'saisie'; draw(); return; }
      if (l === 'r-' || l === 'r+') { X.rS = Math.max(0, X.rS + (l === 'r+' ? 1 : -1)); draw(); return; }
      if (l === 'w-' || l === 'w+') { const inc = e.p.exo.inc || 1; X.wS = Math.max(0, Math.round((X.wS + (l === 'w+' ? inc : -inc)) * 100) / 100); draw(); return; }
      if (l === 'rir') {
        const rir = +b.dataset.v, f = { w: X.wS, reps: X.rS, rir, ...(estE() ? { ech: true } : {}) }, deja = e.faites.filter((x) => !x.ech).length, parts = [];
        const avant = [...log, { t: NOW, type: S.type, idx, sem: P.semaine, duree: 0, exos: X.ex.map((x) => ({ id: x.p.exo.id, cle: x.p.cle, series: x.faites })) }];
        const rec = estE() ? null : M.estRecord(avant, e.p.exo.id, f);
        e.faites.push(f);
        if (!f.ech) { const a = M.ajuste(e.p, e.w, f, e.reps, e.cal && deja === 0); e.w = a.w; parts.push(...M.voix.apres(a.note, e.w, e.p.exo, e.faites.length)); if (e.cal && deja === 0) e.cal = false; if (rec) { X.recs = [...X.recs.filter((r) => r.id !== e.p.exo.id), { id: e.p.exo.id, e1: rec }]; parts.push(...M.voix.record(rec)); } }
        suivant(parts); return;
      }
      if (l === 'r-15' || l === 'r+30') { X.fin = Math.max(Date.now(), X.fin + (l === 'r+30' ? 30 : -15) * 1000); tic(); return; }
      if (l === 'rgo') { X.fin = Date.now(); tic(); return; }
      if (l === 'skip') { e.saute = !e.faites.some((f) => !f.ech); X.k = nE() + e.p.series - 1; suivant(['Exercice passé']); return; }
      if (l === 'alt') { X.phase = 'alt'; draw(); return; }
      if (l === 'altno') { X.phase = 'serie'; draw(); return; }
      if (l === 'altgo') { choix[e.p.cle] = b.dataset.v; save(); const np = { ...e.p, exo: M.EXO[b.dataset.v] }; X.ex[X.i] = prep(np); X.k = 0; X.phase = 'serie'; annonceExo(); draw(); render(); return; }
      if (l === 'quit') { X.prev = X.phase; X.phase = 'quit'; draw(); return; }
      if (l === 'cont') { X.phase = X.prev === 'repos' && X.fin > Date.now() ? 'repos' : X.prev === 'intro' ? 'intro' : 'serie'; draw(); return; }
      if (l === 'end') return terminer();
      if (l === 'abort' || l === 'close') { clearInterval(timer); try { speechSynthesis.cancel(); } catch {} close(o); render(); }
    });
    draw();
  }

  /* ═════════ Entrée dans l'écran ═════════ */
  const enter = () => {
    anim($('.mu-h', view), [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { d: 800 });
    anim($('.mu-next', view), [{ opacity: 0, transform: 'translateY(40px)' }, { opacity: 1, transform: 'none' }], { d: 900, delay: 200 });
    $$('.mu-next .mu-exos li', view).forEach((li, i) => anim(li, [{ opacity: 0, transform: 'translateX(-14px)' }, { opacity: 1, transform: 'none' }], { d: 550, delay: 500 + i * 60 }));
    $$('.mu-vol .fait', view).forEach((b, i) => anim(b, [{ transform: 'scaleX(0)' }, { transform: 'none' }], { d: 800, delay: 600 + i * 40 }));
    $$('.mu-meso i', view).forEach((b, i) => anim(b, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { d: 700, delay: 400 + i * 80, e: 'cubic-bezier(.34,1.4,.64,1)' }));
  };
  let was = false;
  new MutationObserver(() => { const on = root.classList.contains('active'); if (on && !was) enter(); was = on; }).observe(root, { attributes: true, attributeFilter: ['class'] });
  window.TempoMuscu = { render, questions, seance };
})();
