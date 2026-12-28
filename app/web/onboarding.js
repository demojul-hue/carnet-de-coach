/* ================= Onboarding — premier lancement (mode test) ================= */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const root = $('#ob');
  if (!root) return;

  const fresh = () => ({ lang: null, kmv: null, kmUnknown: false, prenom: '', stravaState: null, stravaPct: 0, brand: null, consent: false, fromWatch: false, connecting: false, sexe: null, jj: '', mm: '', aaaa: '', taille: '', poids: '', ed: {}, t: {}, sports: [], h: null, cur: null, dur: null, km: null, refs: {}, sante: {}, fc: 'montre', fcMax: '', fcRepos: '' });
  let O = fresh();
  let step = null;
  let notesBackup = null;

  /* ---------- données ---------- */
  const SPORTS = [['velo', 'Vélo'], ['natation', 'Natation'], ['triathlon', 'Triathlon'], ['skidefond', 'Ski de fond'], ['rando', 'Marche, rando'], ['muscu', 'Musculation'], ['collectif', 'Sports collectifs'], ['raquette', 'Raquette'], ['combat', 'Combat'], ['yoga', 'Danse, yoga'], ['aucun', 'Aucun']];
  const HOURS = [['0', '0–1 h', 2.6], ['1', '1–3 h', 1.9], ['3', '3–6 h', 1.3], ['6', '6–10 h', 0.9], ['10', '10 h +', 0.6]];
  const CUR = [['reg', 'Oui, régulièrement'], ['occ', 'De temps en temps'], ['rep', 'Non, je reprends'], ['jamais', 'Jamais couru']];
  const DUR = [['lt6', '< 6 mois'], ['6-24', '6–24 mois'], ['2-5', '2–5 ans'], ['5p', '5 ans +']];
  const REFS = [['800', '800 m', 0.8, 100, 420, 'm:ss'], ['1500', '1 500 m', 1.5, 200, 900, 'm:ss'], ['3000', '3 000 m', 3, 420, 1800, 'm:ss'], ['5k', '5 km', 5, 750, 3600, 'mm:ss'], ['10k', '10 km', 10, 1560, 7200, 'mm:ss'], ['semi', 'Semi', 21.0975, 3420, 14400, 'h:mm:ss'], ['mara', 'Marathon', 42.195, 7200, 25200, 'h:mm:ss'], ['autre', 'Autre', null, 0, 0, 'h:mm:ss']];
  const SANTE = [['coeur', 'Problème cardiaque ou hypertension diagnostiqués ?', 'stop'], ['poitrine', 'Douleur à la poitrine, au repos ou à l’effort ?', 'stop'], ['malaise', 'Malaise ou perte de connaissance ces 12 derniers mois ?', 'stop'], ['chronique', 'Autre maladie chronique diagnostiquée ?', 'avis'], ['traitement', 'Traitement en cours pour une maladie chronique ?', 'avis'], ['blessure', 'Blessure ou douleur qui gêne la course en ce moment ?', 'blessure'], ['grossesse', 'Grossesse en cours ou accouchement il y a moins de 6 mois ?', 'grossesse'], ['encadre', 'Un médecin t’a conseillé une activité encadrée seulement ?', 'stop']];
  /* ---------- langue ---------- */
  const LANGS = [['fr', 'Français', 'Commençons.'], ['en', 'English', 'Let’s begin.'], ['pt', 'Português', 'Vamos começar.']];
  const TR = {
    en: { 'Continuer': 'Continue', 'Passer': 'Skip', '← Retour': '← Back', 'Étape': 'Step', 'sur': 'of', 'Complète tes repères': 'Complete your details', 'Continuer sans montre': 'Continue without a watch', 'Importe ton archive': 'Import your archive', 'Corrige tes temps': 'Fix your times', 'Je n’ai pas de référence': 'I have no reference', 'Choisis ta langue': 'Choose your language', 'Indique ton volume': 'Set your volume',
      t_prenom: 'Let’s get<br>to know<br>each other.', t_montre: 'Your watch.', t_strava: 'Your Strava.', t_profil: 'tell me<br>about<br>yourself.', t_moteur: 'Your engine.', t_exp: 'Your<br>experience.', t_volume: 'Your current<br>volume.', t_refs: 'Your<br>references.', t_sante: 'Your<br>health.', p_prenom: 'First name' },
    pt: { 'Continuer': 'Continuar', 'Passer': 'Saltar', '← Retour': '← Voltar', 'Étape': 'Etapa', 'sur': 'de', 'Complète tes repères': 'Completa os teus dados', 'Continuer sans montre': 'Continuar sem relógio', 'Importe ton archive': 'Importa o teu arquivo', 'Corrige tes temps': 'Corrige os teus tempos', 'Je n’ai pas de référence': 'Não tenho referência', 'Choisis ta langue': 'Escolhe a tua língua', 'Indique ton volume': 'Indica o teu volume',
      t_prenom: 'Vamos<br>conhecer-nos.', t_montre: 'O teu relógio.', t_strava: 'O teu Strava.', t_profil: 'fala-me<br>de ti.', t_moteur: 'O teu motor.', t_exp: 'A tua<br>experiência.', t_volume: 'O teu<br>volume.', t_refs: 'As tuas<br>referências.', p_prenom: 'Nome próprio' }
  };
  const T = (fr, key) => { const d = TR[O.lang]; if (!d) return fr; return d[key || fr] || fr; };
  const lab = (list, id) => (list.find((x) => x[0] === id) || [])[1] || '';
  REFS.forEach((r) => { O.refs[r[0]] = { time: '', year: '', month: '', dist: '', dplus: '', touched: false }; });

  /* ---------- validations ---------- */
  const digits = (v, n) => String(v || '').replace(/\D/g, '').slice(0, n);
  const num = (v) => parseFloat(String(v).replace(',', '.'));
  function checkDate() {
    const { jj, mm, aaaa } = O; const d = +jj, m = +mm, y = +aaaa;
    if (jj && (d < 1 || d > 31)) return { err: 'Le jour va de 1 à 31.' };
    if (mm && (m < 1 || m > 12)) return { err: 'Le mois va de 1 à 12.' };
    if (!(jj && mm && aaaa.length === 4)) return { incomplete: true };
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return { err: 'Cette date n’existe pas (' + jj + '/' + mm + ').' };
    const now = new Date();
    if (dt > now) return { err: 'Cette date est dans le futur.' };
    let age = now.getFullYear() - y; if (now.getMonth() < m - 1 || (now.getMonth() === m - 1 && now.getDate() < d)) age -= 1;
    if (age < 12) return { err: 'Tempo est prévu à partir de 12 ans.' };
    if (age > 100) return { err: 'Vérifie l’année : cela fait ' + age + ' ans.' };
    return { ok: true, age };
  }
  function profilEval() {
    const date = checkDate();
    const dateErr = !!date.err && (O.t.date || O.aaaa.length === 4 || (O.jj.length === 2 && +O.jj > 31) || (O.mm.length === 2 && +O.mm > 12));
    const dateInc = O.t.date && date.incomplete && (O.jj || O.mm || O.aaaa);
    const t = num(O.taille), tF = O.taille !== '';
    const tErr = tF && (O.t.taille || O.taille.length === 3) && (isNaN(t) || t < 120 || t > 230);
    const p = num(O.poids), pF = O.poids !== '';
    const pErr = pF && O.t.poids && (isNaN(p) || p < 30 || p > 200);
    let bmi = false;
    if (tF && pF && !tErr && !pErr && O.t.poids && t >= 120 && t <= 230 && p >= 30 && p <= 200) { const b = p / Math.pow(t / 100, 2); bmi = b < 14 || b > 50; }
    const tOk = tF && !isNaN(t) && t >= 120 && t <= 230;
    const ok = !!date.ok && tOk && (!pF || (!isNaN(p) && p >= 30 && p <= 200 && !bmi)) && !!O.sexe;
    return { date, dateErr, dateInc, tErr, pErr, bmi, tOk, ok, n: (date.ok ? 1 : 0) + (O.sexe ? 1 : 0) + (tOk ? 1 : 0) };
  }
  function fmtTime(raw) {
    const d = String(raw || '').replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 6);
    if (d.length <= 2) return d;
    if (d.length <= 4) return d.slice(0, -2) + ':' + d.slice(-2);
    return d.slice(0, -4) + ':' + d.slice(-4, -2) + ':' + d.slice(-2);
  }
  function secs(t) {
    if (!t || t.indexOf(':') < 0) return null;
    const p = t.split(':').map(Number);
    if (p[p.length - 1] >= 60 || (p.length === 3 && p[1] >= 60)) return NaN;
    return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
  }
  const hms = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = Math.round(s % 60); return h ? h + ':' + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0') : m + ':' + String(x).padStart(2, '0'); };
  // « 11/2025 », « 3-2025 », « 112025 » ou « 2025 » : le clavier chiffré de l'iPhone n'a pas de « / », il s'ajoute tout seul
  // (une année commence par 19 ou 20 : jamais un mois ; sinon les 2 premiers chiffres, de 01 à 12, font le mois)
  function moisAn(v) {
    const t = String(v || '');
    if (/\d\D+\d/.test(t)) { const [a, b] = t.split(/\D+/).filter(Boolean); const month = digits(a, 2), year = digits(b, 4); return { month, year, txt: month + '/' + year }; }
    if (/^\D*\d{1,2}\D+$/.test(t)) { const month = digits(t, 2); return { month, year: '', txt: month + '/' }; } // « 3/ » : la suite vient
    const d = digits(t, 6);
    if (d.length > 2 && !/^(19|20)/.test(d) && +d.slice(0, 2) >= 1 && +d.slice(0, 2) <= 12) { const month = d.slice(0, 2), year = d.slice(2, 6); return { month, year, txt: month + '/' + year }; }
    const year = d.slice(0, 4); return { month: '', year, txt: year };
  }
  function refsEval() {
    const yearNow = new Date().getFullYear();
    const rows = REFS.map((d) => {
      const v = O.refs[d[0]]; let km = d[2], err = '';
      if (d[0] === 'autre' && v.dist) { km = num(v.dist); if (isNaN(km) || km < 0.4 || km > 250) err = 'Distance entre 0,4 et 250 km.'; }
      let eff = km;
      if (d[0] === 'autre' && v.dplus && km && !err) { const dp = +v.dplus; if (dp / km > 400) err = 'Plus de 400 m D+ par km : vérifie.'; else eff = km + dp / 100; }
      const s = secs(v.time);
      if (!err && v.time) {
        if (s === null || isNaN(s)) err = 'Format attendu : ' + d[5] + ', secondes et minutes sous 60.';
        else if (d[0] === 'autre') { if (!v.dist) err = 'Indique la distance de ce temps.'; else if (km) { const pace = s / km; if (pace < 150 || s / eff > 720) err = 'Allure de ' + hms(pace) + '/km peu plausible.'; } }
        else if (s < d[3] || s > d[4]) err = 'Temps peu plausible sur ' + d[1] + ' (entre ' + hms(d[3]) + ' et ' + hms(d[4]) + ').';
      }
      if (!err && v.year && (v.year.length < 4 || +v.year < 1970 || +v.year > yearNow)) err = 'Année entre 1970 et ' + yearNow + '.';
      if (!err && v.month && (+v.month < 1 || +v.month > 12)) err = 'Mois entre 1 et 12 (ex. 11/2025).';
      if (!err && v.month && +v.year === yearNow && +v.month > new Date().getMonth() + 1) err = 'Ce mois n’est pas encore passé.';
      // une année (ou une distance) sans chrono n'est pas une erreur : la ligne est simplement ignorée
      return { key: d[0], label: d[1], km, s, err, v, trail: d[0] === 'autre' && +v.dplus > 0 };
    });
    const valid = rows.filter((p) => !p.err && p.s && p.km && !p.trail).sort((a, b) => a.km - b.km);
    // cohérence : une distance plus longue courue plus vite au km qu'une plus courte. Le temps suspect est celui qui
    // contredit le plus d'autres temps (souvent une vieille sortie mal étiquetée) ; simple avertissement, jamais bloquant :
    // le moteur garde de toute façon ta meilleure performance.
    const viol = valid.map(() => 0);
    for (let i = 1; i < valid.length; i++) for (let j = 0; j < i; j++) if (valid[i].km > valid[j].km && valid[i].s / valid[i].km < (valid[j].s / valid[j].km) * 0.97) { viol[i]++; viol[j]++; }
    const worst = Math.max(0, ...viol);
    if (worst) { const k = viol.indexOf(worst); valid[k].warn = valid.length > 2 && worst >= 2 ? 'Ce temps ne colle pas avec tes autres temps : vérifie. Tempo s’appuie sur tes meilleures performances.' : 'Ce temps et un autre ne collent pas ensemble : vérifie. Tempo s’appuie sur ta meilleure performance.'; }
    rows.forEach((p) => { p.shown = !!p.err && (p.v.touched || (p.v.time.length >= 5 && !/^Ajoute/.test(p.err))); });
    return { rows, anyErr: rows.some((p) => p.err && (p.v.touched || p.v.time || p.v.year)), filled: rows.filter((p) => p.v.time && !p.err).length };
  }
  const showKm = () => O.cur === 'reg' || O.cur === 'occ';
  const expFrac = () => (!O.cur ? 0 : O.cur === 'jamais' ? 1 : [O.cur, O.dur].filter(Boolean).length / 2);
  const santeN = () => SANTE.filter((q) => O.sante[q[0]]).length;
  // FC de la montre (ce que le moteur prendrait sans saisie) et contrôle de la saisie ; la saisie va dans tempo-test,
  // comme un test d'effort (core/testeffort.ts), qui passe avant la montre dans le moteur et dans Progrès
  function fcMontre() {
    const M = O.fromWatch && RW ? mesures(RW, true) : {}, S = SDONE() && RS ? mesures(RS, false) : {};
    const pe = profilEval(), F = window.TempoFcMax;
    const vue = Math.max(M.hrMaxMeasured || 0, S.hrMaxMeasured || 0) || null;
    const max = F ? F.choisirFcMax({ vue, montre: M.hrMaxMontre || null, age: pe.date.ok ? pe.date.age : null, sexe: O.sexe === 'f' ? 'F' : 'M' }) : { bpm: vue, src: vue ? 'mesurée' : null };
    return { max, repos: M.hrRest || null, vue };
  }
  function fcEval() {
    if (O.fc !== 'moi') return { ok: true, m: '' };
    const mx = +O.fcMax || null, rp = +O.fcRepos || null, W = fcMontre();
    if (!mx && !rp) return { ok: false, m: 'Saisis au moins une des deux valeurs.' };
    if (mx && (mx < 120 || mx > 230)) return { ok: false, bad: true, m: 'FC max : entre 120 et 230 bpm.' };
    if (rp && (rp < 25 || rp > 110)) return { ok: false, bad: true, m: 'FC de repos : entre 25 et 110 bpm.' };
    if (mx && rp && rp >= mx - 60) return { ok: false, bad: true, m: 'FC de repos trop proche de la FC max.' };
    if (mx && W.vue && mx < W.vue - 3) return { ok: true, bad: true, m: `Ta montre a déjà vu ${W.vue} bpm en course : ta FC max est sans doute plus haute.` };
    return { ok: true, m: mx && W.max.bpm ? `Tempo utilisera ${mx} bpm au lieu de ${W.max.bpm}.` : '' };
  }
  function fcSauver() {
    try {
      const TT = window.TempoTest; if (!TT) return;
      const t = TT.lire((k) => localStorage.getItem(k)) || TT.nettoyer({});
      const e = fcEval();
      t.hrMax = O.fc === 'moi' && e.ok && +O.fcMax ? +O.fcMax : null; t.hrRest = O.fc === 'moi' && e.ok && +O.fcRepos ? +O.fcRepos : null;
      if (TT.vide(t)) { localStorage.removeItem(TT.CLE); localStorage.removeItem('tempo-fcmax'); }
      else { localStorage.setItem(TT.CLE, JSON.stringify(t)); localStorage.setItem('tempo-test-at', String(Date.now())); }
    } catch (err) { /* stockage indisponible */ }
  }
  const DONE = {
    profil: () => profilEval().ok,
    moteur: () => O.sports.length > 0 && !!O.h,
    coeur: () => fcEval().ok,
    exp: () => expFrac() === 1,
    sante: () => santeN() === SANTE.length
  };
  const CORE = [['profil', 'Profil'], ['moteur', 'Moteur'], ['exp', 'Expérience'], ['sante', 'Santé']];

  /* ---------- navigation ---------- */
  const NUM = { langue: 0, prenom: 1, montre: 2, strava: 3, profil: 4, moteur: 5, coeur: 6, exp: 7, refs: 8, sante: 9 };
  const TOTAL = 9;
  // l'onboarding sert à connaître l'athlète : aucun plan à la fin. Volume actuel, séances, jours, piste… se règlent avec l'objectif.
  const NEXT = { langue: 'prenom', prenom: 'montre', montre: 'strava', strava: 'profil', profil: 'moteur', moteur: 'coeur', coeur: 'exp', exp: () => (O.cur === 'jamais' ? 'sante' : 'refs'), refs: 'sante', sante: 'recap' };
  const PREV = { prenom: 'langue', montre: 'prenom', strava: 'montre', profil: 'strava', moteur: 'profil', coeur: 'moteur', exp: 'coeur', refs: 'exp', sante: () => (O.cur === 'jamais' ? 'exp' : 'refs'), recap: 'sante' };
  const SKIP = NEXT;
  const val = (x) => (typeof x === 'function' ? x() : x);
  const FRAC = { langue: () => (O.lang ? 1 : 0), prenom: () => (O.prenom.trim() ? 1 : 0), montre: () => (O.brand ? 1 : 0), strava: () => (['done', 'later', 'none'].includes(O.stravaState) ? 1 : O.stravaState === 'importing' ? O.stravaPct / 100 : 0), profil: () => profilEval().n / 3, moteur: () => ((O.sports.length ? 1 : 0) + (O.h ? 1 : 0)) / 2, exp: expFrac, coeur: () => (O.fc === 'moi' ? (fcEval().ok ? 1 : 0.5) : 1), refs: () => 1, sante: () => santeN() / SANTE.length };

  const hdr = (s, extra) => (isG(s) ? hdrG(s) : hdrOnb(s, extra));
  const hdrOnb = (s, extra) => `
    <header class="ob-hdr">${s === 'langue' ? '<span class="ob-wm">Tempo<span>.</span></span>' : '<button type="button" class="ob-link" data-act="back">' + T('← Retour') + '</button>'}${s === 'recap' ? `<span class="ob-mono">${extra || ''}</span>` : s === 'langue' ? '<span class="ob-mono">FR · EN · PT</span>' : '<button type="button" class="ob-link u" data-act="skip">' + T('Passer') + '</button>'}</header>
    ${s === 'recap' || s === 'langue' ? '' : `<div class="ob-prog"><div class="ob-bar" role="progressbar" aria-label="Progression" aria-valuemin="0" aria-valuemax="100" id="ob-bar"><i id="ob-pi"></i></div><div class="ob-pl"><span>${T('Étape')} ${NUM[s]} ${T('sur')} ${TOTAL}${s === 'refs' ? ' · références' : ''}</span></div></div>`}`;
  // Notes « Comment faire ? » : étapes vérifiées sur les pages d'aide de Garmin (Personal API) et de Strava (Bulk Export)
  const note = (titre, items, fin, open) => `<details class="ob-note"${open ? ' open' : ''}><summary><span>${titre}</span><i aria-hidden="true">+</i></summary><ol>${items.map((t) => `<li><span>${t}</span></li>`).join('')}</ol>${fin ? `<p>${fin}</p>` : ''}</details>`;
  const NOTE_COROS = () => note('Comment connecter ta COROS ?', [
    'Coche la case d’accord, puis touche <b>Connecter COROS</b> en bas : la page de connexion COROS s’ouvre.',
    'Connecte-toi avec l’adresse e-mail et le mot de passe de ton compte COROS, les mêmes que dans l’appli COROS de ton téléphone.',
    'Autorise Tempo à lire tes données.',
    'Touche <b>Retour à l’appli</b> : Tempo récupère tes séances. La première fois, cela prend quelques minutes.'],
    'Rien à installer, pas de clé à créer. Tu peux retirer l’accès à tout moment dans ton compte COROS.', true);
  const NOTE_GARMIN = () => note('Comment créer ta clé Garmin ?', [
    'Dans un navigateur (ordinateur ou téléphone), pas dans l’appli Garmin Connect : connecte-toi sur <a href="https://connect.garmin.com/app/settings/personalApiToken" target="_blank" rel="noopener">connect.garmin.com</a>. Le lien ouvre directement la bonne page.',
    'Sinon : <b>Paramètres</b>, puis <b>Personal API Key</b> (clé d’API personnelle), tout en bas de la liste.',
    'Touche <b>Create Key</b> (créer une clé) et accepte les conditions.',
    'Choisis la durée la plus longue, <b>1 an</b>. Sinon la clé expire et il faudra en refaire une.',
    'Touche <b>Create</b> : la clé s’affiche <b>une seule fois</b>. Copie-la tout de suite.',
    'Reviens ici, colle-la dans le champ ci-dessous, puis touche <b>Connecter Garmin</b>.'],
    'Clé perdue ou expirée : crée-en simplement une nouvelle. Chacun crée sa propre clé, pour ses propres données.', true);
  // Polar et Suunto : même parcours que COROS quand le serveur a leurs identifiants (MT, lu par chargerMontres)
  let MT = null, FITS = null; // connexions ouvertes et montres reliées ; bilan du dernier import de fichiers .fit
  const NOMS = { garmin: 'Garmin', coros: 'COROS', polar: 'Polar', suunto: 'Suunto' };
  const parPage = () => O.brand === 'polar' || O.brand === 'suunto';
  const ouverte = () => !parPage() || !!(MT && MT.ouvertes[O.brand]);
  // une autre montre peut déjà être reliée : c'est la marque choisie qui compte, pas « un téléphone connecté »
  const dejaReliee = () => (MT ? !!MT.reliees[O.brand] : !parPage() && D().connecte());
  const NOTE_PAGE = (nom) => note(`Comment connecter ta ${nom} ?`, [
    `Coche la case d’accord, puis touche Connecter ${nom} en bas : la page de connexion ${nom} s’ouvre.`,
    `Connecte-toi avec ton compte ${nom}, le même que dans l’appli de ta montre, et autorise Tempo à lire tes données.`,
    'Touche <b>Retour à l’appli</b> : Tempo récupère tes séances.'],
    nom === 'Polar' ? 'Polar ne donne que les séances envoyées après la connexion. Pour les plus anciennes, ajoute leurs fichiers .fit ci-dessous ou ton archive Strava à l’étape suivante.' : '', true);
  const FICHIERS = () => `<div class="ob-f" style="margin-top:12px"><span class="ob-lab">Fichiers .fit de ta montre</span><span class="ob-msg"><span>${O.brand === 'suunto' ? 'Dans l’appli Suunto, ouvre une séance, touche les trois points en haut à droite, puis choisis le format FIT.' : 'Sur flow.polar.com, ouvre une séance et exporte-la en FIT.'}</span> <span>Tu peux en choisir plusieurs d’un coup.</span></span>
    <label class="ob-seg" style="position:relative;display:flex;align-items:center;justify-content:center;min-height:44px;margin-top:8px;cursor:pointer"><input type="file" multiple data-in="fits" class="sr"><span>Choisir des fichiers</span></label>
    <span class="ob-msg" id="ob-fits" aria-live="polite">${FITS ? window.TempoFichiers.bilan(FITS) : ''}</span></div>`;
  async function chargerMontres() {
    if (MT) return;
    try { MT = await D().montres(); } catch (e) { MT = null; if (parPage()) O.watchErr = 'Le serveur ne répond pas : vérifie ta connexion, puis choisis à nouveau ta montre.'; }
    if (step === 'montre') { if (parPage()) rerender(); else sync(); } // sans refaire l'écran : une clé Garmin est peut-être en train d'être collée
  }
  async function importFits(files) {
    const m = $('#ob-fits'); O.watchErr = '';
    try { FITS = await D().importerFichiers(files, (t) => { if (m) m.textContent = t; }); if (FITS.lues) prefillFromWatch(); }
    catch (e) { O.watchErr = e.message || String(e); }
    rerender();
  }
  const NOTE_STRAVA = () => note('Comment récupérer ton archive Strava ?', [
    'Sur <a href="https://www.strava.com" target="_blank" rel="noopener">strava.com</a>, dans un navigateur : l’appli Strava ne permet pas l’export.',
    'Touche ta photo de profil en haut à droite, puis <b>Paramètres</b>, puis <b>Mon compte</b>.',
    'Sous <b>Télécharger ou supprimer ton compte</b>, touche <b>Commencer</b>.',
    'Touche <b>Demander ton archive</b>. Rien n’est supprimé : seule l’archive est demandée.',
    'Strava t’envoie un e-mail avec un lien. Cela peut prendre quelques heures.',
    'Télécharge le fichier .zip, reviens ici et importe-le <b>tel quel, sans le décompresser</b>.'],
    'Le fichier est lu sur ton téléphone ; il n’est envoyé nulle part. Une seule fois suffit.', false);
  const nextBtn = () => `<button type="button" class="ob-btn" id="ob-next" data-act="next"><span id="ob-nl">${T('Continuer')}</span><span aria-hidden="true">→</span></button>`;
  const segs = (list, sel, act, cls = '') => list.map((x) => `<button type="button" class="ob-seg ${cls}" aria-pressed="${Array.isArray(sel) ? sel.includes(x[0]) : sel === x[0]}" data-act="${act}" data-v="${x[0]}">${esc(x[1])}</button>`).join('');
  const opts = (list, sel, act) => list.map((x) => `<button type="button" class="ob-opt" role="radio" aria-checked="${sel === x[0]}" data-act="${act}" data-v="${x[0]}"><span>${esc(x[1])}</span><span class="d" aria-hidden="true"></span></button>`).join('');

  /* ---------- fonds animés ---------- */
  const lane = (r, extra = '') => `<path ${extra} d="M -100 -${r} H 100 A ${r} ${r} 0 0 1 100 ${r} H -100 A ${r} ${r} 0 0 1 -100 -${r} Z"`;
  const BG = {
    coeur: () => `<path class="ob-pouls" pathLength="100" d="M 0 160 H 120 L 135 160 L 148 92 L 162 228 L 176 120 L 188 160 H 260 L 272 160 L 285 104 L 298 212 L 311 132 L 322 160 H 390" fill="none" stroke="#B8300E" stroke-width="2" stroke-linejoin="round"/><path d="M 0 300 H 390" stroke="#C9C6BC"/>`,
    prenom: () => `<g class="ob-trk" fill="none">${[70, 84, 98, 112, 126].map((r) => lane(r) + ' stroke="#C9C6BC"/>').join('')}${lane(140)} stroke="#A9A69C"/><path d="M 60 -140 V -70" stroke="#111" stroke-width="1.5"/>${lane(77, 'class="ob-run" pathLength="1000"')} stroke="#B8300E" stroke-width="3" stroke-linecap="round" stroke-dasharray="34 966"/>${lane(119, 'class="ob-run slow" pathLength="1000"')} stroke="#111" stroke-width="2" stroke-linecap="round" stroke-dasharray="20 980" opacity=".55"/></g>`,
    montre: () => { let t = ''; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; t += `<path d="M ${(195 + 50 * Math.sin(a)).toFixed(1)} ${(190 - 50 * Math.cos(a)).toFixed(1)} L ${(195 + 56 * Math.sin(a)).toFixed(1)} ${(190 - 56 * Math.cos(a)).toFixed(1)}" stroke="#111" stroke-width="1.2"/>`; } return `<rect x="167" y="84" width="56" height="44" rx="6" fill="#E5E2D9" stroke="#A9A69C"/><rect x="167" y="252" width="56" height="44" rx="6" fill="#E5E2D9" stroke="#A9A69C"/><circle cx="195" cy="190" r="70" fill="#EFEDE6" stroke="#111" stroke-width="1.5"/><circle cx="195" cy="190" r="58" fill="none" stroke="#C9C6BC"/>${t}<circle class="ob-syncarc" pathLength="100" cx="195" cy="190" r="64" fill="none" stroke="#B8300E" stroke-width="3" stroke-linecap="round"/><g class="ob-sec"><path d="M 195 196 L 195 140" stroke="#111" stroke-width="1.5" stroke-linecap="round"/></g><circle cx="195" cy="190" r="3.5" fill="#111"/><rect x="265" y="182" width="6" height="16" rx="2" fill="#A9A69C"/><circle class="ob-bit" cx="195" cy="300" r="2.5" fill="#B8300E"/><circle class="ob-bit" cx="195" cy="300" r="2.5" fill="#111" style="animation-delay:-.6s"/><circle class="ob-bit" cx="195" cy="300" r="2.5" fill="#111" style="animation-delay:-1.2s"/>`; },
    profil: () => { let t = ''; for (let i = 0; i < 146; i++) { const big = i % 5 === 0; t += `<path d="M ${big ? 373 : 381} ${i * 8} H 390" stroke="${big ? '#111' : '#A9A69C'}"/>`; } return `<path d="M 373 0 V 844" stroke="#C9C6BC"/><g class="ob-toise">${t}</g><path d="M 352 420 H 390" stroke="#B8300E" stroke-width="2"/><path d="M 352 414 L 360 420 L 352 426 Z" fill="#B8300E"/>`; },
    moteur: () => [0, 1, 2, 3].map((i) => `<g class="${i === 1 || i === 2 ? 'ob-ph2' : ''}" transform="translate(${90 + i * 70} 118)"><path d="M -24 -10 V 120 M 24 -10 V 120" stroke="#A9A69C" stroke-width="1.5" fill="none"/><path d="M -30 -10 H 30" stroke="#C9C6BC" fill="none"/><g class="ob-pist"><rect x="-21" y="6" width="42" height="34" rx="3" fill="#E5E2D9" stroke="#111" stroke-width="1.2"/><path d="M -21 14 H 21 M -21 19 H 21" stroke="#A9A69C" fill="none"/><rect class="ob-rod" x="-4" y="28" width="8" height="98" rx="4" fill="none" stroke="#111" stroke-width="1.2"/><circle cx="0" cy="28" r="3.5" fill="#111"/></g><g transform="translate(0 144)"><g class="ob-crank"><circle r="28" fill="none" stroke="#C9C6BC"/><path d="M 0 0 L 0 -18" stroke="#111" stroke-width="1.2"/><circle cy="-18" r="5" fill="#B8300E"/><circle r="3" fill="#111"/></g></g></g>`).join('') + '<path d="M 40 314 H 350" stroke="#111"/>',
    exp: () => { const P = [30, 36, 42, 28, 40, 48, 54, 34, 50, 58, 64, 38, 56, 66, 74, 44, 62, 72, 80, 46, 68, 78, 88, 40, 30, 96]; let b = ''; for (let k = 0; k < 2; k++) P.forEach((h, i) => { const hh = h * 0.72; b += `<rect class="ob-barv" x="${k * 468 + i * 18 + 6}" y="${182 - hh}" width="12" height="${hh}" fill="${i === 25 ? '#B8300E' : '#DAD7CD'}" style="animation-delay:-${((i * 0.37) % 3.2).toFixed(2)}s"/>`; }); return `<g class="ob-weeks">${b}</g><path d="M 0 182 H 390" stroke="#111"/>`; },
    refs: () => { let t = ''; for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, big = i % 5 === 0, r1 = big ? 112 : 120; t += `<path d="M ${(300 + r1 * Math.sin(a)).toFixed(1)} ${(150 - r1 * Math.cos(a)).toFixed(1)} L ${(300 + 128 * Math.sin(a)).toFixed(1)} ${(150 - 128 * Math.cos(a)).toFixed(1)}" stroke="${big ? '#111' : '#C9C6BC'}" stroke-width="${big ? 1.5 : 1}"/>`; } return `<circle cx="300" cy="150" r="128" fill="none" stroke="#C9C6BC"/>${t}<g class="ob-hand lap"><path d="M 300 150 L 300 70" stroke="#A9A69C" stroke-width="2" stroke-linecap="round"/></g><g class="ob-hand"><path d="M 300 172 L 300 30" stroke="#B8300E" stroke-width="2" stroke-linecap="round"/><circle cx="300" cy="150" r="5" fill="#B8300E"/></g><rect x="290" y="0" width="20" height="10" fill="#111"/>`; },
    sante: () => { let d = 'M 0 150'; for (let k = 0; k < 5; k++) { const x = k * 130; d += ` H ${x + 40} Q ${x + 47} 142 ${x + 55} 150 H ${x + 62} L ${x + 66} 156 L ${x + 71} 108 L ${x + 76} 164 L ${x + 81} 150 H ${x + 98} Q ${x + 109} 136 ${x + 120} 150 H ${x + 130}`; } return `<path d="M 0 150 H 390" stroke="#DAD7CD"/><g class="ob-ecg"><path d="${d}" stroke="#A9A69C" stroke-width="1.5" stroke-linejoin="round" fill="none"/></g><circle class="ob-blip" cx="352" cy="108" r="5" fill="#B8300E"/>`; },
    strava: () => { let c = ''; const lv = ['#E5E2D9', '#DAD7CD', '#C9C6BC', '#A9A69C', '#5E5E5A', '#111']; for (let x = 0; x < 24; x++) for (let y = 0; y < 7; y++) { const r = Math.sin((x * 7 + y) * 12.9898) * 43758.5453, f = r - Math.floor(r); const k = Math.min(5, Math.floor(f * f * 6 + x / 12)); c += `<rect class="ob-cell" x="${15 + x * 15}" y="${114 + y * 15}" width="12" height="12" rx="2" fill="${f > 0.97 ? '#B8300E' : lv[k]}" style="animation-delay:${(x * 0.05 + y * 0.012).toFixed(2)}s"/>`; } return c + '<rect class="ob-scan" x="9" y="108" width="24" height="111" rx="3" fill="none" stroke="#B8300E" stroke-width="1.5"/>'; },
    goal: () => `<path d="M 30 310 C 120 310, 70 220, 185 222 S 300 160, 340 140" fill="none" stroke="#C9C6BC" stroke-width="2" stroke-dasharray="4 6"/><path class="ob-route" pathLength="1000" d="M 30 310 C 120 310, 70 220, 185 222 S 300 160, 340 140" fill="none" stroke="#B8300E" stroke-width="3" stroke-linecap="round"/><circle cx="30" cy="310" r="5" fill="#111"/><path d="M 340 140 V 96" stroke="#111" stroke-width="1.5"/><path class="ob-flag" d="M 340 96 L 372 106 L 340 116 Z" fill="#B8300E"/>`,
    goaldet: () => { let c = ''; for (let r = 0; r < 3; r++) for (let d = 0; d < 7; d++) { const hit = r === 1 && d === 6; c += `<rect x="${60 + d * 40}" y="${104 + r * 26}" width="30" height="18" rx="3" fill="${hit ? '#111' : '#E5E2D9'}"/>`; } return c + '<circle class="ob-ringp" cx="315" cy="139" r="60" fill="none" stroke="#B8300E" stroke-width="1.5"/><circle cx="315" cy="139" r="15" fill="none" stroke="#B8300E" stroke-width="2"/>'; },
    volplan: () => BG.volume(),
    dispo: () => DAYS_().map(([, d]) => d).map((d, i) => `<rect class="ob-barv" x="${52 + i * 44}" y="${110 + [40, 10, 52, 22, 70, 0, 30][i]}" width="24" height="${90 - [40, 10, 52, 22, 70, 0, 30][i]}" fill="${i === 5 ? '#B8300E' : '#C9C6BC'}" style="animation-delay:-${(i * 0.4).toFixed(1)}s"/><text x="${64 + i * 44}" y="218" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="11" fill="#5E5E5A">${d}</text>`).join('') + '<path d="M 40 200 H 350" stroke="#111"/>',
    cross: () => { const wheel = (cx) => `<g transform="translate(${cx} 186)"><circle r="52" fill="none" stroke="#111" stroke-width="2"/><circle r="46" fill="none" stroke="#C9C6BC"/><g class="ob-wheel">${[0, 30, 60, 90, 120, 150].map((a) => `<path d="M ${(-46 * Math.cos(a * Math.PI / 180)).toFixed(1)} ${(-46 * Math.sin(a * Math.PI / 180)).toFixed(1)} L ${(46 * Math.cos(a * Math.PI / 180)).toFixed(1)} ${(46 * Math.sin(a * Math.PI / 180)).toFixed(1)}" stroke="#A9A69C"/>`).join('')}<circle r="46" fill="none" stroke="transparent"/></g><circle r="4" fill="#111"/></g>`; return '<g transform="translate(0 22)">' + wheel(98) + wheel(292) + '<path d="M 98 186 L 160 118 L 250 118 L 292 186 M 160 118 L 195 186 L 250 118 M 195 186 L 98 186 M 160 118 L 150 96 M 140 96 H 166 M 250 118 L 256 100 L 276 100" fill="none" stroke="#111" stroke-width="2.5" stroke-linejoin="round"/><g transform="translate(195 186)"><g class="ob-wheel"><path d="M 0 0 L 0 -16 M 0 0 L 0 16" stroke="#B8300E" stroke-width="3"/><circle r="16" fill="none" stroke="transparent"/></g><circle r="6" fill="#B8300E"/></g><path d="M 20 246 H 370" stroke="#111"/></g>'; },
    langue: () => { let m = ''; for (let i = 0; i < 6; i++) m += `<ellipse cx="300" cy="170" rx="0" ry="120" fill="none" stroke="#C9C6BC"><animate attributeName="rx" values="120;0;120" dur="${(9 * (window.TempoSpeed || 1)).toFixed(1)}s" begin="-${(i * 1.5).toFixed(1)}s" repeatCount="indefinite"/></ellipse>`; return `<circle cx="300" cy="170" r="120" fill="none" stroke="#111" stroke-width="1.5"/>${m}${[-60, 0, 60].map((y) => `<ellipse cx="300" cy="${170 + y}" rx="${Math.round(Math.sqrt(120 * 120 - y * y))}" ry="${Math.round(Math.sqrt(120 * 120 - y * y) * 0.18)}" fill="none" stroke="#C9C6BC"/>`).join('')}<g class="ob-orbit2"><circle cx="300" cy="30" r="5" fill="#B8300E"/></g>`; },
    volume: () => { let b = ''; for (let i = 0; i < 22; i++) { const h = 20 + ((i * 37) % 60); b += `<rect class="ob-barv" x="${14 + i * 17}" y="${210 - h}" width="11" height="${h}" fill="${i === 21 ? '#B8300E' : '#DAD7CD'}" style="animation-delay:-${((i * 0.29) % 3).toFixed(2)}s"/>`; } return b + '<path d="M 0 210 H 390" stroke="#111"/>'; },
    recap: () => ''
  };

  /* ---------- écrans : partie fixe (titre) + corps (re-rendu sur clic) ---------- */
  const TOP = {
    langue: () => `<h1 class="ob-h1 xl" style="margin-top:250px">Bonjour.<br>Hello.<br>Olá.</h1>`,
    prenom: () => `<h1 class="ob-h1 xl" style="margin-top:46px">${T('Apprenons<br>à nous<br>connaître.', 't_prenom')}</h1>`,
    volume: () => `<h1 class="ob-h1" style="margin-top:236px">${T('Ton volume<br>actuel.', 't_volume')}</h1>`,
    montre: () => `<h1 class="ob-h1" style="margin-top:276px">${T('Ta montre.', 't_montre')}</h1>`,
    strava: () => `<h1 class="ob-h1" style="margin-top:150px">${T('Ton Strava.', 't_strava')}</h1><p class="ob-lead">C’est ton historique Strava qui permet à Tempo de connaître tes vraies capacités. Plus il y a de données, plus ton plan sera précis.</p>`,
    profil: () => `<h1 class="ob-h1 m" style="margin-top:26px">${esc(O.prenom.trim() || 'Toi')},<br>${T('parle-moi<br>de toi.', 't_profil')}</h1>`,
    moteur: () => `<h1 class="ob-h1 xl" style="margin-top:228px">${T('Ton moteur.', 't_moteur')}</h1>`,
    coeur: () => `<h1 class="ob-h1 xl" style="margin-top:228px">Ton cœur.</h1>`,
    exp: () => `<h1 class="ob-h1" style="margin-top:92px">${T('Ton<br>expérience.', 't_exp')}</h1>`,
    refs: () => `<h1 class="ob-h1" style="margin-top:58px">${T('Tes<br>références.', 't_refs')}</h1>`,
    sante: () => `<h1 class="ob-h1" style="margin-top:76px">${T('Ta<br>santé.', 't_sante')}</h1>`,
    goal: () => `<h1 class="ob-h1" style="margin-top:236px">Ton objectif.</h1>`,
    goaldet: () => `<h1 class="ob-h1 m" style="margin-top:104px">${O.g.type === 'course' ? 'Ta course.' : 'Ta distance.'}</h1>`,
    dispo: () => `<h1 class="ob-h1" style="margin-top:128px">Ton temps.</h1>`,
    volplan: () => `<h1 class="ob-h1" style="margin-top:128px">Jusqu’où monter.</h1>`,
    cross: () => `<h1 class="ob-h1" style="margin-top:196px">Ton à-côté.</h1>`,
    recap: () => ''
  };
  const BODY = {
    langue: () => `<div class="ob-radio ob-langs" role="radiogroup" aria-label="Langue · Language · Língua" style="margin-top:30px">${LANGS.map(([k, n, h]) => `<button type="button" class="ob-opt" role="radio" aria-checked="${O.lang === k}" data-act="lang" data-v="${k}" lang="${k}"><span><b class="ob-lang-n">${n}</b><span class="ob-mono">${h}</span></span><span class="d" aria-hidden="true"></span></button>`).join('')}</div><div class="ob-sp"></div>${nextBtn()}`,
    volume: () => {
      // proposition de Tempo = moyenne des 8 dernières semaines de séances (montre et Strava réunies) ; la personne garde la main
      const P = O.kmvProp, tempo = P != null && !O.ed.kmv, rep = O.cur === 'rep';
      const v = tempo ? P : O.kmv === null ? (P != null ? P : 30) : O.kmv;
      const choix = P != null ? `<div class="ob-grid" role="group" aria-label="Volume actuel" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:12px">${segs([['tempo', 'Proposé par Tempo'], ['moi', 'Mon volume']], tempo ? 'tempo' : 'moi', 'kmvc')}</div>` : '';
      // pause (vacances, blessure) : le volume habituel d'avant, réduit selon la durée de l'arrêt (core/volactuel.ts)
      const V = O.kmvVol, sem = (j) => Math.round(j / 7), pl = (n, m) => n + ' ' + m + (n > 1 ? 's' : '');
      const lis = !V ? [`Tes 8 dernières semaines de séances (montre et Strava) : ${P} km par semaine en moyenne.`]
        : V.pause && V.enCours ? [`Avant ta pause, tu courais ${V.habituel} km par semaine.`, `Pas de course depuis ${pl(sem(V.pause), 'semaine')} : la forme baisse dès 2 à 4 semaines d’arrêt.`, `Tempo propose de repartir à ${V.depart} km, ${Math.round(V.facteur * 100)} % de ton volume habituel, puis de remonter.`]
        : V.pause ? [`Avant ta pause de ${pl(sem(V.pause), 'semaine')}, tu courais ${V.habituel} km par semaine.`, V.depuis != null && V.facteur < 1 ? `Tu as repris il y a ${V.depuis ? pl(V.depuis, 'semaine') : 'moins d’une semaine'} : Tempo propose ${V.depart} km, en remontant vers ton volume habituel.` : `Depuis ta reprise : ${V.depart} km par semaine.`]
        : V.vides ? [`Tes 8 dernières semaines de séances (montre et Strava) : ${V.moy8} km par semaine en moyenne.`, `${pl(V.vides, 'semaine')} sans course mise${V.vides > 1 ? 's' : ''} de côté (vacances, maladie) : ${V.habituel} km les semaines où tu as couru.`]
        : [`Tes 8 dernières semaines de séances (montre et Strava) : ${V.moy8} km par semaine en moyenne.`];
      const vu = P != null ? `<div class="ob-est"><span class="ob-mono">Ce que Tempo voit</span><ul class="ob-adapt">${lis.map((t) => `<li><span>${esc(t)}</span></li>`).join('')}</ul></div>`
        : '<p class="ob-mono ink" style="margin:6px 0 0">Pas assez de séances pour proposer un volume : indique-le, ou laisse Tempo estimer.</p>';
      return `${vu}<span class="ob-lab" id="l-vol" style="margin-top:12px">${rep ? 'Kilomètres par semaine avant ta pause' : 'Kilomètres par semaine, en moyenne sur les 4 à 8 dernières semaines'}</span>
      ${choix}
      <div class="ob-vol${O.kmUnknown && !tempo ? ' off' : ''}"><span class="ob-vol-n" id="ob-vol-n" aria-live="polite">${O.kmUnknown && !tempo ? '?' : v}</span><span class="ob-unit">km<br>par semaine</span></div>
      ${tempo ? '' : `<input type="range" class="ob-range" id="ob-vol" min="0" max="250" step="1" value="${v}" data-in="kmv" aria-labelledby="l-vol" ${O.kmUnknown ? 'disabled' : ''}>
      <div class="ob-vol-scale ob-mono"><span>0</span><span>50</span><span>100</span><span>150</span><span>200</span><span>250</span></div>`}
      <span class="ob-msg" id="ob-m-vol" aria-live="polite"></span>
      ${tempo ? '<span class="ob-msg"><span>C’est toi qui choisis : touche « Mon volume » pour le changer.</span></span>' : `<div class="ob-grid" style="grid-template-columns:1fr;margin-top:6px">${segs([['unk', 'Je ne sais pas, Tempo estimera']], O.kmUnknown ? 'unk' : null, 'kmunk')}</div>`}
      <div class="ob-sp"></div>${nextBtn()}`;
    },
    prenom: () => `<div class="ob-f" style="margin-top:56px"><input class="ob-inp big" id="ob-prenom" aria-label="Ton prénom" type="text" autocomplete="given-name" placeholder="${T('Prénom', 'p_prenom')}" value="${esc(O.prenom)}" data-in="prenom"></div><button type="button" class="ob-deb" data-mode="simplifie" aria-pressed="${localStorage.getItem('tempo-version') === 'simplifie'}"><span>Mode simplifié : tout, en plus clair</span></button><button type="button" class="ob-deb" data-debutant>Je n’ai jamais couru : mode débutant</button><div class="ob-sp"></div>${nextBtn()}`,
    montre: () => {
      const w = !!NOMS[O.brand] && ouverte(), nm = NOMS[O.brand];
      return `<span class="ob-mono" id="l-montre" style="margin-top:14px;border-bottom:1px solid #111;padding-bottom:4px">Elle peut remplir une partie de ton profil</span>
      <div class="ob-radio" role="radiogroup" aria-labelledby="l-montre">${opts([['garmin', 'Garmin'], ['coros', 'COROS'], ['polar', 'Polar'], ['suunto', 'Suunto'], ['none', 'Je n’ai pas de montre']], O.brand, 'brand')}</div>
      ${w ? `<label class="ob-consent"><input type="checkbox" data-in="consent" ${O.consent ? 'checked' : ''}><span>J’accepte que Tempo importe mes données ${nm} : profil, séances, fréquence cardiaque et sommeil. Révocable à tout moment.</span></label>` : ''}
      ${O.brand === 'garmin' ? `${NOTE_GARMIN()}<div class="ob-f" style="margin-top:12px"><label class="ob-lab" for="ob-gkey">Ta clé Garmin personnelle</label><input class="ob-inp" id="ob-gkey" type="password" autocomplete="off" spellcheck="false" data-in="gkey" value="${esc(O.gkey || '')}" placeholder="Colle ta clé ici"></div>` : ''}
      ${O.brand === 'coros' ? NOTE_COROS() : ''}
      ${parPage() ? `${w ? NOTE_PAGE(nm) : MT ? `<p class="ob-msg ink" style="margin-top:12px"><span>La connexion directe à ${nm} n’est pas encore ouverte.</span> <span>En attendant, ajoute tes séances par fichiers, ou par ton archive Strava à l’étape suivante.</span></p>` : ''}${FICHIERS()}` : ''}
      <p class="ob-msg bad" id="ob-m-montre" aria-live="polite">${esc(O.watchErr || '')}</p>
      ${O.connecting ? `<div class="ob-imp"><span class="ob-mono ink" id="ob-wt">${esc(O.watchMsg || 'Connexion…')}</span><div class="ob-bar"><i id="ob-wp" style="width:${O.watchPct || 0}%"></i></div></div>` : ''}
      <div class="ob-sp"></div>${nextBtn()}`;
    },
    strava: () => {
      const st = O.stravaState;
      if (st === 'importing') return `<div class="ob-imp"><span class="ob-mono ink">Analyse de ton archive…</span><div class="ob-bar"><i id="ob-ip" style="width:${O.stravaPct}%"></i></div><span class="ob-mono" id="ob-it">${O.stravaPct} %</span></div><div class="ob-sp"></div>${nextBtn()}`;
      if (st === 'done') return `<div class="ob-res"><span class="ob-mono">Archive importée</span><b>${nStrava() ? nStrava() + ' sortie' + (nStrava() > 1 ? 's' : '') + ' de course' : 'Archive lue'}</b><ul><li>Tes allures réelles, séance par séance</li><li>Ton volume et ta régularité</li><li>Tes courses et tes meilleurs efforts</li></ul>${O.sv && Object.keys(O.sv).length ? `<p class="ob-mono ink" style="margin:10px 0 0">Strava a remplacé ${Object.keys(O.sv).length} donnée${Object.keys(O.sv).length > 1 ? 's' : ''} venue${Object.keys(O.sv).length > 1 ? 's' : ''} de ta montre ou de tes réponses. Aux étapes suivantes, tu pourras garder Strava ou revenir à chacune.</p>` : ''}</div><div class="ob-sp"></div>${nextBtn()}`;
      return `${NOTE_STRAVA()}
      <label class="ob-btn ghost" style="margin-top:16px;cursor:pointer"><span>Importer mon archive (.zip)</span><span aria-hidden="true">↑</span><input type="file" accept=".zip,application/zip" data-in="zip" class="sr"></label>
      ${O.stravaErr ? `<p class="ob-msg bad" role="alert">${esc(O.stravaErr)}</p>` : ''}
      <div class="ob-radio" role="radiogroup" aria-label="Autres choix" style="margin-top:4px;border-top:1px solid var(--line)">${opts([['later', 'Je l’importerai plus tard'], ['none', 'Je n’ai pas Strava']], st, 'strava')}</div>
      <div class="ob-sp"></div>${nextBtn()}`;
    },
    profil: () => {
      const W = (k) => `<span class="w" data-w="${k}"${O.fromWatch && !O.ed[k] ? '' : ' hidden'}> · montre</span>`;
      return `${O.fromWatch ? '<p class="ob-mono ink" style="margin:10px 0 0">Importé de ta montre. Vérifie, corrige si besoin.</p>' : ''}
      <div class="ob-stack" style="margin-top:22px;gap:18px">
        <div class="ob-f" style="gap:4px"><span class="ob-lab" id="l-naiss">Date de naissance${W('naiss')}</span>
          <div role="group" aria-labelledby="l-naiss" style="display:flex;align-items:baseline;gap:8px">
            <input class="ob-inp" style="width:46px" inputmode="numeric" placeholder="JJ" aria-label="Jour" value="${esc(O.jj)}" data-in="jj" data-g="date">
            <span style="color:#A9A69C;font-size:1.375rem">/</span>
            <input class="ob-inp" style="width:52px" inputmode="numeric" placeholder="MM" aria-label="Mois" value="${esc(O.mm)}" data-in="mm" data-g="date">
            <span style="color:#A9A69C;font-size:1.375rem">/</span>
            <input class="ob-inp" style="width:84px" inputmode="numeric" placeholder="AAAA" aria-label="Année" value="${esc(O.aaaa)}" data-in="aaaa" data-g="date">
            <span class="ob-mono ink" id="ob-age" style="margin-left:auto"></span>
          </div>
          <span class="ob-msg" id="ob-m-date" aria-live="polite"></span></div>
        <div class="ob-f"><span class="ob-lab" id="l-sexe">Sexe${W('sexe')}</span><div class="ob-grid" role="group" aria-labelledby="l-sexe" style="grid-template-columns:repeat(3,minmax(0,1fr))">${segs([['f', 'Femme'], ['h', 'Homme'], ['n', 'Ne pas dire']], O.sexe, 'sexe')}</div></div>
        <div class="ob-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:16px">
          <div class="ob-f" style="gap:2px"><label class="ob-lab" for="ob-taille">Taille${W('taille')}</label><div style="display:flex;align-items:baseline;gap:6px"><input class="ob-inp" style="width:76px" id="ob-taille" inputmode="numeric" placeholder="175" value="${esc(O.taille)}" data-in="taille"><span class="ob-unit">cm</span></div></div>
          <div class="ob-f" style="gap:2px"><label class="ob-lab" for="ob-poids">Poids${W('poids')}<span data-nw="poids"${O.fromWatch && !O.ed.poids ? ' hidden' : ''}> · facultatif</span></label><div style="display:flex;align-items:baseline;gap:6px"><input class="ob-inp" style="width:76px" id="ob-poids" inputmode="decimal" placeholder="68" value="${esc(O.poids)}" data-in="poids"><span class="ob-unit">kg</span></div></div>
        </div>
        <span class="ob-msg" id="ob-m-corps" style="margin-top:-10px" aria-live="polite"></span>
      </div><div class="ob-sp"></div>${nextBtn()}`;
    },
    coeur: () => {
      const W = fcMontre(), e = fcEval();
      const src = { 'mesurée': 'la 2e plus haute de tes sorties, sur 24 mois', 'montre': 'le réglage de ta montre', 'estimée': 'formule d’âge : ta montre n’a rien d’assez fiable' }[W.max.src] || '';
      return `<div class="ob-stack" style="margin-top:18px;gap:16px">
        <div class="ob-est"><span class="ob-mono">${O.fromWatch || SDONE() ? 'Ce que Tempo trouve' : 'Sans montre, Tempo estime'}</span><ul class="ob-adapt">
          <li><span><span>FC max : ${W.max.bpm ? W.max.bpm + ' bpm' : '—'}</span>${src ? ` <span>(${src}).</span>` : ''}</span></li>
          <li><span><span>FC de repos : ${W.repos ? W.repos + ' bpm' : '—'}</span>${W.repos ? ' <span>(médiane de ta montre, 7 derniers jours).</span>' : ' <span>(pas sur ta montre).</span>'}</span></li>
        </ul></div>
        <div class="ob-f"><span class="ob-lab" id="l-fc">Pour tes zones et ton plan</span>
          <div class="ob-grid" role="group" aria-labelledby="l-fc" style="grid-template-columns:repeat(2,minmax(0,1fr))">${segs([['montre', O.fromWatch || SDONE() ? 'Garder ces valeurs' : 'Garder l’estimation'], ['moi', 'Saisir les miennes']], O.fc, 'fc')}</div></div>
        ${O.fc === 'moi' ? `<div class="ob-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
            <label class="ob-f"><span class="ob-lab">FC max (bpm)</span><input class="ob-inp" inputmode="numeric" data-in="fcmax" value="${esc(O.fcMax || '')}" placeholder="${W.max.bpm || 190}"></label>
            <label class="ob-f"><span class="ob-lab">FC de repos (bpm)</span><input class="ob-inp" inputmode="numeric" data-in="fcrepos" value="${esc(O.fcRepos || '')}" placeholder="${W.repos || 55}"></label></div>
          <span class="ob-msg${e.bad ? ' bad' : ''}" id="ob-m-fc" aria-live="polite">${e.m}</span>` : ''}
        <span class="ob-msg"><span>Un test d’effort ou une valeur que tu connais passe avant la montre.</span> <span>Tes seuils SV1 et SV2 se saisissent ensuite dans Progrès › Allures.</span></span>
      </div><div class="ob-sp"></div>${nextBtn()}`;
    },
    moteur: () => `${svCard('moteur')}${O.fromWatch || SDONE() ? '<p class="ob-mono ink" style="margin:8px 0 0">' + NOTEW[step] + '</p>' : ''}<div class="ob-stack" style="margin-top:18px;gap:18px">
        <div class="ob-f"><span class="ob-lab" id="l-sports">Tes autres sports · plusieurs choix</span><div class="ob-wrap" role="group" aria-labelledby="l-sports">${segs(SPORTS, O.sports, 'sport', 'chip')}</div></div>
        <div class="ob-f"><span class="ob-lab" id="l-heures">Heures de sport par semaine · course comprise</span><div class="ob-grid" role="group" aria-labelledby="l-heures" style="grid-template-columns:repeat(5,minmax(0,1fr))">${segs(HOURS, O.h, 'hours')}</div></div>
      </div><div class="ob-sp"></div>${nextBtn()}`,
    exp: () => {
      const more = O.cur && O.cur !== 'jamais';
      return `${svCard('exp')}${O.fromWatch || SDONE() ? '<p class="ob-mono ink" style="margin:8px 0 0">' + NOTEW[step] + '</p>' : ''}<div class="ob-stack" style="margin-top:16px;gap:12px">
        <div class="ob-f"><span class="ob-lab" id="l-cur">Tu cours en ce moment ?</span><div class="ob-grid" role="group" aria-labelledby="l-cur" style="grid-template-columns:repeat(2,minmax(0,1fr))">${segs(CUR, O.cur, 'cur')}</div></div>
        ${more ? `<div class="ob-f"><span class="ob-lab" id="l-dur">${O.cur === 'rep' ? 'Combien de temps as-tu couru avant ta pause ?' : 'Depuis combien de temps ?'}</span><div class="ob-grid" role="group" aria-labelledby="l-dur" style="grid-template-columns:repeat(4,minmax(0,1fr))">${segs(DUR, O.dur, 'dur')}</div></div>` : ''}
      </div><div class="ob-sp"></div>${nextBtn()}`;
    },
    refs: () => `${svCard('refs')}<div class="ob-f" style="margin-top:14px"><span class="ob-lab" id="l-since">Depuis ces temps, tu t’entraînes…</span><div class="ob-grid" role="group" aria-labelledby="l-since" style="grid-template-columns:repeat(3,minmax(0,1fr))">${segs([['moins', 'Moins'], ['autant', 'Autant'], ['plus', 'Plus']], O.since, 'since')}</div><span class="ob-mono" style="margin-top:4px">${O.fromWatch || SDONE() ? 'Tes séances le diront aussi : Tempo compare ton cardio d’alors et d’aujourd’hui.' : 'Sans montre, Tempo garde tes temps tels quels et réajuste après 2 à 3 semaines.'}</span></div><p class="ob-mono ink" style="margin:8px 0 0">Tempo part de ton meilleur temps, puis regarde comment ton entraînement a évolué depuis.</p>${O.fromWatch || SDONE() ? '<p class="ob-mono ink" style="margin:8px 0 0">' + NOTEW[step] + '</p>' : ''}<div class="ob-ref-h" style="margin-top:16px"><span class="ob-mono">Distance</span><span class="ob-mono">Meilleur temps</span><span class="ob-mono">Mois/année</span></div>
      <div>${REFS.map((d) => { const v = O.refs[d[0]]; return `<div class="ob-ref"><div class="ob-ref-r">${d[0] === 'autre' ? `<span style="display:flex;align-items:baseline;gap:6px"><span class="ob-ref-n">Autre</span><input class="ob-inp s" style="width:52px;font-size:1.0625rem" inputmode="decimal" placeholder="21,1" aria-label="Autre distance en km" value="${esc(v.dist)}" data-in="dist" data-k="autre"><span class="ob-unit" style="font-size:0.875rem">km</span></span>` : `<span class="ob-ref-n">${d[1]}</span>`}<input class="ob-inp s" style="width:112px" inputmode="numeric" placeholder="${d[5]}" aria-label="Meilleur temps ${d[1]}" value="${esc(v.time)}" data-in="time" data-k="${d[0]}"><input class="ob-inp s" style="width:84px" inputmode="numeric" placeholder="11/2025" aria-label="Mois et année ${d[1]}" value="${esc(v.month && v.year ? String(v.month).padStart(2, '0') + '/' + v.year : v.year)}" data-in="year" data-k="${d[0]}"></div>${d[0] === 'autre' ? `<div style="display:flex;align-items:baseline;gap:6px;padding-bottom:4px"><label class="ob-lab" for="ob-dplus">Dénivelé positif · trail</label><input class="ob-inp s" id="ob-dplus" style="width:64px;font-size:1.0625rem" inputmode="numeric" placeholder="0" value="${esc(v.dplus)}" data-in="dplus" data-k="autre"><span class="ob-unit" style="font-size:0.875rem">m D+</span></div>` : ''}<span class="ob-msg bad" role="alert" data-err="${d[0]}" style="display:block;padding-bottom:4px"></span><span class="ob-msg" data-info="${d[0]}" style="display:block;padding-bottom:4px"></span></div>`; }).join('')}</div>
      <div class="ob-sp"></div>${nextBtn()}`,
    sante: () => `<span class="ob-mono" style="margin-top:10px;border-bottom:1px solid #111;padding-bottom:4px">8 questions · oui ou non</span>
      <button type="button" class="ob-seg ob-rien" aria-pressed="${SANTE.every((q) => O.sante[q[0]] === 'non')}" data-act="santerien">Aucun de ces cas</button>
      <div>${SANTE.map((q) => `<div class="ob-q" role="group" aria-labelledby="q-${q[0]}"><span id="q-${q[0]}">${q[1]}</span><span class="yn"><button type="button" class="ob-seg" aria-pressed="${O.sante[q[0]] === 'oui'}" data-act="sante" data-k="${q[0]}" data-v="oui">Oui</button><button type="button" class="ob-seg" aria-pressed="${O.sante[q[0]] === 'non'}" data-act="sante" data-k="${q[0]}" data-v="non">Non</button></span></div>`).join('')}</div>
      <p class="ob-alert" id="ob-alert" role="status"></p><div class="ob-sp"></div>${nextBtn()}`,
    goal: () => `<span class="ob-mono" id="l-goal" style="margin-top:14px;border-bottom:1px solid #111;padding-bottom:4px">Ce que tu vises · c’est toi qui choisis</span><div class="ob-radio" role="radiogroup" aria-labelledby="l-goal">${opts(GTYPES, O.g.type, 'gtype')}</div><div class="ob-sp"></div>${nextBtn()}`,
    goaldet: () => {
      const g = O.g, other = g.dist === 'trail' || g.dist === 'autre';
      return `<div class="ob-stack" style="margin-top:18px;gap:16px">
        ${g.type === 'course' ? `<div class="ob-f"><label class="ob-lab" for="ob-gname">Nom de la course · facultatif</label><input class="ob-inp s" id="ob-gname" type="text" placeholder="20 km de Bruxelles" value="${esc(g.name)}" data-in="gname" style="width:100%"></div><div class="ob-f"><label class="ob-lab" for="ob-glieu">Lieu de la course</label><input class="ob-inp s" id="ob-glieu" type="text" placeholder="Ville" autocomplete="address-level2" value="${esc(g.lieu)}" data-in="glieu" style="width:100%"></div>` : ''}
        <div class="ob-f"><span class="ob-lab" id="l-gd">Distance</span><div class="ob-grid" role="group" aria-labelledby="l-gd" style="grid-template-columns:repeat(${g.type === 'course' ? 4 : 3},minmax(0,1fr))">${segs(g.type === 'course' ? GDIST : GDIST.slice(0, 6), g.dist, 'gdist')}</div>
          ${other ? `<div style="display:flex;align-items:baseline;gap:6px;flex-wrap:wrap"><input class="ob-inp s" style="width:70px" inputmode="decimal" placeholder="km" aria-label="Distance en km" value="${esc(g.km)}" data-in="gkm"><span class="ob-unit">km</span>${g.dist === 'trail' ? `<input class="ob-inp s" style="width:80px;margin-left:14px" inputmode="numeric" placeholder="D+" aria-label="Dénivelé positif en mètres" value="${esc(g.dplus)}" data-in="gdplus"><span class="ob-unit">m D+</span>` : ''}</div>` : ''}</div>
        ${g.type === 'course' ? `<div class="ob-f"><label class="ob-lab" for="ob-gdate">Date de la course</label><input class="ob-inp s" id="ob-gdate" type="date" value="${esc(g.date)}" data-in="gdate" style="width:100%"><span class="ob-msg" id="ob-m-gdate" aria-live="polite"></span><div class="ob-est ob-meteo" id="ob-meteo" aria-live="polite" hidden></div></div>` : ''}
        <div class="ob-f"><label class="ob-lab" for="ob-gtarget">Chrono visé · facultatif</label><input class="ob-inp" id="ob-gtarget" inputmode="numeric" placeholder="h:mm:ss" value="${esc(g.target)}" data-in="gtarget" style="width:150px"><span class="ob-msg" id="ob-m-gt" aria-live="polite"></span><div class="ob-est" id="ob-est" aria-live="polite" hidden></div></div>
        ${g.type === 'course' ? autresHTML() : ''}
      </div><div class="ob-sp"></div>${nextBtn()}`;
    },
    dispo: () => {
      const g = O.g;
      return `<div class="ob-stack" style="margin-top:18px;gap:16px">
        <div class="ob-f"><span class="ob-lab" id="l-ses">Séances de course par semaine · au total</span><div class="ob-grid" role="group" aria-labelledby="l-ses" style="grid-template-columns:repeat(6,minmax(0,1fr))">${segs([['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'], ['7', '7'], ...(g.bi === 'oui' ? [['8', '8'], ['9', '9'], ['10', '10'], ['11', '11'], ['12', '12'], ['14', '14']] : [])], g.sessions, 'gsess')}</div></div>
        <div class="ob-f"><span class="ob-lab" id="l-bi">Biquotidien · deux séances le même jour</span><div class="ob-grid" role="group" aria-labelledby="l-bi" style="grid-template-columns:repeat(2,minmax(0,1fr))">${segs([['non', 'Non'], ['oui', 'Oui']], g.bi, 'gbi')}</div>${g.bi === 'oui' ? `<span class="ob-lab" id="l-dbl">Jours doublés par semaine</span><div class="ob-grid" role="group" aria-labelledby="l-dbl" style="grid-template-columns:repeat(4,minmax(0,1fr))">${segs([['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'], ['7', '7']], g.doubles, 'gdbl')}</div>` : ''}</div>
        <div class="ob-f"><span class="ob-lab" id="l-days">Jours possibles · plusieurs choix</span><div class="ob-grid" role="group" aria-labelledby="l-days" style="grid-template-columns:repeat(7,minmax(0,1fr))">${segs(DAYS_(), g.days, 'gday')}</div>${g.autoDays ? '<span class="ob-msg">7 séances sans biquotidien : les 7 jours sont cochés.</span>' : ''}</div>
        <div class="ob-f"><span class="ob-lab" id="l-piste">Accès à une piste d’athlétisme</span><div class="ob-grid" role="group" aria-labelledby="l-piste" style="grid-template-columns:repeat(2,minmax(0,1fr))">${segs([['non', 'Non'], ['oui', 'Oui']], g.piste, 'gpiste')}</div>${g.piste === 'oui' ? `<span class="ob-lab" id="l-pday">Jour(s) de piste</span><div class="ob-grid" role="group" aria-labelledby="l-pday" style="grid-template-columns:repeat(7,minmax(0,1fr))">${segs(DAYS_(), g.pisteDays, 'gpday')}</div>` : ''}</div>
        <div class="ob-f"><span class="ob-lab" id="l-long">Sortie longue</span><div class="ob-grid" role="group" aria-labelledby="l-long" style="grid-template-columns:repeat(3,minmax(0,1fr))">${segs([['sa', 'Samedi'], ['di', 'Dimanche'], ['any', 'Peu importe']], g.long, 'glong')}</div></div>
        <div class="ob-f"><span class="ob-lab" id="l-dur">Durée max en semaine</span><div class="ob-grid" role="group" aria-labelledby="l-dur" style="grid-template-columns:repeat(4,minmax(0,1fr))">${segs([['30', '30 min'], ['45', '45 min'], ['60', '1 h'], ['90', '1 h 30']], g.dur, 'gdur')}</div></div>
        <div class="ob-f"><span class="ob-lab" id="l-durwe">Durée max le week-end (sortie longue)</span><div class="ob-grid" role="group" aria-labelledby="l-durwe" style="grid-template-columns:repeat(4,minmax(0,1fr))">${segs([['60', '1 h'], ['90', '1 h 30'], ['120', '2 h'], ['180', '3 h']], g.durWe, 'gdurwe')}</div></div>
        ${absHTML()}
        <span class="ob-msg" id="ob-m-dispo" aria-live="polite"></span>
      </div><div class="ob-sp"></div>${nextBtn()}`;
    },
    volplan: () => {
      const g = O.g, P = propVol(); if (!g.vol) g.vol = 'tempo';
      if (!P) return `<div class="ob-stack" style="margin-top:18px"><span class="ob-msg">Tempo n’a pas de proposition pour ce plan : il part de ton volume actuel.</span></div><div class="ob-sp"></div>${nextBtn()}`;
      const v = g.peakMoi || P.conseil;
      return `<div class="ob-stack" style="margin-top:18px;gap:16px">
        <div class="ob-est"><span class="ob-mono">Ce que Tempo voit</span><ul class="ob-adapt">
          ${P.vdot ? `<li><span>${P.cible ? `Ton objectif (${P.objectif || 'ta course'} au chrono visé, VDOT ${String(P.vdotBut).replace('.', ',')})` : `Ton objectif (${P.objectif || 'ta course'} à ton niveau, VDOT ${P.vdotEstime ? '≈ ' + Math.round(P.vdot) + ' (estimé)' : String(P.vdot).replace('.', ',')})`} : environ ${P.niveau} km par semaine au pic. C’est la base de la proposition.</span></li>` : ''}
          <li>${P.moyAn != null ? `<span>Pour repère, tes 12 derniers mois${P.semAn < 52 ? ` (${P.semAn} semaines de séances)` : ''} : ${P.moyAn} km par semaine en moyenne, jusqu’à ${P.hautAn} km sur 8 semaines.</span>` : `<span>Pas de séances sur les 12 derniers mois : Tempo part de ton volume actuel, ${P.kmNow} km par semaine.</span>`}</li>
          ${P.picMin && P.faisable ? `<li><span>Pour préparer ton ${P.objectif} avec tes séances, il faut au moins ${P.picMin} km par semaine au pic.</span></li>` : ''}${P.faisable === false ? `<li><span>Même au plus haut sans risque, ton ${P.objectif} n’est pas préparable dans ce délai : Tempo préparera une distance plus courte. Une course plus lointaine le permettrait.</span></li>` : ''}
          <li><span>Avec tes ${g.sessions} séances et ton temps, ton plan peut monter jusqu’à ${P.secu} km par semaine sans risque.</span>${P.secu < P.niveau ? ' <span>Pour aller plus haut : une sortie de plus ou plus de temps en semaine.</span>' : ''}</li>
        </ul></div>
        <div class="ob-f"><span class="ob-lab" id="l-pv">Volume au plus haut de ton plan</span>
          <div class="ob-grid" role="group" aria-labelledby="l-pv" style="grid-template-columns:repeat(2,minmax(0,1fr))">${segs([['tempo', 'Proposé par Tempo'], ['moi', 'Mon volume']], g.vol, 'gvol')}</div></div>
        ${g.vol === 'moi' ? `<div class="ob-vol"><span class="ob-vol-n" id="ob-pv-n" aria-live="polite">${v}</span><span class="ob-unit">km<br>par semaine</span></div>
          <input type="range" class="ob-range" id="ob-pv" min="15" max="250" step="1" value="${v}" data-in="gpeak" aria-labelledby="l-pv">
          <span class="ob-msg" id="ob-m-pv" aria-live="polite">${pvMsg(v, P)}</span>`
        : `<div class="ob-vol"><span class="ob-vol-n">${P.conseil}</span><span class="ob-unit">km<br>par semaine</span></div>
          <span class="ob-msg"><span>Fourchette conseillée : ${P.bas} à ${P.haut} km par semaine.</span> <span>Le plan y monte par paliers, avec une semaine plus légère toutes les 4 semaines.</span></span>`}
        <span class="ob-msg"><span>C’est toi qui choisis : Tempo propose d’après ton objectif, sans plafond pour ton choix.</span></span>
      </div><div class="ob-sp"></div>${nextBtn()}`;
    },
    cross: () => {
      const g = O.g, max = Math.max(0, (+g.sessions || 0) - 2);
      return `<div class="ob-stack" style="margin-top:18px;gap:16px">
        <div class="ob-f"><span class="ob-lab" id="l-cx">Remplacer des footings par un autre sport ?</span><div class="ob-grid" role="group" aria-labelledby="l-cx" style="grid-template-columns:repeat(2,minmax(0,1fr))">${segs([['non', 'Non'], ['oui', 'Oui']], g.cx, 'gcx')}</div></div>
        ${g.cx === 'oui' ? `<div class="ob-f"><span class="ob-lab" id="l-cxs">Par quoi · plusieurs choix</span><div class="ob-wrap" role="group" aria-labelledby="l-cxs">${segs(CX, g.cxSports, 'gcxs', 'chip')}</div></div>
        <div class="ob-f"><span class="ob-lab" id="l-cxn">Footings remplacés par semaine · sur ${g.sessions} séances</span><div class="ob-grid" role="group" aria-labelledby="l-cxn" style="grid-template-columns:repeat(3,minmax(0,1fr))">${segs([['1', '1'], ['2', '2'], ['3', '3']], g.cxN, 'gcxn')}</div></div>
        <div class="ob-est"><span class="ob-mono">Comment Tempo remplace</span><ul class="ob-adapt"><li>Seulement des footings faciles : jamais ta séance de qualité ni ta sortie longue.</li><li>Durée convertie pour un effort équivalent, pilotée à la fréquence cardiaque.</li><li>Tu peux échanger au jour le jour : course ↔ ${g.cxSports.includes('ht') ? 'home trainer' : 'autre sport'}.</li></ul></div>` : ''}
        <span class="ob-msg" id="ob-m-cx" aria-live="polite"></span>
      </div><div class="ob-sp"></div>${nextBtn()}`;
    },
    recap: () => {
      const done = CORE.map(([k]) => DONE[k]());
      const n = done.filter(Boolean).length, basic = n < CORE.length;
      const pe = profilEval(), rv = refsEval();
      const vals = {
        profil: [pe.date.ok ? pe.date.age + ' ans' : '', pe.tOk ? O.taille + ' cm' : ''].filter(Boolean).join(' · '),
        moteur: (O.sports.includes('aucun') ? 'Aucun autre sport' : O.sports.slice(0, 2).map((s) => lab(SPORTS, s)).join(', ') + (O.sports.length > 2 ? ' +' + (O.sports.length - 2) : '')) + (O.h ? ' · ' + lab(HOURS, O.h) : ''),
        exp: O.cur === 'jamais' ? 'Jamais couru' : [lab(CUR, O.cur), lab(DUR, O.dur)].filter(Boolean).join(' · '),
        sante: SANTE.some((q) => O.sante[q[0]] === 'oui') ? 'À surveiller' : 'Aucun signal'
      };
      const rows = [['profil', 'Profil'], ['moteur', 'Moteur'], ['exp', 'Expérience'], ['refs', 'Références'], ['sante', 'Santé']].map(([k, name]) => {
        if (k === 'refs') { const v = rv.filled ? rv.filled + (rv.filled > 1 ? ' temps' : ' temps') : ''; return `<button type="button" class="ob-rec" data-act="goto" data-v="refs"><b>${name}</b><span class="${v ? '' : 'todo'}">${v || 'Facultatif →'}</span></button>`; }
        const ok = DONE[k]();
        return `<button type="button" class="ob-rec" data-act="goto" data-v="${k}"><b>${name}</b><span class="${ok ? '' : 'todo'}">${ok ? esc(vals[k]) : 'À compléter →'}</span></button>`;
      }).join('');
      const R = 94, cx = 175, cy = 115, stp = 360 / CORE.length;
      const arc = (i) => { const p = (a) => (cx + R * Math.sin(a * Math.PI / 180)).toFixed(1) + ' ' + (cy - R * Math.cos(a * Math.PI / 180)).toFixed(1); return `M ${p(i * stp + 4)} A ${R} ${R} 0 0 1 ${p((i + 1) * stp - 4)}`; };
      const arcs = done.map((d, i) => d ? `<path class="ob-arc" pathLength="100" d="${arc(i)}" fill="none" stroke="${i === CORE.length - 1 ? '#B8300E' : '#111'}" stroke-width="8" style="animation-delay:${(0.15 + i * 0.22).toFixed(2)}s"/>` : `<path d="${arc(i)}" fill="none" stroke="#C9C6BC" stroke-width="2" stroke-dasharray="2 4"/>`).join('');
      const name = O.prenom.trim();
      return `<div class="ob-ring"><svg aria-hidden="true" width="350" height="230" viewBox="0 0 350 230"><g class="ob-orbit"><circle cx="175" cy="115" r="110" fill="none" stroke="#A9A69C" stroke-dasharray="1 7"/><circle cx="175" cy="5" r="4" fill="#B8300E"/></g>${arcs}</svg><div class="c"><span class="p">${Math.round(n / CORE.length * 100)} %</span><span class="ob-mono" style="margin-top:4px">profil complété</span></div></div>
        <h1 class="ob-h1 m" style="margin-top:18px">${basic ? 'Mode basique.' : 'Ton profil' + (name ? ', ' + esc(name) : '') + '.'}</h1>
        ${basic ? '<p class="ob-mono" style="margin:8px 0 0">Tempo fait au mieux avec ce qu’il sait. Complète quand tu veux.</p>' : ''}
        <div style="margin-top:16px;border-top:1px solid #111">${rows}</div>
        <div class="ob-sp"></div><button type="button" class="ob-btn" data-act="finish"><span>${O.g && O.g.type ? 'Enregistrer et refaire mon plan' : basic ? 'Commencer en mode basique' : 'Entrer dans Tempo'}</span><span aria-hidden="true">→</span></button>`;
    }
  };

  /* ---------- synchronisation sans re-rendu (saisie) ---------- */
  function setBtn(ok, label) { const b = $('#ob-next'); if (!b) return; b.setAttribute('aria-disabled', ok ? 'false' : 'true'); $('#ob-nl').textContent = label; }
  function sync() {
    const pi = $('#ob-pi');
    if (pi && step !== 'recap') { const v = Math.round((isG(step) ? (gNum(step) - 1 + FRACG[step]()) / gTot() : (NUM[step] - 1 + FRAC[step]()) / TOTAL) * 100); pi.style.width = v + '%'; $('#ob-bar').setAttribute('aria-valuenow', v); }
    if (step === 'langue') setBtn(!!O.lang, O.lang ? LANGS.find((l) => l[0] === O.lang)[2].replace('.', '') : 'Langue · Language · Língua');
    if (step === 'volume') syncVol();
    if (step === 'prenom') setBtn(!!O.prenom.trim(), T('Continuer'));
    if (step === 'montre') { const w = !!NOMS[O.brand] && ouverte(), nm = NOMS[O.brand]; setBtn(O.brand === 'none' || (parPage() && MT && !w) || (w && O.consent && !O.connecting && (O.brand !== 'garmin' || (O.gkey || '').trim().length >= 16 || dejaReliee())), O.connecting ? 'Connexion à ' + nm + '…' : w && dejaReliee() ? 'Continuer · ' + nm + ' déjà reliée' : w ? 'Connecter ' + nm : O.brand === 'none' ? 'Continuer sans montre' : 'Continuer'); if (O.connecting) $('#ob-nl').insertAdjacentHTML('beforeend', '<i class="ob-busy" aria-hidden="true"></i>'); }
    if (step === 'profil') {
      const e = profilEval();
      const md = $('#ob-m-date'); md.textContent = e.dateErr ? e.date.err : e.dateInc ? 'Date incomplète : JJ / MM / AAAA.' : ''; md.classList.toggle('bad', !!md.textContent);
      $$('[data-g="date"]').forEach((i) => i.classList.toggle('bad', !!md.textContent));
      $('#ob-age').textContent = e.date.ok ? e.date.age + ' ans' : '';
      $('#ob-taille').classList.toggle('bad', e.tErr || e.bmi); $('#ob-poids').classList.toggle('bad', e.pErr || e.bmi);
      const mc = $('#ob-m-corps'); mc.textContent = e.tErr ? 'La taille va de 120 à 230 cm.' : e.pErr ? 'Le poids va de 30 à 200 kg.' : e.bmi ? 'Taille et poids peu cohérents ensemble : vérifie.' : ''; mc.classList.toggle('bad', !!mc.textContent);
      $$('[data-w]').forEach((s) => { s.hidden = !(O.fromWatch && !O.ed[s.dataset.w]); });
      $$('[data-nw]').forEach((s) => { s.hidden = O.fromWatch && !O.ed[s.dataset.nw]; });
      setBtn(e.ok, e.ok ? 'Continuer' : 'Complète tes repères');
    }
    if (step === 'strava') { const st = O.stravaState; setBtn(['done', 'later', 'none'].includes(st), st === 'importing' ? 'Analyse en cours…' : st === 'done' || st === 'later' || st === 'none' ? 'Continuer' : 'Importe ton archive'); }
    if (step === 'moteur') { const h = HOURS.find((x) => x[0] === O.h); $('.ob-bg').style.setProperty('--d', (h ? h[2] : 2.2) + 's'); setBtn(DONE.moteur(), 'Continuer'); }
    if (step === 'coeur') { const e = fcEval(), m = $('#ob-m-fc'); if (m) { m.textContent = e.m; m.classList.toggle('bad', !!e.bad); } setBtn(e.ok, e.ok ? 'Continuer' : 'Complète ou garde la montre'); }
    if (step === 'exp') setBtn(DONE.exp(), 'Continuer');
    if (step === 'refs') {
      const r = refsEval();
      const Y = new Date().getFullYear();
      r.rows.forEach((p) => { const el = $(`[data-err="${p.key}"]`); el.textContent = p.shown ? p.err : ''; const inf = $(`[data-info="${p.key}"]`); inf.textContent = [p.warn || '', !p.err && p.v.time && p.v.year.length === 4 && +p.v.year < Y - 1 ? 'Plus de 24 mois : prise en compte à titre indicatif seulement.' : ''].filter(Boolean).join(' '); $$(`[data-k="${p.key}"]`).forEach((i) => i.classList.toggle('bad', p.shown && (i.dataset.in === 'time' || (i.dataset.in === 'year' && /Année/.test(p.err)) || (i.dataset.in === 'dist' && /Distance/.test(p.err)) || (i.dataset.in === 'dplus' && /D\+/.test(p.err))))); });
      setBtn(!r.anyErr, r.anyErr ? 'Corrige tes temps' : r.filled ? 'Continuer' : 'Je n’ai pas de référence');
    }
    if (step === 'sante') {
      const yes = SANTE.filter((q) => O.sante[q[0]] === 'oui').map((q) => q[2]); let a = '', strong = false;
      if (yes.includes('stop')) { a = 'Avis médical avant de préparer une course. En attendant l’accord de ton médecin, Tempo propose de l’endurance douce, sans course ni intensité.'; strong = true; }
      else if (yes.includes('grossesse')) { a = 'Avis médical conseillé. Tempo adapte le plan : pas d’intensité, volume réduit.'; strong = true; }
      else if (yes.includes('avis')) a = 'Parles-en à ton médecin. Tempo reste prudent sur l’intensité.';
      else if (yes.includes('blessure')) a = 'Tempo prévoit un retour progressif et te demandera où tu as mal.';
      const al = $('#ob-alert'); if (al) { al.textContent = a; al.classList.toggle('strong', strong); }
      const bg = $('.ob-bg'); if (bg) bg.style.setProperty('--beat', yes.includes('stop') ? '1.4s' : '0.95s');
      const left = SANTE.length - santeN(); setBtn(left === 0, left === 0 ? 'Continuer' : left === 1 ? 'Encore 1 question' : 'Encore ' + left + ' questions');
    }
    if (isG(step)) syncGoal();
  }

  const KMB = (k) => (k < 10 ? '0' : k < 25 ? '10' : k < 40 ? '25' : k < 60 ? '40' : '60');
  function syncVol() {
    const m = $('#ob-m-vol'), n = $('#ob-vol-n');
    if (O.kmUnknown) { if (m) { m.textContent = 'Tempo partira d’un volume prudent et l’ajustera avec tes premières séances.'; m.classList.remove('bad'); } setBtn(true, T('Continuer')); return; }
    const k = O.kmv === null ? 30 : O.kmv;
    if (n) n.textContent = k;
    const sorties = k === 0 ? 0 : Math.max(1, Math.min(7, Math.round(k / 10)));
    const hmax = { '0': 1, '1': 3, '3': 6, '6': 10, '10': 99 }[O.h];
    const need = k / 10; // environ 6 min/km, ordre de grandeur
    let msg = k === 0 ? 'Aucune course en ce moment : Tempo commencera par une reprise.' : '≈ ' + sorties + ' sortie' + (sorties > 1 ? 's' : '') + ' par semaine, environ ' + (Math.round(need * 2) / 2).toString().replace('.', ',') + ' h de course.', bad = false;
    if (hmax && need > hmax * 1.3) { msg = k + ' km demandent environ ' + (Math.round(need * 2) / 2).toString().replace('.', ',') + ' h de course, plus que tes heures de sport déclarées. Vérifie l’un ou l’autre.'; bad = true; }
    else if (k > 180) msg += ' Volume de très haut niveau : vérifie.';
    if (m) { m.textContent = msg; m.classList.toggle('bad', bad); }
    setBtn(O.kmv !== null, O.kmv !== null ? T('Continuer') : T('Indique ton volume'));
  }
  /* ---------- rendu ---------- */
  const TITLES = { langue: 'Langue', volume: 'Ton volume actuel', prenom: 'Apprenons à nous connaître', montre: 'Ta montre', strava: 'Ton Strava', profil: 'Parle-moi de toi', moteur: 'Ton moteur', coeur: 'Ton cœur', exp: 'Ton expérience', refs: 'Tes références', sante: 'Ta santé', recap: 'Récapitulatif', goal: 'Ton objectif', goaldet: 'Les détails', dispo: 'Ton temps', volplan: 'Ton volume au pic', cross: 'Ton à-côté', build: 'Construction du plan' };
  const SDONE = () => O.stravaState === 'done';
  // sorties de course lues dans l'archive Strava. Celles déjà reçues de la montre restent sous la montre (pas de doublon) :
  // compter les séances marquées « strava » donnait « 0 sortie » à qui avait déjà relié sa montre (retour d'un utilisateur, 8 déc.)
  const nStrava = () => { if (O.stravaN > 0) return O.stravaN; try { const i = JSON.parse(localStorage.getItem('coach-strava-import') || 'null'); if (i && i.n > 0) return i.n; } catch (e) { /* */ } return RS && RS.n || 0; };
  const NOTEW = {
    get moteur() { return SDONE() ? 'D’après ton archive Strava : autres sports et volume réel. Vérifie.' : 'D’après ta montre : sports détectés et volume récent. Vérifie.'; },
    get exp() { return SDONE() ? 'D’après ton archive Strava : depuis quand tu cours. Vérifie.' : 'D’après ta montre : ta régularité récente. Vérifie.'; },
    get refs() { return SDONE() ? 'Tirés de ton archive : courses marquées « Course » et meilleurs efforts. Corrige si besoin.' : 'Meilleurs segments trouvés dans tes séances, pas des temps de course. Corrige si besoin.'; }
  };
  const NOTES = {
    langue: [['Avant tout', 'Premier écran : la langue, avant le prénom. Chaque langue s’écrit dans sa propre langue.'], ['Prototype', 'Ici, seuls les titres et les boutons de l’onboarding changent de langue. L’appli réelle a déjà ses traductions complètes en anglais et en portugais (i18n/en.json, pt.json).']],
    volume: [['Volume actuel', 'Demandé avec l’objectif, pas dans l’onboarding. Kilomètres par semaine en moyenne sur les 4 à 8 dernières semaines (avant la pause pour une reprise). C’est le point de départ du plan.'], ['Contrôles', 'Comparé aux heures de sport déclarées (≈ 6 min/km) ; « Je ne sais pas » donne un départ prudent.'], ['Montre ou Strava', 'Relu à chaque ouverture de l’objectif tant que tu ne l’as pas réglé toi-même.']],
    prenom: [['Mode test', 'Parcours complet de premier lancement. Tes réponses suivent d’un écran à l’autre et personnalisent l’appli à la fin.'], ['À essayer', 'Passe des étapes pour voir le mode basique, ou connecte une montre pour voir le préremplissage.']],
    montre: [['Montre', 'Garmin, COROS, Polar ou Suunto avec consentement explicite ; « Connecter » simule la synchro puis préremplit le profil.'], ['Sans montre', 'Le parcours reste identique, rien n’est bloqué.']],
    strava: [['Import unique', 'L’archive .zip demandée sur strava.com est importée une seule fois, sans API, et analysée sur le téléphone.'], ['Pourquoi', 'Des années d’activités : allures réelles, volume, régularité, courses. C’est la base des plans précis.'], ['Prototype', 'L’analyse est simulée : n’importe quel fichier ou « archive d’exemple » remplit les écrans suivants.']],
    profil: [['Contrôles', 'Date réelle, 12 à 100 ans, taille 120–230 cm, poids 30–200 kg, cohérence taille/poids.'], ['Montre', 'Les champs importés portent « · montre » jusqu’à ce que tu les corriges.']],
    moteur: [['Moteur', 'Le régime du moteur suit le volume choisi.']],
    coeur: [['FC max', 'Montre : 2e plus haute FC de tes sorties sur 24 mois, sinon le réglage de la montre, sinon la formule d’âge (Tanaka, Gulati).'], ['Ta saisie', 'Elle passe avant tout : un test d’effort ou une valeur que tu connais. Seuils SV1/SV2 dans Progrès › Allures.']],
    exp: [['Adaptatif', '« Jamais couru » masque le reste et passe les références.']],
    refs: [['Récence', 'Un temps ancien n’est pas périmé : Tempo l’ajuste selon le cardio à l’entraînement depuis (−10 % à +6 %), sinon selon les pauses et le volume ; sans données, gardé tel quel jusqu’à 12 mois. Au-delà de 3 ans : ignoré.'], ['Contrôles', 'Plausibilité par distance, cohérence entre distances, kilomètre-effort pour le trail.']],
    sante: [['Par paliers', 'Cœur, hypertension ou activité encadrée : endurance douce, sans course ni intensité, jusqu’à l’accord du médecin (bouton dans Plan). Douleur à la poitrine ou malaise : aucune séance avant d’avoir consulté. Maladie chronique ou traitement : plan complet, avis médical conseillé (ACSM, Riebe 2015).']],
    goal: [['Pas de plan sans objectif', 'Après l’onboarding, Tempo ne propose rien tant que tu n’as pas choisi ce que tu vises.'], ['Mode analyse', '« Juste analyser mes séances » : pas de plan, seulement l’analyse.']],
    goaldet: [['Météo', 'Lieu + date : la maquette affiche des normales d’exemple. La vraie appli lira les normales climatiques du lieu, puis la prévision réelle à J-14, et adaptera le plan (chaleur, froid).'], ['Contrôles', 'Date à venir, délai minimal par distance, chrono comparé à tes références des 12–24 derniers mois (formule de Riegel).'], ['Non bloquant', 'Un objectif ambitieux est signalé, jamais refusé.']],
    cross: [['Sports de substitution', 'Home trainer (Zwift…), vélo, natation, elliptique ou aquajogging à la place de footings faciles.'], ['Garde-fou', 'Au moins 2 vraies séances de course restent : la qualité et la sortie longue.']],
    dispo: [['Disponibilités', 'Séances, biquotidien, jours possibles (7 séances sans biquotidien = 7 jours cochés), piste et jour de piste, sortie longue, durée max.']],
    recap: [['Pas de plan ici', 'L’onboarding sert à connaître l’athlète. Le plan se crée quand tu définis un objectif.'], ['Mode basique', 'Si une étape essentielle manque, Tempo démarre en mode basique et propose de compléter depuis l’appli.']]
  };
  function panelNotes() {
    const r = $('.panel.right'); if (!r) return;
    if (!notesBackup) notesBackup = r.innerHTML;
    r.querySelector('.mono').textContent = 'Onboarding · mode test';
    r.querySelector('h2').textContent = TITLES[step];
    $('#notes').innerHTML = (NOTES[step] || []).map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('');
    const ml = $('#mini-label'); if (ml) ml.textContent = 'Onboarding · ' + TITLES[step];
  }
  /* « Retour » du téléphone = le bouton Retour de l'écran : une entrée par étape franchie (retour.js) */
  let traces = [], auTel = false, depuis = null;
  const effacerTraces = () => { traces.forEach((j) => window.TempoRetour.ferme(j)); traces = []; };
  function tracer(s, dir) {
    if (!window.TempoRetour) return;
    if (dir < 0) { if (!auTel && traces.length) window.TempoRetour.ferme(traces.pop()); return; }
    if (s === step && traces.length || s === 'langue') return;
    const j = window.TempoRetour.ouvre(() => { traces = traces.filter((x) => x !== j); auTel = true; try { act('back'); } finally { auTel = false; } });
    traces.push(j);
  }
  function render(s, dir = 1) {
    tracer(s, dir); step = s;
    root.innerHTML = `<section class="ob-scr enter" data-step="${s}" aria-label="${TITLES[s]}"><svg class="ob-bg" aria-hidden="true" width="390" height="844" viewBox="0 0 390 844" style="--d:2.2s;--beat:.95s">${BG[s]()}</svg><div class="ob-in">${hdr(s, s === 'recap' ? [O.fromWatch ? (NOMS[O.brand] || 'Montre') : 'Sans montre', SDONE() ? 'Strava importé' : ''].filter(Boolean).join(' · ') : '')}${TOP[s]()}<div class="ob-body" style="display:flex;flex-direction:column;flex-grow:1">${BODY[s]()}</div></div></section>`;
    if (dir < 0) root.firstElementChild.style.setProperty('--dir', -1);
    const pi = $('#ob-pi'); if (pi) pi.style.width = Math.round((isG(s) ? (gNum(s) - 1) / gTot() : (NUM[s] - 1) / TOTAL) * 100) + '%';
    requestAnimationFrame(() => requestAnimationFrame(sync));
    panelNotes();
    if (s === 'montre') { MT = null; chargerMontres(); }
    const f = $('#ob-prenom'); if (f && !O.prenom) setTimeout(() => f.focus({ preventScroll: true }), 400);
  }
  function rerender() {
    const b = $('.ob-body'); if (!b) return;
    const sc = $('.ob-scr'); const y = sc.scrollTop;
    sc.classList.remove('enter');
    b.innerHTML = BODY[step]();
    sc.scrollTop = y; sync();
  }

  /* ---------- actions ---------- */
  // Vraies données (window.TempoDonnees) : ce que la montre ne dit pas reste vide, jamais inventé.
  const D = () => window.TempoDonnees;
  let RW = null, RS = null; // résumés montre et Strava
  // plan refait plus tard (objectif modifié, mise à jour) : le volume récent se calcule sur TOUTES les séances, montre et
  // Strava réunies (sans doublon). Lire chaque source à part sous-estimait le volume : l'archive Strava s'arrête à son export
  // et ne contient pas les séances déjà reçues de la montre.
  function rafraichirMesures() {
    try {
      // performances lues par source, comme à la création du plan (une séance aberrante de l'archive ne fixe plus le niveau) ;
      // seuls le volume et la sortie longue combinent les deux sources (volTout dans engineInput)
      if (O.fromWatch) RW = D().resume('montre');
      if (SDONE()) RS = D().resume('strava');
    } catch (e) { /* données pas prêtes : on garde ce qu'on a */ }
  }
  function prefillFromWatch() {
    O.fromWatch = true; RW = D().resume('montre');
    const set = (k, v) => { if (v != null && v !== '' && !O[k]) O[k] = v; };
    const pr = RW.profil || {};
    if (pr.naissance) { const d = new Date(pr.naissance); if (!isNaN(d)) { set('jj', String(d.getUTCDate()).padStart(2, '0')); set('mm', String(d.getUTCMonth() + 1).padStart(2, '0')); set('aaaa', String(d.getUTCFullYear())); } }
    set('sexe', pr.sexe); set('taille', pr.taille ? String(Math.round(pr.taille)) : null); set('poids', pr.poids ? String(Math.round(pr.poids * 10) / 10) : null);
    if (!O.sports.length && RW.sports.length) O.sports = RW.sports.slice(); set('h', RW.h);
    set('cur', RW.cur); set('dur', RW.dur);
    if (O.kmv === null && !O.kmUnknown && RW.kmv != null) { O.kmv = RW.kmv; O.km = KMB(RW.kmv); }
    Object.entries(RW.refs).forEach(([k, r]) => { if (O.refs[k] && !O.refs[k].time) { O.refs[k].time = r.time; O.refs[k].year = r.year; O.refs[k].month = r.month || ''; } });
    O.t = { date: !!pr.naissance, taille: !!pr.taille, poids: !!pr.poids }; O.ed = {};
  }
  function watchMsg(t, part) { O.watchMsg = t; if (part != null) O.watchPct = Math.round(part * 100); const e = $('#ob-wt'), b = $('#ob-wp'); if (e) e.textContent = t; if (b) b.style.width = O.watchPct + '%'; }
  async function syncWatchThen() {
    O.connecting = true; O.watchErr = ''; rerender();
    try { await D().synchroniser(watchMsg); O.connecting = false; prefillFromWatch(); saveState(); render('strava'); }
    catch (e) { O.connecting = false; O.watchErr = e.message || String(e); rerender(); }
  }
  async function connectWatch() {
    O.watchErr = '';
    try {
      if (O.brand === 'garmin' && !O.gkey && dejaReliee()) return syncWatchThen(); // déjà reliée (réponses modifiées depuis Moi)
      if (O.brand === 'garmin') { O.connecting = true; watchMsg('Vérification de la clé auprès de Garmin…', 0); rerender(); await D().connecterGarmin(O.gkey || ''); O.gkey = ''; return syncWatchThen(); }
      if (dejaReliee()) return syncWatchThen();
      saveState('montre'); await D().connecterMontre(O.brand, coroRegion());
    } catch (e) { O.connecting = false; O.watchErr = e.message || String(e); rerender(); }
  }
  function coroRegion() { let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {} return /^(Europe|Africa)\//.test(tz) ? 'eu' : /^Asia\/(Shanghai|Chongqing|Harbin|Urumqi)/.test(tz) ? 'cn' : 'us'; }
  // l'onboarding survit au départ vers la page COROS : réponses gardées sur le téléphone
  const OB_KEY = 'tempo-onboarding';
  function saveState(at) { try { localStorage.setItem(OB_KEY, JSON.stringify({ at: at || step, O: { ...O, gkey: '' }, t: Date.now() })); } catch (e) {} }
  function loadState() { try { const j = JSON.parse(localStorage.getItem(OB_KEY) || 'null'); return j && Date.now() - j.t < 3600e3 ? j : null; } catch (e) { return null; } }
  // Strava remplace tout ce qu'il sait (il voit 7 ans d'activités, plus que la montre et que la mémoire).
  // Ce qu'il remplace est gardé de côté : à chaque étape, la personne garde Strava ou revient à la valeur d'avant.
  const SVLAB = { sports: 'Autres sports', h: 'Heures par semaine', cur: 'Tu cours', dur: 'Depuis', kmv: 'Volume', ref: 'Temps' };
  const SVSTEP = { moteur: ['sports', 'h'], exp: ['cur', 'dur'], volume: ['kmv'], refs: Object.keys(DIST_KEYS()) };
  function DIST_KEYS() { const o = {}; REFS.forEach((r) => { if (r[0] !== 'autre') o['ref:' + r[0]] = r[1]; }); return o; }
  const empty = (v) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function prefillFromStrava() {
    O.sv = {}; O.fromStrava = {}; RS = D().resume('strava');
    const oldSrc = (k) => (O.fromWatch && !O.ed[k] ? 'montre' : 'ta réponse');
    const put = (k, v) => { if (empty(v)) return; const old = O[k]; if (!empty(old) && !same(old, v)) O.sv[k] = { old, src: oldSrc(k) }; O[k] = v; O.fromStrava[k] = true; };
    put('cur', RS.cur); put('dur', RS.dur);
    if (RS.kmv != null) { const kmOld = O.kmv; if (kmOld !== null && kmOld !== RS.kmv) O.sv.kmv = { old: kmOld, src: oldSrc('kmv'), km: O.km }; O.kmv = RS.kmv; O.km = KMB(RS.kmv); O.kmUnknown = false; O.fromStrava.kmv = true; }
    Object.entries(RS.refs).forEach(([k, r]) => { const cur = O.refs[k], key = 'ref:' + k; if (!cur) return; if (cur.time && cur.time !== r.time) O.sv[key] = { old: { time: cur.time, year: cur.year, month: cur.month }, src: O.fromWatch ? 'montre' : 'ta réponse' }; cur.time = r.time; cur.year = r.year; cur.month = r.month || ''; O.fromStrava[key] = true; });
  }
  const svFmt = (k, v) => k === 'sports' ? (v.map((x) => lab(SPORTS, x)).join(', ') || 'aucun') : k === 'h' ? lab(HOURS, v) : k === 'cur' ? lab(CUR, v) : k === 'dur' ? lab(DUR, v) : k === 'kmv' ? v + ' km/sem' : k.startsWith('ref:') ? v.time + (v.year ? ' (' + (v.month ? String(v.month).padStart(2, '0') + '/' : '') + v.year + ')' : '') : String(v);
  const svNow = (k) => k.startsWith('ref:') ? { time: O.refs[k.slice(4)].time, year: O.refs[k.slice(4)].year, month: O.refs[k.slice(4)].month } : O[k];
  // carte « Strava a remplacé » en tête d'étape : une ligne par donnée changée, avec Garder Strava / Revenir
  function svCard(st) {
    if (!SDONE() || !O.sv) return '';
    const keys = (SVSTEP[st] || []).filter((k) => O.sv[k]);
    if (!keys.length) return '';
    return `<div class="ob-sv" role="group" aria-label="Données remplacées par Strava"><p class="ob-mono ink">Strava a remplacé ${keys.length > 1 ? keys.length + ' données' : 'une donnée'}. Garde Strava ou reviens à ce que tu avais.</p>${keys.map((k) => `<div class="ob-sv-r"><span class="ob-sv-k">${k.startsWith('ref:') ? DIST_KEYS()[k] : SVLAB[k]}</span><span class="ob-sv-v"><b>${esc(svFmt(k, svNow(k)))}</b><small>Strava</small></span><span class="ob-sv-v old"><b>${esc(svFmt(k, O.sv[k].old))}</b><small>${O.sv[k].src}</small></span><span class="ob-sv-b"><button type="button" class="ob-seg" data-act="svkeep" data-v="${k}" aria-label="Garder la valeur de Strava">Garder Strava</button><button type="button" class="ob-seg" data-act="svold" data-v="${k}" aria-label="Revenir à ${O.sv[k].src}">Revenir</button></span></div>`).join('')}${keys.length > 1 ? `<div class="ob-sv-all"><button type="button" class="ob-link u" data-act="svkeepall" data-v="${st}">Tout garder de Strava</button><button type="button" class="ob-link u" data-act="svoldall" data-v="${st}">Tout revenir</button></div>` : ''}</div>`;
  }
  function svResolve(k, keepStrava) {
    const e = O.sv && O.sv[k]; if (!e) return;
    if (!keepStrava) { if (k.startsWith('ref:')) Object.assign(O.refs[k.slice(4)], e.old); else { O[k] = e.old; if (k === 'kmv') O.km = e.km != null ? e.km : KMB(e.old); } delete O.fromStrava[k]; }
    delete O.sv[k];
  }
  // mesures de démonstration renvoyées par la montre et par Strava (dans l'appli : 4 dernières semaines d'activités)
  const mesures = (R, profil) => { if (!R) return {}; const pr = profil ? R.profil || {} : {}; const age = pr.naissance ? Math.floor((Date.now() - Date.parse(pr.naissance)) / (365.25 * 864e5)) : undefined;
    return { km4w: R.km4w ?? undefined, long30: R.long30 ?? undefined, perfs: R.perfs, runs: R.runs || [], jours: R.jours || undefined, croise: R.croise || undefined, volAn: R.volAn || undefined, hrMaxMeasured: R.hrMaxMeasured || undefined, hrMaxMontre: pr.hrMaxMontre || undefined, hrRest: pr.hrRest || undefined, age, sexe: pr.sexe || undefined, poids: pr.poids || undefined }; };
  const WATCH_DEMO = null, STRAVA_DEMO = null; // retirés : remplacés par mesures(RW / RS)
  // ce que le moteur reçoit : les réponses, puis les mesures (engine.js décide de l'ordre de priorité)
  const volTout = () => { try { const R = D().resume(); return R && R.km4w != null ? { km4w: R.km4w, long30: R.long30 ?? undefined, volAn: R.volAn || undefined } : {}; } catch (e) { return {}; } };
  function engineInput(sansPic) {
    const g = O.g || {}, pe = profilEval(), refs = {};
    // « Jamais couru » : les chronos d'un onboarding précédent (ou repris de la montre) ne servent plus (bug signalé par judo,
    // 18 déc. 2026 : refaire l'onboarding doit changer le plan)
    const jamais = O.cur === 'jamais';
    if (!jamais) refsEval().rows.forEach((r) => { if (!r.err && r.s && r.key !== 'autre') refs[r.key] = { s: r.s, year: +r.v.year || null, month: +r.v.year && +r.v.month >= 1 && +r.v.month <= 12 ? +r.v.month : null }; });
    return { now: Date.now(),
      // volume gardé de Strava → ses mesures passent devant celles de la montre ; « Revenir » → la montre reprend la main
      // volume des 4 dernières semaines et plus longue sortie : toujours sur toutes les séances réunies (montre + Strava, sans
      // doublon). Pris dans une seule source, il était sous-estimé : l'archive Strava ne garde pas les séances déjà reçues de la
      // montre, et s'arrête à la date de l'export.
      watch: O.fromWatch ? (O.fromStrava && O.fromStrava.kmv ? { ...mesures(RW, true), km4w: undefined, long30: undefined } : { ...mesures(RW, true), ...volTout() }) : {}, strava: SDONE() ? (O.fromStrava && O.fromStrava.kmv ? { ...mesures(RS), ...volTout() } : { ...mesures(RS), km4w: undefined, long30: undefined }) : {},
      // niveau combiné (toutes les sources pondérées, core/niveaucombine.ts) : le moteur part de ce chiffre quand il existe
      niveau: jamais ? null : (() => { try { const N = D().niveau && D().niveau(O.refs, O.dur); if (!N || !N.vdot) return null; const ret = N.sources.filter((x) => x.statut !== 'écartée'); return { vdot: N.vdot, bas: N.bas, haut: N.haut, n: ret.length, principale: ret[0] ? ret[0].label : '', plan: N.plan }; } catch (e) { return null; } })(),
      test: (() => { const TT = window.TempoTest; try { return TT ? TT.pourMoteur(TT.lire((k) => localStorage.getItem(k))) : null; } catch (e) { return null; } })(), // test d'effort saisi (Progrès › Allures)
      declared: { fcmax: (() => { try { return +localStorage.getItem('tempo-fcmax') || null; } catch (e) { return null; } })(), age: pe.date.ok ? pe.date.age : null, sexe: O.sexe, poids: num(O.poids) || null, taille: num(O.taille) || null, kmv: O.kmv, km: O.km, cur: O.cur, dur: O.dur, refs, since: O.since, sante: O.sante, santeAccord: O.santeAccord || null, niveauConnu: jamais ? null : (() => { try { const j = JSON.parse(localStorage.getItem('tempo-profil') || 'null'); return j && j.EP && !j.EP.nolio && j.EP.vdot > 15 ? j.EP.vdot : null; } catch (e) { return null; } })(), sports: O.sports, h: O.h, ed: { naiss: !!O.ed.naiss, sexe: !!O.ed.sexe, poids: !!O.ed.poids } },
      goal: { type: g.type, dist: g.dist, km: num(g.km) || null, dplus: +g.dplus || 0, weeks: O.g ? gWeeks() : null,
        raceDay: g.type === 'course' && g.date ? dowOf(g.date) : undefined,
        off: window.TempoEngine && window.TempoEngine.joursAbsence ? window.TempoEngine.joursAbsence(absValides(), iso(lundiNow())) : [], // jours sans course (core/absences.ts)
        others: g.type === 'course' ? autresValides().map((a) => { const w = gWeeksOf(a.date); return { m: gaKm(a) * 1000, w, d: dowOf(a.date), prio: a.prio === 'A' ? 'A' : a.prio === 'C' ? 'C' : 'B', target: secs(a.target) || null, name: a.name.trim() || null }; }) : [], target: secs(g.target) || null, sessions: +g.sessions || 3, days: g.days, long: g.long, dur: +g.dur || 60, durWe: +g.durWe || null, piste: g.piste, pisteDays: g.pisteDays, bi: g.bi, doubles: +g.doubles || 0,
        ...(sansPic || !needVol() ? {} : (() => { if (g.vol === 'moi' && +g.peakMoi > 0) return { peak: +g.peakMoi, peakSrc: 'moi' }; const P = propVol(); return P ? { peak: P.conseil, peakSrc: 'tempo' } : {}; })()) } };
  }
  async function importStrava(file) {
    O.stravaState = 'importing'; O.stravaPct = 0; O.stravaErr = ''; rerender();
    try {
      const r = await D().importerStrava(file, (t, part) => { O.stravaPct = Math.round((part || 0) * 100); const ip = $('#ob-ip'), it = $('#ob-it'); if (ip) ip.style.width = O.stravaPct + '%'; if (it) it.textContent = t; });
      O.stravaN = r.sorties; O.stravaState = 'done'; prefillFromStrava(); rerender();
    } catch (e) { O.stravaState = null; O.stravaErr = e.message || String(e); rerender(); }
  }
  function act(a, v, el) {
    if (isG(step) && actGoal(a, v, el) !== false) return;
    if (a === 'back') return step === depuis ? closeGoal() : render(val(PREV[step]), -1); // ouvert depuis Moi : retour à Moi
    if (a === 'skip') return render(val(SKIP[step]));
    if (a === 'goto') return render(v);
    if (a === 'finish') return finish();
    if (a === 'next') {
      if ($('#ob-next').getAttribute('aria-disabled') === 'true') { const first = $('.ob-body input:not([value]), .ob-body .bad, .ob-body input'); if (first) first.focus(); return; }
      if (step === 'montre' && O.brand !== 'none' && ouverte()) { connectWatch(); return; }
      return render(val(NEXT[step]));
    }
    if (a === 'svkeep' || a === 'svold') { svResolve(v, a === 'svkeep'); rerender(); return; }
    if (a === 'svkeepall' || a === 'svoldall') { (SVSTEP[v] || []).forEach((k) => svResolve(k, a === 'svkeepall')); rerender(); return; }
    if (a === 'strava') O.stravaState = v;
    if (a === 'brand') { O.brand = v; O.consent = false; O.watchErr = ''; if (v === 'none') O.fromWatch = false; if (parPage()) chargerMontres(); }
    if (a === 'sexe') { O.sexe = v; O.ed.sexe = true; }
    const touch = { sport: 'sports', hours: 'h', cur: 'cur', dur: 'dur' }[a]; if (touch && O.sv) delete O.sv[touch];
    if (a === 'sport') { if (v === 'aucun') O.sports = O.sports.includes('aucun') ? [] : ['aucun']; else { O.sports = O.sports.filter((x) => x !== 'aucun'); O.sports = O.sports.includes(v) ? O.sports.filter((x) => x !== v) : O.sports.concat(v); } }
    if (a === 'hours') O.h = v;
    if (a === 'cur') O.cur = v;
    if (a === 'dur') O.dur = v;
    if (a === 'lang') { O.lang = v; if (window.TempoLangue) window.TempoLangue.choisir(v); const vp = $('.viewport'); if (vp) vp.setAttribute('lang', v); render('langue'); return; }
    if (a === 'kmunk') { O.kmUnknown = !O.kmUnknown; O.ed.kmv = true; if (O.kmUnknown) { O.kmv = null; O.km = null; } }
    if (a === 'santerien') { SANTE.forEach((q) => { O.sante[q[0]] = 'non'; }); O.santeAccord = null; }
    if (a === 'sante') { O.sante[el.dataset.k] = v; O.santeAccord = null; } // réponses changées : l'accord du médecin est à redonner
    if (a === 'fc') { O.fc = v; if (v === 'moi') { const T0 = window.TempoTest && window.TempoTest.lire((k) => localStorage.getItem(k)); if (T0 && !O.fcMax && T0.hrMax) O.fcMax = String(T0.hrMax); if (T0 && !O.fcRepos && T0.hrRest) O.fcRepos = String(T0.hrRest); } fcSauver(); }
    if (a === 'since') O.since = v;
    rerender();
  }
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (!b || !root.contains(b)) return; act(b.dataset.act, b.dataset.v, b); });
  root.addEventListener('input', (e) => {
    const i = e.target; const k = i.dataset.in; if (!k) return;
    if (k === 'zip') { if (i.files && i.files.length) importStrava(i.files[0]); return; }
    if (k === 'gdate') O.g.date = i.value;
    if (k === 'gname') O.g.name = i.value.slice(0, 60);
    if (k === 'glieu') O.g.lieu = i.value.slice(0, 60);
    if (k === 'gkm') { O.g.km = String(i.value).replace(/[^0-9.,]/g, '').slice(0, 5); i.value = O.g.km; }
    if (k === 'gdplus') { O.g.dplus = digits(i.value, 5); i.value = O.g.dplus; }
    if (k === 'gtarget') { O.g.target = fmtTime(i.value); i.value = O.g.target; }
    if (k === 'ab-peu' && O.g && O.g.abs && O.g.abs[+i.dataset.i]) { if (i.checked) O.g.abs[+i.dataset.i].peu = true; else delete O.g.abs[+i.dataset.i].peu; }
    if ((k === 'ab-de' || k === 'ab-a') && O.g && O.g.abs && O.g.abs[+i.dataset.i]) { const it = O.g.abs[+i.dataset.i]; if (k === 'ab-a') it.a = i.value; else { it.de = i.value; if (!it.a || it.a < it.de) { it.a = it.de; const f = $(`[data-in="ab-a"][data-i="${i.dataset.i}"]`); if (f) f.value = it.a; } } }
    if (k && k.startsWith('ga-') && O.g && O.g.autres && O.g.autres[+i.dataset.i]) { const it = O.g.autres[+i.dataset.i];
      if (k === 'ga-name') it.name = i.value.slice(0, 60);
      if (k === 'ga-date') it.date = i.value;
      if (k === 'ga-km') { it.km = String(i.value).replace(/[^0-9.,]/g, '').slice(0, 5); i.value = it.km; }
      if (k === 'ga-target') { it.target = fmtTime(i.value); i.value = it.target; } }
    if (k === 'kmv' && O.sv && O.sv.kmv) { delete O.sv.kmv; }
    if (k === 'kmv') { O.kmv = +i.value; O.km = KMB(O.kmv); O.kmUnknown = false; O.ed.kmv = true; const bars = i.closest('.ob-in'); if (bars) bars.style.setProperty('--fill', (O.kmv / 250 * 100).toFixed(1) + '%'); }
    if (k === 'gpeak' && O.g) { O.g.peakMoi = +i.value; const n = $('#ob-pv-n'), m = $('#ob-m-pv'), P = propVol(); if (n) n.textContent = O.g.peakMoi; if (m && P) m.textContent = pvMsg(O.g.peakMoi, P); return; }
    if (k === 'fits') return; // lu à l'événement change
    if (k === 'gkey') { O.gkey = i.value.trim().slice(0, 200); O.watchErr = ''; sync(); return; }
    if (k === 'prenom') O.prenom = i.value.slice(0, 30);
    else if (k === 'consent') O.consent = i.checked;
    else if (k === 'fcmax' || k === 'fcrepos') { const d = digits(i.value, 3); i.value = d; if (k === 'fcmax') O.fcMax = d; else O.fcRepos = d; fcSauver(); }
    else if (['jj', 'mm', 'aaaa'].includes(k)) { O[k] = digits(i.value, k === 'aaaa' ? 4 : 2); i.value = O[k]; O.ed.naiss = true; }
    else if (k === 'taille') { O.taille = digits(i.value, 3); i.value = O.taille; O.ed.taille = true; }
    else if (k === 'poids') { O.poids = String(i.value).replace(/[^0-9.,]/g, '').replace(/([.,].*)[.,]/g, '$1').slice(0, 5); i.value = O.poids; O.ed.poids = true; }
    else if (k === 'time') { if (O.sv) delete O.sv['ref:' + i.dataset.k]; O.refs[i.dataset.k].time = fmtTime(i.value); i.value = O.refs[i.dataset.k].time; }
    else if (k === 'year') { // « 11/2025 » ou « 2025 » : le mois est facultatif (sans lui, le chrono compte au 15 juillet)
      const r = O.refs[i.dataset.k], m = moisAn(i.value); r.year = m.year; r.month = m.month; i.value = m.txt; }
    else if (k === 'dist') { O.refs.autre.dist = String(i.value).replace(/[^0-9.,]/g, '').slice(0, 5); i.value = O.refs.autre.dist; }
    else if (k === 'dplus') { O.refs.autre.dplus = digits(i.value, 5); i.value = O.refs.autre.dplus; }
    sync();
  });
  root.addEventListener('change', (e) => { if (e.target.dataset.in === 'consent') { O.consent = e.target.checked; sync(); } if (e.target.dataset.in === 'fits' && e.target.files.length) importFits([...e.target.files]); });
  root.addEventListener('focusout', (e) => {
    const i = e.target; const k = i.dataset && i.dataset.in; if (!k) return;
    if (i.dataset.g === 'date') O.t.date = true;
    if (k === 'gtarget' || k === 'gdate' || k === 'gkm') O.g.touched = true;
    if (k === 'taille') O.t.taille = true;
    if (k === 'poids') O.t.poids = true;
    if (['time', 'year', 'dist', 'dplus'].includes(k)) O.refs[i.dataset.k].touched = true;
    sync();
  });
  root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input[type="text"], .ob-inp')) { e.preventDefault(); act('next'); } });


  /* ================= Objectif (après l'onboarding) ================= */
  const GTYPES = [['course', 'Une course à date fixe'], ['progres', 'Progresser sur une distance'], ['regulier', 'Courir régulièrement, sans date'], ['reprise', 'Reprendre en douceur'], ['analyse', 'Pas de plan : juste analyser mes séances']];
  const GDIST = [['1500', '1 500 m', 1.5], ['3000', '3 000 m', 3], ['5k', '5 km', 5], ['10k', '10 km', 10], ['semi', 'Semi', 21.0975], ['mara', 'Marathon', 42.195], ['trail', 'Trail', null], ['autre', 'Autre', null]];
  const DAYS_ = () => ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'].map((k, i) => [k, (({ en: 'MTWTFSS', pt: 'STQQSSD' })[(window.TempoLangue || {}).lang] || 'LMMJVSD')[i]]);
  const MINW = { '1500': 4, '3000': 4, '5k': 4, '10k': 6, semi: 8, mara: 12, trail: 10, autre: 6 };
  const BOUNDS = { '1500': [200, 900], '3000': [420, 1800], '5k': [750, 3600], '10k': [1560, 7200], semi: [3420, 14400], mara: [7200, 25200] };
  const GOAL_STEPS = ['goal', 'goaldet', 'volume', 'dispo', 'volplan', 'cross'];
  // volume au pic : proposé par Tempo (12 derniers mois, niveau, limites de sécurité), ou choisi par le coureur
  const needVol = () => O.g && (O.g.type === 'course' || O.g.type === 'progres') && O.cur !== 'jamais';
  // volume actuel (point de départ du plan) : demandé avec l'objectif, à tous ceux qui courent déjà
  const needVolNow = () => O.g && O.g.type && O.g.type !== 'analyse' && O.cur !== 'jamais';
  let PV = null, PVk = '';
  function propVol() {
    if (!window.TempoEngine || !window.TempoEngine.proposeVolume) return null;
    const i = engineInput(true), k = JSON.stringify([i.goal, i.declared.kmv, i.declared.refs]);
    if (k !== PVk) { PVk = k; try { PV = window.TempoEngine.proposeVolume(i); } catch (e) { console.error(e); PV = null; } }
    return PV;
  }
  const pvMsg = (v, P) => P.picMin && v < P.picMin ? `En dessous de ${P.picMin} km par semaine, ton ${P.objectif} n’est plus préparable : Tempo préparerait une distance plus courte.`
    : v > P.secu ? `Au-dessus de ce que tes créneaux et une hausse sûre permettent (${P.secu} km) : le plan y montera quand même, avec des séances plus longues et une hausse plus rapide. Risque de blessure plus élevé.`
    : v > P.haut ? `Au-dessus de la proposition de Tempo (${P.bas} à ${P.haut} km) : possible, écoute bien la fatigue.`
    : v < P.bas ? `Sous la proposition de Tempo (${P.bas} à ${P.haut} km) : un plan plus prudent.` : `Dans la fourchette de Tempo (${P.bas} à ${P.haut} km).`;
  // « Autres courses » : une course de préparation (B) ou un autre objectif principal (A) avant l'objectif
  function autresHTML() {
    const g = O.g; if (!g.autres) g.autres = [];
    return `<div class="ob-f ob-autres"><span class="ob-lab">Autres courses avant celle-ci · facultatif</span>
      <span class="ob-msg">Une course de préparation ou un autre objectif : Tempo raccourcit les séances des jours d’avant et prévoit la récupération après.</span>
      ${g.autres.map((a, i) => `<div class="ob-ga" data-i="${i}">
        <div class="ob-ga-h"><b>Course ${i + 2}</b><button type="button" class="ob-link" data-act="gadel" data-v="${i}">Retirer</button></div>
        <input class="ob-inp s" type="text" placeholder="Nom · facultatif" aria-label="Nom de la course" value="${esc(a.name)}" data-in="ga-name" data-i="${i}" style="width:100%">
        <div class="ob-grid" role="group" aria-label="Distance" style="grid-template-columns:repeat(5,minmax(0,1fr))">${segs(GA_DIST.map((d) => [i + ':' + d[0], d[1]]), a.dist ? i + ':' + a.dist : null, 'gadist')}</div>
        ${a.dist === 'autre' ? `<div style="display:flex;align-items:baseline;gap:6px"><input class="ob-inp s" style="width:70px" inputmode="decimal" placeholder="km" aria-label="Distance en km" value="${esc(a.km)}" data-in="ga-km" data-i="${i}"><span class="ob-unit">km</span></div>` : ''}
        <input class="ob-inp s" type="date" aria-label="Date de la course" value="${esc(a.date)}" data-in="ga-date" data-i="${i}" style="width:100%">
        <input class="ob-inp s" inputmode="numeric" placeholder="Chrono visé · h:mm:ss" aria-label="Chrono visé" value="${esc(a.target)}" data-in="ga-target" data-i="${i}" style="width:100%">
        <div class="ob-grid" role="group" aria-label="Importance" style="grid-template-columns:repeat(3,minmax(0,1fr))">${segs([[i + ':B', 'Préparation'], [i + ':C', 'En charge'], [i + ':A', 'Principale']], i + ':' + (a.prio || 'B'), 'gaprio')}</div>
        <span class="ob-msg" data-ga-m="${i}" aria-live="polite"></span>
      </div>`).join('')}
      <button type="button" class="ob-btn ghost" data-act="gaadd" style="margin-top:6px"><span>Ajouter une course</span><span aria-hidden="true">+</span></button></div>`;
  }
  // jours où la personne ne pourra pas courir (vacances, ski, déplacement) : le plan se construit autour (demande de judo, 28 déc. 2026)
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const finPlan = () => (O.g && O.g.type === 'course' ? O.g.date || null : null);
  function evalAbs() {
    const TE = window.TempoEngine, auj = iso(new Date());
    return ((O.g && O.g.abs) || []).map((p) => {
      const m = TE && TE.erreurPeriode ? TE.erreurPeriode(p, auj, finPlan()) : null; if (m) return { ok: false, m, vide: !p.de };
      const n = Math.round((Date.parse(p.a + 'T12:00:00Z') - Date.parse(p.de + 'T12:00:00Z')) / 864e5) + 1, a = gWeeksOf(p.de), b = gWeeksOf(p.a);
      return { ok: true, m: n + ' jour' + (n > 1 ? 's' : '') + ' · ' + (a === b ? 'semaine ' + a : 'semaines ' + a + ' à ' + b) + ' du plan' };
    });
  }
  const absValides = () => { const E = evalAbs(); return ((O.g && O.g.abs) || []).filter((_, i) => E[i].ok); };
  function absHTML() {
    const g = O.g; if (!g.abs) g.abs = [];
    return `<div class="ob-f ob-autres" id="ob-abs"><span class="ob-lab" id="l-abs">Jours où tu ne pourras pas courir · facultatif</span>
      <span class="ob-msg"><span>Vacances, ski, déplacement : Tempo ne prévoit rien ces jours-là et place ta semaine légère à ce moment.</span> <span>Si tu peux courir un peu, coche la case : quelques footings courts, sans séance dure.</span></span>
      ${g.abs.map((p, i) => `<div class="ob-ga" role="group" aria-label="Période ${i + 1}">
        <div class="ob-ga-h"><b>Période ${i + 1}</b><button type="button" class="ob-link" data-act="abdel" data-v="${i}">Retirer</button></div>
        <div class="ob-ab"><label><span class="ob-lab">Premier jour</span><input class="ob-inp s" type="date" value="${esc(p.de)}" min="${iso(new Date())}"${finPlan() ? ` max="${esc(finPlan())}"` : ''} data-in="ab-de" data-i="${i}"></label>
        <label><span class="ob-lab">Dernier jour</span><input class="ob-inp s" type="date" value="${esc(p.a)}" min="${iso(new Date())}"${finPlan() ? ` max="${esc(finPlan())}"` : ''} data-in="ab-a" data-i="${i}"></label></div>
        <label class="ob-consent ob-peu"><input type="checkbox" data-in="ab-peu" data-i="${i}"${p.peu ? ' checked' : ''}><span>Je peux courir un peu</span></label>
        <span class="ob-msg" data-ab-m="${i}" aria-live="polite"></span>
      </div>`).join('')}
      ${g.abs.length < 10 ? '<button type="button" class="ob-btn ghost" data-act="abadd" style="margin-top:6px"><span>Ajouter des jours sans course</span><span aria-hidden="true">+</span></button>' : ''}</div>`;
  }
  const isG = (s) => GOAL_STEPS.includes(s);
  const needDet = () => O.g && (O.g.type === 'course' || O.g.type === 'progres');
  const gTot = () => 3 + (needDet() ? 1 : 0) + (needVolNow() ? 1 : 0) + (needVol() ? 1 : 0);
  const gNum = (s) => { const d = needDet() ? 1 : 0, v = needVolNow() ? 1 : 0; return s === 'goal' ? 1 : s === 'goaldet' ? 2 : s === 'volume' ? 2 + d : s === 'dispo' ? 2 + d + v : s === 'volplan' ? 3 + d + v : gTot(); };
  const gKm = () => { const g = O.g; const d = GDIST.find((x) => x[0] === g.dist); if (!d) return null; if (d[2]) return d[2]; const k = num(g.km); return isNaN(k) ? null : k; };
  const gEff = () => { const k = gKm(); return k ? k + (O.g.dist === 'trail' ? (+O.g.dplus || 0) / 100 : 0) : null; };
  // semaines du plan : comptées depuis le lundi de cette semaine, semaine de la course comprise (le plan démarre ce lundi-là).
  // Avant : compté depuis aujourd'hui, ce qui pouvait mettre la course une semaine trop tôt.
  const lundiNow = () => { const n = new Date(), d = new Date(n.getFullYear(), n.getMonth(), n.getDate()); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
  function gWeeksOf(date) { if (!date) return null; const d = new Date(date + 'T12:00:00'); if (isNaN(d)) return null; return Math.floor((d - lundiNow()) / (7 * 864e5)) + 1; }
  function gWeeks() { return O.g ? gWeeksOf(O.g.date) : null; }
  const dowOf = (date) => (new Date(date + 'T12:00:00').getDay() + 6) % 7;
  // autres courses (préparation ou principales) : distance en mètres, semaine et jour dans le plan
  const GA_DIST = [['5k', '5 km', 5], ['10k', '10 km', 10], ['semi', 'Semi', 21.0975], ['mara', 'Marathon', 42.195], ['autre', 'Autre', null]];
  const gaKm = (a) => { const d = GA_DIST.find((x) => x[0] === a.dist); if (!d) return null; if (d[2]) return d[2]; const k = num(a.km); return isNaN(k) || k < 1 || k > 250 ? null : k; };
  function evalAutres() {
    const g = O.g; if (!g.autres) g.autres = [];
    const main = g.type === 'course' && g.date ? new Date(g.date + 'T12:00:00') : null;
    return g.autres.map((a) => {
      const r = { ok: false, m: '' }, d = a.date ? new Date(a.date + 'T12:00:00') : null;
      if (!a.dist) r.m = 'Choisis la distance.';
      else if (!gaKm(a)) r.m = 'Indique une distance entre 1 et 250 km.';
      else if (!a.date || !d || isNaN(d)) r.m = 'Indique la date.';
      else if (d <= new Date()) r.m = 'Choisis une date à venir.';
      else if (main && d >= main) r.m = 'Cette course est après ton objectif : fais-en ton objectif principal, ou choisis une date avant.';
      else if (a.target && (secs(a.target) === null || isNaN(secs(a.target)))) r.m = 'Chrono : format h:mm:ss ou mm:ss.';
      else { r.ok = true; const w = gWeeksOf(a.date); r.m = (a.prio === 'A' ? 'Course principale' : a.prio === 'C' ? 'Course en charge : comme une séance, la semaine garde son volume' : 'Course de préparation') + ' · semaine ' + w + ' du plan.'; }
      return r;
    });
  }
  const autresValides = () => (O.g && O.g.autres || []).filter((a, i) => evalAutres()[i].ok);
  function predict() {
    const eff = gEff(); if (!eff) return null;
    // niveau actuel connu (le même que Plan › « Estimé aujourd'hui » et Progrès) : une seule estimation dans toute l'appli
    try { const N = D().niveau && D().niveau(), TE = window.TempoEngine; if (N && N.vdot > 15 && N.vdot < 90 && TE && TE.predict) return { t: TE.predict(N.vdot, eff * 1000, O.kmv || 0), from: 'niveau actuel, VDOT ' + String(Math.round(N.vdot * 10) / 10).replace('.', ','), how: '' }; } catch (e) { /* pas de niveau : références saisies */ }
    const Y = new Date().getFullYear();
    const rs = refsEval().rows.filter((p) => !p.err && p.s && p.km && !p.trail && p.v.year.length === 4 && +p.v.year >= Y - 1);
    if (!rs.length) return null;
    const best = rs.map((p) => ({ p, t: p.s * Math.pow(eff / p.km, 1.06) })).sort((a, b) => Math.abs(Math.log(eff / a.p.km)) - Math.abs(Math.log(eff / b.p.km)))[0];
    return { t: best.t, from: best.p.label + ' ' + best.p.v.year, how: ' (formule de Riegel)' };
  }
  function evalGoal() {
    const g = O.g, r = { ok: true, mDate: '', badDate: false, mT: '', badT: false, weeks: null };
    if (!g.dist) r.ok = false;
    if ((g.dist === 'trail' || g.dist === 'autre') && (!gKm() || gKm() < 1 || gKm() > 250)) { r.ok = false; }
    if (g.type === 'course') {
      const w = gWeeks(); r.weeks = w;
      if (!g.date) r.ok = false;
      else if (w === null || new Date(g.date + 'T12:00:00') <= new Date()) { r.ok = false; r.badDate = true; r.mDate = 'Choisis une date à venir.'; }
      else if (w > 104) { r.ok = false; r.badDate = true; r.mDate = 'Plus de 2 ans : choisis une date plus proche.'; }
      else if (g.dist && w < (MINW[g.dist] || 6)) r.mDate = 'Seulement ' + Math.max(1, w) + ' semaine' + (w > 1 ? 's' : '') + ', course comprise : c’est court. Tempo fera au mieux, sans viser de chrono.';
      else if (w !== null) r.mDate = w > 1 ? 'Plan de ' + w + ' semaines, course comprise.' : 'Course cette semaine.';
    }
    if (g.type === 'course' && evalAutres().some((x) => !x.ok)) r.ok = false;
    if (g.target) {
      const s = secs(g.target), b = BOUNDS[g.dist], eff = gEff();
      if (s === null || isNaN(s)) { r.badT = g.touched; r.mT = g.touched ? 'Format attendu : h:mm:ss ou mm:ss.' : ''; if (g.touched) r.ok = false; }
      else if (b && (s < b[0] || s > b[1])) { r.badT = true; r.ok = false; r.mT = 'Chrono peu plausible sur cette distance.'; }
      else if (!b && eff && (s / eff < 150 || s / eff > 900)) { r.badT = true; r.ok = false; r.mT = 'Allure de ' + hms(s / eff) + '/km peu plausible.'; }
      else {
        const p = predict();
        if (!p) r.mT = 'Pas de référence récente : Tempo ajustera après tes premières séances.';
        else { const lo = hms(p.t * 0.975), hi = hms(p.t * 1.025); r.mT = s < p.t * 0.95 ? 'Ambitieux : d’après ton ' + p.from + ', Tempo estime ' + lo + ' – ' + hi + '.' : 'Cohérent avec ton niveau actuel (' + lo + ' – ' + hi + ', d’après ton ' + p.from + ').'; }
      }
    } else if (g.dist && gEff()) { const p = predict(); r.est = p ? { range: hms(p.t * 0.975) + ' – ' + hms(p.t * 1.025), from: p.from, how: p.how } : { none: true }; }
    return r;
  }
  // Météo du jour J : prototype = normales de saison d'exemple (Europe de l'Ouest). Vraie appli : prévision réelle à J-14, normales climatiques du lieu avant.
  const NORM = [[6, 1], [7, 1], [11, 3], [15, 5], [19, 9], [22, 12], [24, 14], [23, 14], [20, 11], [15, 8], [10, 4], [7, 2]];
  function meteo() {
    const g = O.g; if (!g.lieu.trim() || !g.date) return null;
    const d = new Date(g.date + 'T09:00:00'); if (isNaN(d) || d <= new Date()) return null;
    const [mx, mn] = NORM[d.getMonth()], t = Math.round(mn + (mx - mn) * 0.35), days = Math.ceil((d - new Date()) / 864e5);
    const adapt = t >= 20 ? ['Chaleur probable : acclimatation sur les 2 dernières semaines.', 'Hydratation travaillée pendant les sorties longues.', 'Allure du jour J ajustée à la température.'] : t >= 15 ? ['Temps doux : hydratation testée en sortie longue.', 'Allure cible inchangée, revue à J-14.'] : t >= 5 ? ['Conditions favorables pour courir vite : pas d’adaptation particulière.'] : ['Froid probable : échauffement allongé avant les séances clés.', 'Tenue de course testée en sortie longue.'];
    return { t, mx, mn, forecast: days <= 14, days, adapt };
  }
  function syncMeteo() {
    const el = $('#ob-meteo'); if (!el) return;
    const m = meteo();
    if (!m) { el.hidden = !O.g.date || !!O.g.lieu.trim() || evalGoal().badDate; el.innerHTML = '<span class="ob-mono">Météo du jour J</span><span class="ob-mono">Indique le lieu : Tempo estimera la météo et adaptera ton plan.</span>'; return; }
    el.hidden = false;
    el.innerHTML = `<span class="ob-mono">Météo attendue à ${esc(O.g.lieu.trim())} · ${m.forecast ? 'prévision' : 'normales de saison'} · exemple</span><b>≈ ${m.t} °C au départ</b><span class="ob-mono">Journée entre ${m.mn} et ${m.mx} °C. ${m.forecast ? 'Prévision mise à jour chaque jour.' : 'Remplacée par la vraie prévision à J-14.'}</span><ul class="ob-adapt">${m.adapt.map((a) => '<li>' + a + '</li>').join('')}</ul>`;
  }
  const CX = [['ht', 'Home trainer · vélo d’appartement'], ['velo', 'Vélo sur route'], ['nat', 'Natation'], ['ellip', 'Elliptique'], ['aqua', 'Aquajogging']];
  function evalCross() {
    const g = O.g, max = Math.max(0, (+g.sessions || 0) - 2);
    if (!g.cx) return { ok: false, m: '' };
    if (g.cx === 'non') return { ok: true, m: '' };
    if (max === 0) return { ok: false, bad: true, m: 'Avec ' + g.sessions + ' séances, Tempo garde tout en course à pied. Augmente le nombre de séances pour en remplacer.' };
    if (!g.cxSports.length || !g.cxN) return { ok: false, m: '' };
    if (+g.cxN > max) return { ok: false, bad: true, m: 'Garde au moins 2 vraies séances de course : ta séance de qualité et ta sortie longue. Maximum ' + max + ' ici.' };
    return { ok: true, m: '' };
  }
  function evalDispo() {
    const g = O.g, dbl = g.bi === 'oui' ? (+g.doubles || 0) : 0, n = Math.max(1, (+g.sessions || 0) - dbl), r = { ok: !!g.sessions && !!g.long && !!g.dur && g.days.length > 0, m: '' };
    if (g.bi === 'oui' && !g.doubles) r.ok = false;
    if (!g.piste || (g.piste === 'oui' && !g.pisteDays.length)) r.ok = false;
    if (g.bi === 'oui' && g.doubles && dbl * 2 > +g.sessions) { r.ok = false; r.m = 'Trop de jours doublés pour ' + g.sessions + ' séances.'; }
    else if (n > 7) { r.ok = false; r.m = 'Avec ' + g.sessions + ' séances, double au moins ' + (+g.sessions - 7) + ' jours.'; }
    else if (g.sessions && g.days.length && g.days.length < n) { r.ok = false; r.m = 'Choisis au moins ' + n + ' jours pour ' + g.sessions + ' séances' + (dbl ? ' dont ' + dbl + ' doublées.' : '.'); }
    else if (g.bi === 'oui' && g.doubles && g.days.length && +g.doubles > g.days.length) { r.ok = false; r.m = 'Pas plus de jours doublés que de jours possibles.'; }
    else if (g.bi === 'oui' && ['0', '10', '25', null, undefined].includes(O.km)) r.m = 'Le biquotidien sert surtout aux gros volumes : Tempo ne l’utilisera que si ton volume le justifie.';
    else if (g.long && g.long !== 'any' && g.days.length && !g.days.includes(g.long)) { r.ok = false; r.m = 'Ajoute le ' + (g.long === 'sa' ? 'samedi' : 'dimanche') + ' à tes jours, ou choisis « Peu importe ».'; }
    else if (g.piste === 'oui' && g.pisteDays.some((d) => !g.days.includes(d))) { r.ok = false; r.m = 'Ton jour de piste doit faire partie de tes jours possibles.'; }
    else if (g.piste === 'oui' && g.long !== 'any' && g.pisteDays.includes(g.long)) r.m = 'Piste et sortie longue le même jour : Tempo fera la piste un autre jour cette semaine-là si besoin.';
    return r;
  }
  const FRACG = {
    goal: () => (O.g.type ? 1 : 0),
    goaldet: () => { const g = O.g; return ((g.dist ? 1 : 0) + (g.type !== 'course' || (g.date && !evalGoal().badDate) ? 1 : 0)) / 2; },
    volume: () => (O.kmv !== null || O.kmUnknown ? 1 : 0),
    volplan: () => 1,
    cross: () => (O.g.cx === 'non' ? 1 : O.g.cx === 'oui' ? ((O.g.cxSports.length ? 1 : 0) + (O.g.cxN ? 1 : 0) + 1) / 3 : 0),
    dispo: () => [O.g.sessions, O.g.days.length, O.g.long, O.g.dur, O.g.bi === 'non' || O.g.doubles, O.g.piste === 'non' || O.g.pisteDays.length].filter(Boolean).length / 6
  };
  const hdrG = (s) => `<header class="ob-hdr"><button type="button" class="ob-link" data-act="back">← ${s === 'goal' ? 'Fermer' : 'Retour'}</button><button type="button" class="ob-link u" data-act="later">Plus tard</button></header><div class="ob-prog"><div class="ob-bar" role="progressbar" aria-label="Progression" aria-valuemin="0" aria-valuemax="100" id="ob-bar"><i id="ob-pi"></i></div><div class="ob-pl"><span>Objectif · étape ${gNum(s)}</span></div></div>`;
  function syncGoal() {
    if (step === 'goal') setBtn(!!O.g.type, O.g.type === 'analyse' ? 'Rester en mode analyse' : 'Continuer');
    if (step === 'goaldet') {
      const r = evalGoal();
      const md = $('#ob-m-gdate'); if (md) { md.textContent = r.mDate; md.classList.toggle('bad', r.badDate); $('#ob-gdate').classList.toggle('bad', r.badDate); }
      const mt = $('#ob-m-gt'); if (mt) { mt.textContent = r.mT; mt.classList.toggle('bad', r.badT); $('#ob-gtarget').classList.toggle('bad', r.badT); }
      const es = $('#ob-est'); if (es) { es.hidden = !r.est; es.innerHTML = !r.est ? '' : r.est.none ? '<span class="ob-mono">Ce que tu peux viser</span><b>À venir</b><span class="ob-mono">Pas de référence récente : Tempo te donnera une estimation après 2 à 3 semaines de séances.</span>' : '<span class="ob-mono">Ce que tu peux viser aujourd’hui · estimation Tempo</span><b>' + r.est.range + '</b><span class="ob-mono">D’après ton ' + esc(r.est.from) + r.est.how + '. Réajustée chaque semaine selon tes séances.</span>'; }
      syncMeteo();
      if (O.g.type === 'course') evalAutres().forEach((x, i) => { const m = $(`[data-ga-m="${i}"]`); if (m) { m.textContent = x.m; m.classList.toggle('bad', !x.ok && !!(O.g.autres[i].dist || O.g.autres[i].date)); } });
      setBtn(r.ok, r.ok ? 'Continuer' : 'Complète ton objectif');
    }
    if (step === 'dispo') { const r = evalDispo(); const eA = evalAbs(); eA.forEach((x, i) => { const el = $(`[data-ab-m="${i}"]`); if (el) { el.textContent = x.m; el.classList.toggle('bad', !x.ok && !x.vide); } }); if (r.ok && eA.some((x) => !x.ok)) { r.ok = false; r.m = 'Complète tes jours sans course, ou retire la période.'; } const m = $('#ob-m-dispo'); if (m) m.textContent = r.m; if (m) m.classList.toggle('bad', !!r.m && !r.m.startsWith('Le biquotidien') && !r.m.startsWith('Piste et sortie')); setBtn(r.ok, r.ok ? 'Continuer' : 'Complète tes disponibilités'); }
    if (step === 'cross') { const r = evalCross(); const m = $('#ob-m-cx'); if (m) { m.textContent = r.m; m.classList.toggle('bad', !!r.bad); } setBtn(r.ok, r.ok ? 'Créer mon plan' : 'Complète ton à-côté'); }
  }
  function actGoal(a, v) {
    const g = O.g;
    if (a === 'later') return closeGoal();
    if (a === 'back') { if (step === 'goal') return closeGoal(); if (step === 'goaldet') return render('goal', -1); if (step === 'dispo' && needVolNow()) return render('volume', -1); if (step === 'cross') return render(needVol() ? 'volplan' : 'dispo', -1); if (step === 'volplan') return render('dispo', -1); return render(needDet() ? 'goaldet' : 'goal', -1); }
    if (a === 'next') {
      if ($('#ob-next').getAttribute('aria-disabled') === 'true') return;
      if (step === 'goal') { if (g.type === 'analyse') { setAnalyse(); return closeGoal(); } return render(needDet() ? 'goaldet' : needVolNow() ? 'volume' : 'dispo'); }
      if (step === 'goaldet') return render(needVolNow() ? 'volume' : 'dispo');
      if (step === 'volume') return render('dispo');
      if (step === 'dispo') return render(needVol() ? 'volplan' : 'cross');
      if (step === 'volplan') return render('cross');
      if (step === 'cross') return buildPlan();
    }
    if (a === 'gtype') { if (g.type !== v) { g.dist = null; g.date = ''; g.target = ''; g.touched = false; } g.type = v; }
    else if (a === 'gdist') g.dist = v;
    else if (a === 'gaadd') { if (!g.autres) g.autres = []; if (g.autres.length < 6) g.autres.push({ name: '', dist: null, km: '', date: '', target: '', prio: 'B' }); }
    else if (a === 'gadel') g.autres.splice(+v, 1);
    else if (a === 'gadist' || a === 'gaprio') { const [i, x] = String(v).split(':'); const it = g.autres[+i]; if (it) { if (a === 'gadist') it.dist = x; else it.prio = x; } }
    else if (a === 'abadd') { if (!g.abs) g.abs = []; if (g.abs.length < 10) g.abs.push({ de: '', a: '' }); }
    else if (a === 'abdel') g.abs.splice(+v, 1);
    else if (a === 'gsess') g.sessions = v;
    else if (a === 'gvol') { g.vol = v; if (v === 'moi' && !g.peakMoi) { const P = propVol(); g.peakMoi = P ? P.conseil : O.kmv || 40; } }
    else if (a === 'gbi') { g.bi = v; if (v === 'non') { g.doubles = null; if (+g.sessions > 7) g.sessions = '7'; } }
    else if (a === 'gpiste') { g.piste = v; if (v === 'non') g.pisteDays = []; }
    else if (a === 'gpday') g.pisteDays = g.pisteDays.includes(v) ? g.pisteDays.filter((x) => x !== v) : g.pisteDays.concat(v);
    else if (a === 'gdbl') g.doubles = v;
    else if (a === 'gday') g.days = g.days.includes(v) ? g.days.filter((x) => x !== v) : g.days.concat(v);
    else if (a === 'glong') g.long = v;
    else if (a === 'kmvc') { O.ed.kmv = v === 'moi'; if (v === 'tempo' && O.kmvProp != null) { O.kmv = O.kmvProp; O.km = KMB(O.kmv); O.kmUnknown = false; } }
    else if (a === 'gdur') g.dur = v;
    else if (a === 'gdurwe') g.durWe = v;
    else if (a === 'gcx') { g.cx = v; if (v === 'oui' && !g.cxSports.length) g.cxSports = O.sports.includes('velo') ? ['ht'] : O.sports.includes('natation') ? ['nat'] : []; if (v === 'non') { g.cxSports = []; g.cxN = null; } }
    else if (a === 'gcxs') g.cxSports = g.cxSports.includes(v) ? g.cxSports.filter((x) => x !== v) : g.cxSports.concat(v);
    else if (a === 'gcxn') g.cxN = v;
    else return false;
    if ((a === 'gsess' || a === 'gbi') && g.sessions === '7' && g.bi !== 'oui') { g.days = DAYS_().map((d) => d[0]); g.autoDays = true; } else if (a !== 'gday' && a !== 'gpday' && a !== 'gpiste' && a !== 'glong' && a !== 'gdur' && a !== 'gdurwe') g.autoDays = false;
    if (a === 'gday') g.autoDays = false;
    rerender();
  }
  function openGoal(at, vers) {
    const sess = { '0': '3', '10': '3', '25': '4', '40': '5', '60': '6' };
    rafraichirMesures();
    // volume actuel relu dans les séances (montre et Strava réunies) tant que la personne ne l'a pas réglé elle-même
    O.kmvProp = null; O.kmvVol = null; try { const R = D().resume(); if (R && R.kmv != null && R.n > 0) { O.kmvProp = R.kmv; O.kmvVol = R.vol || null; } } catch (e) { /* données pas prêtes */ }
    if (!O.ed.kmv && O.kmvProp != null) { O.kmv = O.kmvProp; O.km = KMB(O.kmv); O.kmUnknown = false; if (O.sv) delete O.sv.kmv; }
    if (O.g && !O.g.autres) O.g.autres = [];
    if (O.g) { const auj = iso(new Date()); O.g.abs = (O.g.abs || []).filter((p) => p.de && (p.a || p.de) >= auj); } // périodes finies : retirées
    if (O.g && vers === '#ob-abs' && !O.g.abs.length) O.g.abs.push({ de: '', a: '' }); // ouvert pour ça : une période prête à remplir
    if (!O.g) O.g = { autres: [], abs: [], type: null, name: '', lieu: '', cx: null, cxSports: [], cxN: null, piste: null, pisteDays: [], autoDays: false, dist: null, km: '', dplus: '', date: '', target: '', touched: false, sessions: sess[O.km] || '3', bi: 'non', doubles: null, days: [], long: 'di', dur: null };
    root.hidden = false; step = null; render(at && O.g.type && O.g.type !== 'analyse' ? at : 'goal');
    if (vers) { const v = $(vers); if (v) v.scrollIntoView({ block: 'center' }); }
  }
  function closeGoal() { root.classList.add('out'); setTimeout(cleanup, 480 * speedNow()); }
  function setAnalyse() {
    $$('[data-np-text]').forEach((p) => { p.textContent = 'Tempo analyse tes séances, sans plan. Tu peux définir un objectif à tout moment.'; });
    $$('[data-np-title]').forEach((h) => { h.innerHTML = 'Mode<br>analyse.'; });
  }
  function tagPlanUI() {
    if ($('.np-empty')) return;
    const mark = (e) => e && (e.dataset.plan = '1');
    // Aujourd'hui gère lui-même ses états (plan en cours, pas d'objectif, débutant) : on ne touche qu'au Plan
    $$('#s-plan > *').forEach((e) => { if (!e.matches('header.top')) mark(e); });
    if (false) $('#s-jour').insertAdjacentHTML('beforebegin', `<section class="np-empty np-jour"><div class="sec-h"><span class="mono">Ton plan</span><span class="mono">pas encore défini</span></div><article class="np-card"><h2 class="np-t" data-np-title>Pas encore<br>de plan.</h2><p class="np-p" data-np-text>Dis à Tempo ce que tu vises : il construira ton plan à partir de ton profil et de tes données.</p><button type="button" class="ob-btn" data-goal-open><span>Définir mon objectif</span><span aria-hidden="true">→</span></button><p class="mono" style="margin:10px 0 0">En attendant, cours librement : chaque séance affine ton profil.</p></article></section>`);
    const top = $('#s-plan > header.top');
    if (top) top.insertAdjacentHTML('afterend', `<section class="np-empty np-plan"><h2 class="np-big" data-np-title>Ton plan<br>commence par<br>un objectif.</h2><p class="np-p" data-np-text>Une course, une distance à améliorer ou juste courir régulièrement : c’est toi qui choisis.</p><button type="button" class="ob-btn" data-goal-open><span>Définir mon objectif</span><span aria-hidden="true">→</span></button></section>`);
  }
  // état de l'écran Aujourd'hui selon ce qu'on sait : plan, montre/Strava sans objectif, ou débutant
  const jourState = (on) => (!on ? 'plan' : (O.fromWatch || SDONE() ? 'noobj' : 'deb'));
  function setNoPlan(on) {
    tagPlanUI(); $('.viewport').classList.toggle('no-plan', on);
    const st = jourState(on), b = $('[data-jstate="' + st + '"]');
    if (b && b.getAttribute('aria-pressed') !== 'true') b.click();
  }
  function applyPlan() {
    const g = O.g, d = GDIST.find((x) => x[0] === g.dist);
    const course = g.type === 'course', weeks = course ? Math.max(1, gWeeks()) : 12;
    const name = d ? (g.dist === 'trail' ? 'Trail ' + g.km + ' km' : g.dist === 'autre' ? 'Course de ' + g.km + ' km' : d[1] === 'Semi' ? 'Semi-marathon' : d[1]) : '';
    const sub = course ? new Date(g.date + 'T12:00:00').toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' }) : g.type === 'progres' ? 'cycle de 12 semaines' : 'sans date';
    const title = g.type === 'regulier' ? 'Régularité' : g.type === 'reprise' ? 'Reprise' : g.type === 'progres' ? 'Progresser · ' + name : (g.name.trim() || name);
    const subFull = course ? [g.name.trim() ? name : '', g.lieu.trim(), sub].filter(Boolean).join(' · ') : sub;
    const gt = $('#s-plan .goal-t'); if (gt) gt.innerHTML = esc(title) + '<br><span class="grey">' + esc(subFull) + '</span>';
    const gn = $('#s-plan .goal-n'); if (gn) { gn.textContent = weeks; gn.setAttribute('aria-label', 'Dans ' + weeks + ' semaines'); }
    const dds = $$('#s-plan .goal-kv .v'); const p = d ? predict() : null;
    const dts = $$('#s-plan .goal-kv .n');
    if (dds[0]) dds[0].textContent = g.target || (p ? '≈ ' + hms(p.t) : 'à venir');
    if (dts[0]) dts[0].textContent = g.target ? 'Visé' : 'À viser · Tempo';
    if (dds[1]) dds[1].textContent = p ? hms(p.t * 0.975) + ' – ' + hms(p.t * 1.025) : 'après 2–3 semaines';
    const lab = $('#s-plan .goal-l > .mono'); if (lab) lab.textContent = course ? 'Objectif principal' : 'Ton objectif';
    const wk = $('#wk-k'); if (wk) wk.textContent = 'Semaine 1 sur ' + weeks + ' · cette semaine';
    const now = $('#s-plan .ph-now'); if (now) now.style.left = '1%';
    setNoPlan(false);
  }
  function planSteps() {
    const g = O.g, course = g.type === 'course', weeks = course ? Math.max(1, gWeeks()) : 12;
    const DN = { lu: 'lundi', ma: 'mardi', me: 'mercredi', je: 'jeudi', ve: 'vendredi', sa: 'samedi', di: 'dimanche' };
    const order = DAYS_().map((d) => d[0]).filter((d) => g.days.includes(d));
    const longD = g.long !== 'any' && order.includes(g.long) ? g.long : order[order.length - 1];
    const qualD = g.piste === 'oui' && g.pisteDays.length ? g.pisteDays[0] : (order.find((d) => ['ma', 'me', 'je'].includes(d) && d !== longD) || order.find((d) => d !== longD));
    const n = +g.sessions, dbl = g.bi === 'oui' ? +g.doubles || 0 : 0, cxN = g.cx === 'oui' ? +g.cxN || 0 : 0;
    const Y = new Date().getFullYear();
    const refs = refsEval().rows.filter((p) => !p.err && p.s && !p.trail && p.v.year.length === 4 && +p.v.year >= Y - 1);
    const p = O.g.dist ? predict() : null;
    const out = [];
    out.push({ t: 'Lecture de ton niveau actuel', d: refs.length ? 'Références des 12–24 derniers mois : ' + refs.map((r) => r.label + ' en ' + r.v.time).join(', ') + '. Elles fixent tes allures d’entraînement.' : 'Pas de référence récente : allures prudentes au départ, réajustées après 2 à 3 semaines de séances.' });
    const KMV = { '0': '0–10', '10': '10–25', '25': '25–40', '40': '40–60', '60': '60 +' };
    out.push({ t: 'Volume de départ', d: O.km ? 'On part de ton volume actuel (' + (O.kmv !== null ? O.kmv : KMV[O.km]) + ' km/semaine), pas d’un modèle générique. Hausse progressive, avec une semaine plus légère toutes les 3 à 4 semaines.' : 'Volume de départ prudent faute de données ; il s’ajuste dès tes premières séances synchronisées.' });
    if (needVol()) { const P = propVol(), pk = g.vol === 'moi' && +g.peakMoi > 0 ? +g.peakMoi : P && P.conseil;
      if (pk) out.push({ t: 'Volume au plus haut : ' + pk + ' km/semaine', d: g.vol === 'moi' ? 'Ton choix.' + (P ? ' Proposition de Tempo : ' + P.bas + ' à ' + P.haut + ' km.' : '') : 'Proposition de Tempo, d’après ton objectif. Tu peux la changer à l’étape « Jusqu’où monter ».' }); }
    if (course && weeks >= 8) {
      const taper = ['semi', 'mara', 'trail'].includes(g.dist) ? (g.dist === 'mara' ? 3 : 2) : 1, r = weeks - taper, base = Math.round(r * 0.35), spec = Math.round(r * 0.3), dev = r - base - spec;
      out.push({ t: 'Découpage en ' + weeks + ' semaines', d: 'Base ' + base + ' sem. (endurance, régularité) → développement ' + dev + ' sem. (seuil, VMA) → spécifique ' + spec + ' sem. (allure de course) → affûtage ' + taper + ' sem. (on réduit pour arriver frais).' });
    } else if (course) out.push({ t: 'Préparation courte : ' + weeks + ' semaine' + (weeks > 1 ? 's' : ''), d: 'Pas le temps d’un cycle complet : on entretient ta forme, quelques rappels à allure de course, puis une dernière semaine légère.' });
    else out.push({ t: 'Cycle de 12 semaines', d: g.type === 'reprise' ? '3 blocs de 4 semaines, que de l’endurance les 3 premières semaines, puis réintroduction douce de l’intensité.' : '3 blocs de 4 semaines : 3 semaines qui montent, 1 semaine plus légère pour assimiler.' });
    out.push({ t: 'Répartition des intensités', d: g.type === 'reprise' || g.type === 'regulier' ? 'Surtout de l’endurance facile, une touche de rythme pour rester vif. Facile, c’est quand tu peux parler en courant.' : 'Environ 80 % de facile pour construire l’endurance, 20 % de qualité (seuil, fractionné, allure course) pour progresser.' });
    const week = n >= 3 ? '1 séance de qualité, 1 sortie longue, ' + (n - 2) + ' footing' + (n - 2 > 1 ? 's' : '') : n === 2 ? '1 séance de qualité et 1 sortie longue' : '';
    out.push({ t: 'Ta semaine type · ' + n + ' séances', d: week + '. Qualité le ' + DN[qualD] + (g.piste === 'oui' ? ' sur la piste' : '') + ', sortie longue le ' + DN[longD] + ', jamais deux séances dures d’affilée.' + (dbl ? ' ' + dbl + ' jour' + (dbl > 1 ? 's' : '') + ' en biquotidien : un footing court le matin, la séance du soir inchangée.' : '') + (g.dur ? ' En semaine, rien au-delà de ' + ({ '30': '30 min', '45': '45 min', '60': '1 h', '90': '1 h 30' })[g.dur] + '.' : '') });
    if (cxN) out.push({ t: cxN + ' footing' + (cxN > 1 ? 's' : '') + ' remplacé' + (cxN > 1 ? 's' : '') + ' par ' + g.cxSports.map((x) => ({ ht: 'le home trainer', velo: 'le vélo', nat: 'la natation', ellip: 'l’elliptique', aqua: 'l’aquajogging' })[x]).join(' ou '), d: 'Durée convertie pour un effort équivalent, pilotée à la fréquence cardiaque. La qualité et la sortie longue restent en course à pied.' });
    const mt = course ? meteo() : null;
    if (mt) out.push({ t: 'Météo du jour J : ≈ ' + mt.t + ' °C', d: mt.adapt.join(' ') });
    const yes = SANTE.filter((q) => O.sante[q[0]] === 'oui').map((q) => q[2]);
    if (yes.length) out.push({ t: 'Ta santé', d: yes.includes('stop') ? 'Pas de course ni d’intensité tant que l’accord de ton médecin n’est pas indiqué dans Plan.' : yes.includes('grossesse') ? 'Pas d’intensité, volume réduit, avis médical conseillé.' : yes.includes('blessure') ? 'Retour progressif : pas de fractionné les 2 premières semaines, et Tempo te demande où tu as mal.' : 'Intensité tenue en dessous de ton maximum, en attendant l’avis de ton médecin.' });
    if (course && (g.target || p)) out.push({ t: g.target ? 'Ton chrono visé : ' + g.target : 'Ce que tu peux viser : ≈ ' + hms(p.t), d: p ? 'Estimation actuelle ' + hms(p.t * 0.975) + ' – ' + hms(p.t * 1.025) + ' d’après ton ' + p.from + '. Les allures du plan partent de ton niveau réel, pas du chrono rêvé.' : 'Pas de référence récente : les allures se fixeront après tes premières séances.' });
    const av = g.type === 'course' ? autresValides() : [];
    if (av.length) out.push({ t: av.length > 1 ? av.length + ' autres courses' : 'Une autre course', d: av.map((a) => (a.name.trim() || GA_DIST.find((x) => x[0] === a.dist)[1]) + ' le ' + new Date(a.date + 'T12:00:00').toLocaleDateString('fr-BE', { day: 'numeric', month: 'long' }) + (a.prio === 'A' ? ' (principale)' : a.prio === 'C' ? ' (en charge)' : ' (préparation)')).join(', ') + (av.every((a) => a.prio === 'C') ? '. Courue' + (av.length > 1 ? 's' : '') + ' comme une séance : pas d’affûtage, la semaine garde son volume.' : '. Les jours d’avant sont plus légers, la récupération après est facile : un jour par 3 km de course.' + (av.some((a) => a.prio === 'C') ? ' Sauf en charge : comme une séance, la semaine garde son volume.' : '')) });
    out.push({ t: 'Un plan qui bouge avec toi', d: 'Chaque lundi, Tempo compare tes séances au plan et réajuste la semaine suivante : fatigue, séance manquée, progrès.' });
    return { list: out, weeks };
  }
  // ce que le Plan affiche en plus du moteur : les autres courses (dates) et la version du moteur qui a fait le plan
  const PLAN_V = 36; // 36 : seuil fractionné à la norvégienne, 2 séances par semaine pour le coureur confirmé du 10 km au marathon (choix de judo, 26 déc. 2026) ; 35 : viser 10/10 à la revue coach (25 déc. 2026, choix de judo) : footings à 70–80 % du seuil, footing de moins de 25 min fondu dans un autre, séance spécifique la veille de la longue quand tous les jours la touchent, course non réalisable avec une distance ou une date qui tient proposée d'office ; 34 : analyse coach des 1000 plans (25 déc. 2026) : séance à l'allure de course sous 22 km/sem, longue qui prend le temps du week-end quand la semaine est pleine (55 % à 3 sorties, 50 % à 4), verdict « réalisable pour finir » et remède « temps le week-end », ultras jugés sur la durée, débutants qui allongent après 30 min, affûtage 5 km sur 2 semaines, VMA en trail, vitesse en 10 km ; 33 : analyse coach des 500 plans (25 déc. 2026) : footings gardés à 65–75 % du seuil (choix de judo), longue comptée à la borne rapide, +2 km de longue par semaine (semi, marathon), marathon réalisable dès 28 km de longue, 2 séances de qualité dès 4 sorties, vitesse en 1 500 et 3 000 m, trail (longues de 4 à 6 h, D+, enchaînements), part de la longue ≤ 45 % ; 32 : restes de l'audit (20 déc. 2026) : séance modérée collée à la sortie longue, semaine légère des débutants, hausse prudente après une blessure même avec « Mon volume », note du départ sous le volume actuel ; 31 : séance modérée (côtes, fartlek) la veille de la sortie longue pour le coureur confirmé (choix de judo, 19 déc. 2026) ; 30 : un chrono saisi ne s'efface que devant une course retenue (marathon saisi perdu), course sans dénivelé reçu ou devinée au cardio 3 points sous la meilleure écartée, cardio seulement à la ceinture et calé sur des courses (20 déc. 2026) ; 29 : niveau version 3 (fond et actuel, pause prouvée par la montre, valeur aberrante écartée, 20 déc. 2026) ; 28 : niveau : dénivelé ramené au plat, baisse de pause effacée par la reprise, vitesse critique et cardio calés sur les courses passées (19 déc. 2026) ; 27 : niveau corrigé par le backtest sur données réelles (dénivelé lu, séances de piste et faux fractionné écartés, 19 déc. 2026) ; 26 : niveau combiné version 2 (moindres carrés généralisés, vitesse et endurance, plan prudent si incertain, 19 déc. 2026) ; 25 : niveau combiné et onboarding refait de zéro (19 déc. 2026) ; 24 : retour du coach sur la 3e revue (19 déc. 2026) : reprise après blessure à 50 %, volume au pic tenu, sortie longue selon l'âge et le nombre de sorties, alertes ; 23 : niveau combiné, toutes les sources pondérées par leur précision (choix de judo, 18 déc. 2026) ; 22 : audit du moteur (18 déc. 2026) : allures du niveau actuel, vraie course gardée, faisabilité sur le volume, durées tenues ; 21 : un temps mesuré à plus de 12 points du chrono visé est écarté (bug du 12 déc. 2026 : 49:00 visé, estimé 25 min) ; 20 : baisse d'un chrono après une pause selon le tableau de Daniels (choix de judo, 12 déc. 2026) ; 19 : pas de baisse d'un chrono pour une pause quand une séance depuis vaut autant (choix de judo, 12 déc. 2026) ; 18 : revue des 200 plans (12 déc. 2026) : plus de séance après une course posée le jour de la sortie longue, footings jamais plus longs que la sortie longue, sortie longue qui progresse seule vers la distance, plan jamais sous le volume actuel quand le temps le permet, 3 h réelles de sortie longue sous VDOT 55, remède juste quand l'objectif est déclassé ; 17 : retour aux allures et au niveau d'avant le 9 déc. (choix de judo, 11 déc. 2026 ; la version 16 a été annulée) ; 15 : fini les limites prudentes propres à Tempo sans facteur de risque (+10 %/sem, temps intense selon Daniels, 3 séances clés dès 6 mois de course, 9 déc. 2026) ; 14 : plus de qualité (3 séances clés du coureur confirmé, base qui travaille, jamais deux footings de suite, tempo à l'allure marathon) ; 13 : une activité aberrante (vélo enregistré en course, GPS qui saute) ne fixe plus le niveau, courses « en charge » (8 déc. 2026) ; 12 : lot 4 (renfo par expérience, mobilité, forme courte de la qualité, cycles « Progresser » avec test) ; 11 : lot 3 (charge estimée, progression ≤ 7 %, allégées adaptatives, multisport) ; 10 : revue d'un coach, lot 2 (8 déc. 2026) : trail (côtes, descentes, D+), débutant ou reprise selon l'historique, course-marche étirée sur le plan, sortie longue ≤ 35 km et part de la semaine plafonnée, allures d'endurance tirées des chronos de 3 km et plus ; 9 : revue d'un coach, lot 1 (8 déc. 2026) : total de séances respecté (biquotidien), rien après la course, santé par paliers, volume proposé qui garde l'objectif ; 8 : footings à 65–75 % de la vitesse au seuil (7 déc. 2026, soir) ; 7 : toutes les allures tirées des chronos saisis (footings compris), le cardio de la montre n'est plus qu'un repère (7 déc. 2026) ; 6 : allures variées (pyramide, seuil, sortie longue), zones de Karvonen, endurance à 72–82 % du seuil, affûtage 10 km sur 2 semaines, chronos saisis prioritaires (7 déc. 2026) ; 5 : jour de piste respecté, « Changer de séance » ; 4 : allure facile calée sur le cardio, temps écartés par le cardio (décembre 2026) ; 2 : séances variées, course à sa vraie date, autres courses ; 3 : temps aberrants écartés du niveau (décembre 2026)
  function marquerPlan(EP) {
    const g = O.g || {};
    EP.v = PLAN_V; EP.cree = Date.now(); EP.debut = lundiNow().getTime();
    EP.courses = g.type === 'course' ? autresValides().map((a) => ({ name: a.name.trim() || GA_DIST.find((x) => x[0] === a.dist)[1], date: a.date, prio: a.prio === 'A' ? 'A' : a.prio === 'C' ? 'C' : 'B', km: gaKm(a) })) : [];
    EP.raceDate = g.type === 'course' ? g.date : null;
    EP.absences = absValides().map((p) => ({ de: p.de, a: p.a, ...(p.peu ? { peu: true } : {}) }));
  }
  // plan fait avec un ancien moteur : même objectif, plan refait à partir de cette semaine (bouton du Plan)
  // accord du médecin indiqué dans Plan (santé « stop ») : gardé dans les réponses, puis plan refait avec la course
  // (retire = true : l'accord est retiré, la course est de nouveau suspendue)
  function accordMedical(retire) {
    O.santeAccord = retire ? null : Date.now();
    if (O.g && O.g.type) {
      if (majPlan()) return true;
      if (!retire) { O.santeAccord = null; return false; } // plan impossible à refaire : l'accord n'est pas gardé
    }
    // retrait : gardé même si le plan ne peut pas être refait ; pas encore d'objectif : la réponse est gardée, le plan en tiendra compte
    try { const j = JSON.parse(localStorage.getItem('tempo-profil') || 'null'); if (!j || j.v !== 2) return false; j.O.santeAccord = O.santeAccord; localStorage.setItem('tempo-profil', JSON.stringify(j)); sessionStorage.setItem('tempo-onglet', 'jour'); } catch (e) { return false; }
    TempoRetour.recharge(); return true;
  }
  // l'accord rend la course et l'intensité : jamais en une seule touche
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-sante-ouvre]')) {
      openSheet('Santé', 'Ton médecin est d’accord ?', `<p><span>Confirme seulement si un médecin t’a examiné et t’autorise la course, y compris les efforts intenses.</span> <span>Tempo ne vérifie rien : c’est ta réponse qui rend le plan complet.</span></p>
        <div class="ph-act"><button type="button" class="pill danger" data-sante-ok>Oui, un médecin m’a donné son accord</button><button type="button" class="pill ghost" data-sante-non>Pas encore</button></div><p class="body-s">Tu pourras retirer cet accord dans Plan.</p><p class="mt-msg" id="sa-msg" role="status"></p>`);
      return;
    }
    if (e.target.closest('[data-sante-non]')) { closeSheet(); return; }
    const ok = e.target.closest('[data-sante-ok]'), re = e.target.closest('[data-sante-retire]'); if (!ok && !re) return;
    if (accordMedical(!!re)) return;
    const t = 'Mise à jour impossible : la date de ta course est passée. Modifie ton objectif.';
    const m = $('#sa-msg'); if (ok && m) m.textContent = t; else openSheet('Santé', 'Plan pas mis à jour', `<p>${t}</p>`);
  });
  // course non réalisable : la distance plus courte proposée par Tempo, à la même date (Plan › « Passer à … ») ; le chrono visé
  // valait pour l'ancienne distance et part
  function prendreDistance(d) { if (!O.g || !['5k', '10k', 'semi', 'mara'].includes(d)) return false; O.g.dist = d; O.g.target = ''; return majPlan(); }
  function majPlan() {
    if (!O.g || !O.g.type) return false;
    rafraichirMesures();
    if (O.g.type === 'course' && (!O.g.date || gWeeksOf(O.g.date) < 1)) return false;
    let EP = null; try { EP = window.TempoEngine.buildPlan(engineInput()); } catch (e) { console.error(e); return false; }
    marquerPlan(EP); persist(EP, 'plan'); TempoRetour.recharge(); return true;
  }
  function buildPlan() {
    effacerTraces();
    const { list } = planSteps();
    let EP = null; try { EP = window.TempoEngine && window.TempoEngine.buildPlan(engineInput()); } catch (e) { console.error(e); }
    const weeks = EP ? EP.weeks.length : planSteps().weeks;
    if (EP) { const dk = list.findIndex((x) => /^Découpage|^Cycle de|^Préparation courte/.test(x.t)); if (dk > -1) list[dk] = { t: 'Découpage en ' + weeks + ' semaine' + (weeks > 1 ? 's' : ''), d: EP.phases.map((p) => p.n + ' ' + (p.b - p.a + 1) + ' sem.').join(' → ') + '. Volume ' + EP.weeks[0].vol + ' → ' + Math.max(...EP.weeks.map((w) => w.vol)) + ' km par semaine, allures calées sur un VDOT de ' + String(EP.vdot).replace('.', ',') + ' (' + EP.src.vdot + ').' }; }
    if (EP) { [...EP.warn.map((t) => ({ t: 'Données qui ne collent pas', d: t })), ...EP.notes.map((x) => ({ t: { faisable: 'Objectif adapté', temps: 'Ton temps disponible', cible: 'Ton chrono visé', sante: 'Ta santé', niveau: 'Ton niveau', court: 'Préparation courte', long: 'Course lointaine', jours: 'Tes jours', absence: 'Tes jours sans course' }[x.k] || 'À savoir', d: x.t }))].reverse().forEach((x) => list.splice(1, 0, x)); }
    step = 'build'; panelNotes();
    root.innerHTML = `<div class="ob-launch" style="overflow-y:auto" id="ob-bl"><div class="ob-in" style="min-height:auto"><header class="ob-hdr"><span class="ob-wm">Tempo<span>.</span></span><span class="ob-mono ink" id="ob-lt" aria-live="polite">Construction · 0/${list.length}</span></header><h1 class="ob-h1" style="margin-top:28px;font-size:2.75rem">On construit<br>ton plan.</h1><p class="ob-mono" style="margin:10px 0 0">Voici comment, étape par étape.</p><ol class="ob-tasks ob-steps">${list.map((x) => `<li><i aria-hidden="true"></i><span><b>${esc(x.t)}</b><small>${esc(x.d)}</small></span></li>`).join('')}</ol><button type="button" class="ob-btn" id="ob-see" style="margin-top:22px;visibility:hidden"><span>Voir mon plan</span><span aria-hidden="true">→</span></button></div></div>`;
    const lis = $$('.ob-tasks li'), lt = $('#ob-lt'), bl = $('#ob-bl'), see = $('#ob-see'), sp = speedNow(), T0 = performance.now(), STEP = 0.8;
    const CH = lis.map((_, i) => 0.7 + i * STEP), END = CH[CH.length - 1] + 0.3;
    let last = -1;
    const frame = (now) => {
      const t = (now - T0) / 1000 / sp;
      lis.forEach((li, i) => { li.classList.toggle('run', t > CH[i] - STEP && t <= CH[i]); li.classList.toggle('ok', t > CH[i]); });
      const done = lis.filter((l) => l.classList.contains('ok')).length;
      lt.textContent = 'Construction · ' + done + '/' + lis.length;
      const cur = Math.min(lis.length - 1, done);
      if (cur !== last) { last = cur; const li = lis[cur]; if (li && li.offsetTop + li.offsetHeight > bl.scrollTop + bl.clientHeight - 120) bl.scrollTo({ top: li.offsetTop - 260, behavior: 'smooth' }); }
      if (t < END) return requestAnimationFrame(frame);
      lt.textContent = 'Plan prêt · ' + weeks + ' semaine' + (weeks > 1 ? 's' : '');
      see.style.visibility = 'visible'; bl.scrollTo({ top: bl.scrollHeight, behavior: 'smooth' }); see.focus({ preventScroll: true });
    };
    see.addEventListener('click', () => {
      if (EP) marquerPlan(EP);
      applyPlan();
      if (EP && window.TempoPlan && window.TempoPlan.load) window.TempoPlan.load(EP);
      persist(EP, 'plan');
      window.TempoNav.go('plan');
      setTimeout(() => { const wk = $('#wk-k'); if (wk) wk.textContent = 'Semaine 1 sur ' + weeks + ' · cette semaine'; }, 80);
      root.classList.add('out'); setTimeout(cleanup, 480 * sp);
    });
    requestAnimationFrame(frame);
  }

  /* ---------- sortie vers l'appli ---------- */
  function personalize() {
    const name = O.prenom.trim();
    const hello = $('#s-jour .hello .hi-n');
    if (hello) hello.textContent = name ? name + '.' : 'à toi.';
    const av = $('#s-jour .avatar'); if (av) av.textContent = name ? name[0].toUpperCase() : '·';
    const mn = $('#s-moi .me-n'); if (mn) mn.textContent = name || 'Toi';
    const ma = $('#s-moi .me-av'); if (ma) ma.textContent = name ? name[0].toUpperCase() : '·';
    $$('.ob-banner').forEach((b) => b.remove());
    const n = CORE.filter(([k]) => DONE[k]()).length;
    if (n < CORE.length) {
      const first = CORE.find(([k]) => !DONE[k]())[0];
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ob-banner'; b.dataset.obGoto = first;
      b.innerHTML = `<span><b>Mode basique · profil à ${Math.round(n / CORE.length * 100)} %</b><span class="mono">Valeurs estimées. Complète ton profil pour les affiner.</span></span><span class="arr" aria-hidden="true">→</span>`;
      const row = $('#s-jour .hello-row'); if (row) row.after(b);
    }
  }
  function cleanup() {
    effacerTraces();
    // onboarding terminé : la page se recharge pour que tous les écrans partent des vraies données
    if (RELOAD) { TempoRetour.recharge(); return; }
    root.hidden = true; root.classList.remove('out', 'launching'); root.innerHTML = '';
    const r = $('.panel.right'); if (r && notesBackup) { r.innerHTML = notesBackup; notesBackup = null; }
    const ml = $('#mini-label'); if (ml) ml.textContent = 'Aujourd\'hui';
  }
  function showJour(replay) {
    const steplink = $('#steps .steplink[data-tab="jour"]');
    if (steplink && !$('#s-jour').classList.contains('active')) steplink.click();
    else if (replay) { const rp = $('#replay'); if (rp) rp.click(); }
  }
  const speedNow = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s')) || 1;
  // onboarding terminé : réponses et plan gardés sur le téléphone (clé tempo-profil) ; il ne se relance plus
  let RELOAD = false;
  function persist(EP, onglet) {
    RELOAD = true; try { sessionStorage.setItem('tempo-onglet', onglet || 'jour'); } catch (e) {}
    try { localStorage.setItem('tempo-profil', JSON.stringify({ v: 2, at: Date.now(), O: { ...O, gkey: '', connecting: false }, EP: EP || null })); localStorage.removeItem(OB_KEY); } catch (e) {}
  }
  function restore() {
    try { localStorage.removeItem('tempo-plan-avant'); } catch (e) {} // copie du plan d'avant : retirée le 24 déc. 2026, elle ne sert plus
    let j = null; try { j = JSON.parse(localStorage.getItem('tempo-profil') || 'null'); } catch (e) {}
    if (!j || j.v !== 2) return false;
    O = Object.assign(fresh(), j.O); personalize();
    document.dispatchEvent(new Event('tempo-profil-lu'));
    if (O.g && O.g.type) { try { applyPlan(); } catch (e) { console.error(e); } }
    // Nolio connecté avec des séances prévues : le plan affiché est celui du coach, à la place de celui de Tempo
    let N = null; try { N = window.TempoDonnees && window.TempoDonnees.nolioConnecte && window.TempoDonnees.nolioConnecte() ? window.TempoDonnees.planNolioEP() : null; } catch (e) { N = null; }
    if (N && window.TempoPlan && window.TempoPlan.load) { window.TempoPlan.load(N); setNoPlan(false); }
    else if (j.EP && window.TempoPlan && window.TempoPlan.load) { window.TempoPlan.load(j.EP); setNoPlan(false); } else if (!O.g || !O.g.type) setNoPlan(true);
    document.dispatchEvent(new Event('tempo-plan-pret')); // mode simplifié (simple.js) : les écrans se dessinent à partir d'ici
    return true;
  }
  window.TempoProfil = { fait: () => { try { const j = JSON.parse(localStorage.getItem('tempo-profil') || 'null'); return !!(j && j.v === 2); } catch (e) { return false; } } };
  function finish() {
    // réponses modifiées depuis Moi : le plan est refait avec le même objectif et les réponses à jour (avant : il était effacé)
    let EP = null;
    if (O.g && O.g.type && (O.g.type !== 'course' || (O.g.date && gWeeksOf(O.g.date) >= 1)) && window.TempoEngine) {
      rafraichirMesures();
      try { EP = window.TempoEngine.buildPlan(engineInput()); marquerPlan(EP); } catch (e) { console.error(e); EP = null; }
    }
    persist(EP, EP ? 'plan' : 'jour');
    personalize();
    if (!O.g || !O.g.type) setNoPlan(true);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.classList.add('out'); setTimeout(() => { cleanup(); showJour(true); }, 480); return;
    }
    launch();
  }
  /* ---------- ciel étoilé du décollage ---------- */
  const rr = (i) => { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };
  const STARS = () => { let g = ''; for (let i = 0; i < 150; i++) { const big = rr(i + 300) > 0.93; g += `<circle class="ob-star" cx="${(rr(i) * 390).toFixed(1)}" cy="${(rr(i + 99) * 844).toFixed(1)}" r="${big ? 1.6 : (0.5 + rr(i + 7) * 0.8).toFixed(2)}" fill="${big && rr(i + 5) > 0.6 ? '#FFD9C9' : '#F4F1E8'}" style="animation-delay:-${(rr(i + 3) * 3).toFixed(2)}s;animation-duration:${(1.6 + rr(i + 11) * 2.4).toFixed(2)}s"/>`; } return g; };
  const STREAKS = () => { let g = ''; for (let i = 0; i < 46; i++) { g += `<path data-y="${(rr(i + 500) * 1688).toFixed(0)}" data-v="${(0.6 + rr(i + 600) * 0.9).toFixed(2)}" d="M ${(rr(i + 400) * 390).toFixed(1)} 0 v ${(6 + rr(i + 700) * 22).toFixed(0)}" stroke="#F4F1E8" stroke-width="${rr(i + 800) > 0.85 ? 1.4 : 0.8}" stroke-linecap="round" opacity="0"/>`; } return g; };
  const mix = (a, b, t) => '#' + [0, 2, 4].map((o) => Math.round(parseInt(a.substr(o + 1, 2), 16) * (1 - t) + parseInt(b.substr(o + 1, 2), 16) * t).toString(16).padStart(2, '0')).join('');
  /* ---------- préparation du plan + décollage ---------- */
  function launch() {
    const name = O.prenom.trim();
    const basic = CORE.some(([k]) => !DONE[k]());
    const tasks = [
      SDONE() ? (nStrava() ? 'Analyse de ' + nStrava() + ' sortie' + (nStrava() > 1 ? 's' : '') + ' Strava' : 'Lecture de ton archive Strava') : O.fromWatch ? 'Lecture des données de ta montre' : 'Lecture de ton profil',
      basic ? 'Estimation prudente de tes allures' : 'Calcul de tes allures et de tes zones',
      'Préparation de ton espace'
    ];
    root.classList.add('launching');
    root.innerHTML = `
      <div class="ob-launch" id="ob-l">
        <svg class="ob-sky" id="ob-sky" aria-hidden="true" width="390" height="844" viewBox="0 0 390 844"><defs><linearGradient id="ob-skyg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05070D"/><stop offset=".55" stop-color="#0E1424"/><stop offset="1" stop-color="#2A2230"/></linearGradient></defs><rect width="390" height="844" fill="url(#ob-skyg)"/><g id="ob-stars">${STARS()}</g><g id="ob-streaks">${STREAKS()}</g></svg>
        <svg class="ob-bg" aria-hidden="true" width="390" height="844" viewBox="0 0 390 844"><path d="M 110 778 H 280" stroke="#111" stroke-width="1.5"/><path d="M 130 778 V 790 M 260 778 V 790" stroke="#111"/><path d="M 150 762 V 778 M 240 762 V 778" stroke="#A9A69C"/></svg>
        <div class="ob-in">
          <header class="ob-hdr"><span class="ob-wm">Tempo<span>.</span></span><span class="ob-mono ink" id="ob-lt" aria-live="polite">Préparation</span></header>
          <h1 class="ob-h1" style="margin-top:56px">On prépare<br>ton espace${name ? ',<br>' + esc(name) : ''}.</h1>
          <ol class="ob-tasks">${tasks.map((t, i) => `<li data-i="${i}"><i aria-hidden="true"></i><span>${esc(t)}</span></li>`).join('')}</ol>
          <span class="ob-mono" id="ob-lc" style="margin-top:14px"></span>
        </div>
      </div>
      <svg class="ob-fx" aria-hidden="true" width="390" height="844" viewBox="0 0 390 844">
        <path id="ob-trail" d="M 195 844 L 195 844" stroke="#B8300E" stroke-width="2" stroke-linecap="round" fill="none"/>
        <g id="ob-smoke"></g>
        <g id="ob-rocket" transform="translate(195 778)">
          <g id="ob-flame" transform="scale(1 0)">
            <path d="M -9 -18 Q 0 46 9 -18 Z" fill="#B8300E"/>
            <path d="M -4.5 -18 Q 0 20 4.5 -18 Z" fill="#EFEDE6"/>
          </g>
          <rect x="-9" y="-26" width="18" height="9" rx="1.5" fill="#5E5E5A"/>
          <path d="M -14 -46 L -29 -18 L -29 -6 L -14 -22 Z" fill="#B8300E"/>
          <path d="M 14 -46 L 29 -18 L 29 -6 L 14 -22 Z" fill="#B8300E"/>
          <path id="ob-body" d="M -14 -24 L -14 -92 Q -14 -114 0 -132 Q 14 -114 14 -92 L 14 -24 Z" fill="#111111"/>
          <rect x="-14" y="-62" width="28" height="4" fill="#EFEDE6"/>
          <circle cx="0" cy="-88" r="6.5" fill="#EFEDE6" stroke="#5E5E5A" stroke-width="1.5"/>
          <path d="M 0 -24 V 0" stroke="#B8300E" stroke-width="0" />
        </g>
      </svg>`;
    showJour(false);
    const L = $('#ob-l'), rocket = $('#ob-rocket'), flame = $('#ob-flame'), trail = $('#ob-trail'), smoke = $('#ob-smoke'), lt = $('#ob-lt'), lc = $('#ob-lc');
    const sky = $('#ob-sky'), body = $('#ob-body'), streaks = $$('#ob-streaks path');
    const lis = $$('.ob-tasks li');
    const sp = speedNow();
    const CHECK = [0.55, 1.35, 2.15], IGN = 2.55, LIFT = 3.25, END = 5.0;
    const BASE = 778;
    const T0 = performance.now();
    let lifted = false, lastPuff = 0, raf;
    const ease = (p) => p * p * p;
    function puff(x, y, big) {
      if (smoke.childElementCount > 40) smoke.firstElementChild.remove();
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', big ? 9 + Math.random() * 8 : 5 + Math.random() * 5);
      c.setAttribute('fill', Math.random() > 0.5 ? '#DAD7CD' : '#C9C6BC'); c.setAttribute('class', 'ob-puff');
      c.style.setProperty('--dx', ((Math.random() - 0.5) * (big ? 90 : 30)).toFixed(0) + 'px');
      smoke.appendChild(c);
    }
    function frame(now) {
      const t = (now - T0) / 1000 / sp;
      lis.forEach((li, i) => { li.classList.toggle('run', t > CHECK[i] - 0.65 && t <= CHECK[i]); li.classList.toggle('ok', t > CHECK[i]); });
      const done = lis.filter((li) => li.classList.contains('ok')).length;
      lc.textContent = t < IGN ? Math.min(100, Math.round((t / CHECK[2]) * 100)) + ' %' : 'Prêt.';
      lt.textContent = t < IGN ? 'Préparation · ' + done + '/3' : t < LIFT ? 'Allumage' : 'Décollage';
      let y = BASE, shake = 0, f = 0;
      // la nuit tombe pendant l'allumage, les étoiles filent au décollage
      const night = Math.max(0, Math.min(1, (t - (IGN - 0.6)) / 0.8));
      const nE = night * night * (3 - 2 * night);
      sky.style.opacity = nE.toFixed(3);
      L.classList.toggle('night', nE > 0.5);
      body.setAttribute('fill', mix('#111111', '#EFEDE6', nE));
      if (t > LIFT) { const sp2 = Math.pow(Math.min(1, (t - LIFT) / 1.2), 2); streaks.forEach((st) => { const v = +st.dataset.v, yy = ((+st.dataset.y + (t - LIFT) * 1400 * v * (0.3 + sp2)) % 1688) - 844; st.setAttribute('transform', `translate(0 ${yy.toFixed(1)}) scale(1 ${(1 + sp2 * 5 * v).toFixed(2)})`); st.setAttribute('opacity', (0.15 + 0.55 * sp2 * v).toFixed(2)); }); }
      if (t > IGN) {
        f = Math.min(1, (t - IGN) / 0.35) * (0.82 + 0.18 * Math.sin(t * 47));
        if (t < LIFT) { shake = Math.sin(t * 95) * 1.3; if (now - lastPuff > 40 * sp) { puff(195 + (Math.random() - 0.5) * 30, BASE + 6, true); lastPuff = now; } }
      }
      if (t > LIFT) {
        if (!lifted) { lifted = true; const rp = $('#replay'); if (rp) rp.click(); }
        const p = Math.min(1, (t - LIFT) / (END - LIFT - 0.25));
        y = BASE - ease(p) * (BASE + 260);
        f = 1.15 + 0.35 * Math.sin(t * 50);
        if (now - lastPuff > 55 * sp && y > -40) { puff(195 + (Math.random() - 0.5) * 8, y + 26, false); lastPuff = now; }
        const reveal = Math.max(0, Math.min(844, y + 40));
        L.style.clipPath = `inset(0 0 ${(844 - reveal).toFixed(1)}px 0)`;
        trail.setAttribute('d', `M 195 ${Math.max(-50, y + 24).toFixed(1)} L 195 844`);
        trail.style.opacity = String(Math.max(0, 1 - p * 1.1));
      }
      rocket.setAttribute('transform', `translate(${(195 + shake).toFixed(2)} ${y.toFixed(1)})`);
      flame.setAttribute('transform', `scale(1 ${Math.max(0, f).toFixed(3)})`);
      if (t < END) raf = requestAnimationFrame(frame);
      else { root.classList.add('out'); setTimeout(cleanup, 420 * sp); }
    }
    raf = requestAnimationFrame(frame);
  }
  function start(at, reset) {
    if (reset) { O = fresh(); REFS.forEach((r) => { O.refs[r[0]] = { time: '', year: '', dist: '', dplus: '', touched: false }; }); O.g = null; setNoPlan(true); $$('[data-np-text]').forEach((p, i) => { p.textContent = i === 0 ? 'Dis à Tempo ce que tu vises : il construira ton plan à partir de ton profil et de tes données.' : 'Une course, une distance à améliorer ou juste courir régulièrement : c’est toi qui choisis.'; }); $$('[data-np-title]').forEach((h, i) => { h.innerHTML = i === 0 ? 'Pas encore<br>de plan.' : 'Ton plan<br>commence par<br>un objectif.'; }); }
    root.hidden = false; step = null; depuis = reset || at === 'langue' ? null : at || null; render(at || 'langue');
  }
  document.addEventListener('click', (e) => {
    // Moi › Refaire l'onboarding : tout repart de zéro (demande de judo, 18 déc. 2026, séances comprises) ; deux touches pour
    // éviter un effacement par erreur. Réponses, chronos, objectif, plan, test d'effort, chronos officiels et séances effacés ;
    // la connexion à la montre reste.
    // Moi › Exporter mes données (demande de judo, 19 déc. 2026) : un fichier JSON, partagé si le téléphone le permet
    const ex = e.target.closest('[data-export]');
    if (ex) {
      // Android : Chrome ne partage pas un fichier .json (types autorisés : .txt, .csv, images, pdf…). On partage donc
      // le même contenu en .txt, sinon on le télécharge ; et on dit toujours ce qui s'est passé (avant : rien ne bougeait).
      const msg = document.querySelector('#sheet:not([hidden]) [data-export-msg]') || document.querySelector('[data-export-msg]');
      const dire = (t) => { if (msg) { msg.hidden = false; msg.querySelector('span').textContent = t; } };
      let txt = '';
      try { txt = D().exporterDonnees(); } catch (err) { console.error('export', err); dire('Export impossible : ferme et rouvre l’appli pour la mettre à jour, puis réessaie.'); return; }
      if (!txt) { dire('Export impossible : aucune donnée trouvée.'); return; }
      const base = 'tempo-donnees-' + new Date().toISOString().slice(0, 10);
      const telecharger = () => {
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = base + '.json';
        document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
        dire('Fichier enregistré dans tes téléchargements.');
      };
      const fichier = (nom, type) => { try { return typeof File === 'function' ? new File([txt], nom, { type }) : null; } catch (err) { return null; } };
      const fj = fichier(base + '.json', 'application/json'), ft = fichier(base + '.txt', 'text/plain');
      const peut = (f) => { try { return !!(f && navigator.share && navigator.canShare && navigator.canShare({ files: [f] })); } catch (err) { return false; } };
      const f = peut(fj) ? fj : peut(ft) ? ft : null;
      if (!f) { telecharger(); return; }
      dire('Choisis où envoyer le fichier.');
      navigator.share({ files: [f], title: base }).then(() => dire('Fichier envoyé.')).catch((err) => { if (err && err.name === 'AbortError') dire('Envoi annulé.'); else telecharger(); });
      return;
    }
    if (e.target.closest('[data-ob-reset]')) {
      openSheet('Zone sensible', 'Tout effacer ?', `<p><span>Tes réponses, tes chronos, ton objectif, ton plan, ton test d’effort et tes séances sont effacés de ce téléphone.</span> <span>On ne peut pas revenir en arrière.</span></p>
        <p class="body-s"><span>Ta montre reste connectée : elle renvoie tes séances.</span> <span>L’archive Strava est à réimporter.</span></p>
        <div class="ph-act"><button type="button" class="pill ghost" data-export>Exporter mes données d’abord</button><p class="mt-msg" data-export-msg hidden aria-live="polite"><span></span></p><button type="button" class="pill danger" data-ob-effacer>Tout effacer</button></div>`);
      return;
    }
    if (e.target.closest('[data-ob-effacer]')) {
      ['tempo-profil', OB_KEY, 'tempo-test', 'tempo-fcmax', 'coach-results'].forEach((k) => { try { localStorage.removeItem(k); } catch (err) {} });
      try { sessionStorage.removeItem('tempo-onglet'); } catch (err) {}
      Promise.resolve(D().effacerSeances && D().effacerSeances()).catch(() => {}).then(() => TempoRetour.recharge()); return;
    }
    const b = e.target.closest('[data-ob-goto]'); if (b) { start(b.dataset.obGoto, false); return; }
    if (e.target.closest('[data-goal-open]')) { openGoal(); return; }
    if (e.target.closest('[data-absences]')) { openGoal('dispo', '#ob-abs'); return; } // Plan › Jours sans course
    if (e.target.closest('[data-jours]')) { openGoal('dispo'); return; } // Plan › Jours de sortie
    if (e.target.closest('#ob-restart, #ob-mini')) start('langue', true);
  });
  const slow = () => { window.TempoSpeed = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s')) || 1; };
  ['#slowmo', '#mini-slow'].forEach((s) => { const el = $(s); if (el) el.addEventListener('click', () => setTimeout(slow, 0)); });

  // Plan fait ou relevé par la version annulée du 11 déc. 2026 (PLAN_V 16 : niveau relevé par une performance, footings de Daniels) :
  // refait une fois, d'office, au calcul d'avant (choix de judo : « revenir comme au tout début »).
  function retourAvant() {
    let j = null; try { j = JSON.parse(localStorage.getItem('tempo-profil') || 'null'); } catch (e) {}
    const EP = j && j.EP;
    if (!EP || EP.nolio || !(EP.v === 16 || (Array.isArray(EP.releves) && EP.releves.some((x) => x && x.perf)))) return false;
    try { if (sessionStorage.getItem('tempo-retour-17')) return false; sessionStorage.setItem('tempo-retour-17', '1'); } catch (e) { return false; }
    return majPlan();
  }
  // montre reliée depuis Moi, onboarding déjà fait : au retour de la page de la marque, la session est récupérée et la montre notée
  // dans le profil (avant, le retour n'était lu que pendant le premier lancement)
  async function finirConnexion() {
    let marque = null; try { marque = (JSON.parse(localStorage.getItem('coach-sync') || '{}').pending || {}).marque; } catch (e) {}
    if (!marque || (await D().retourMontre().catch(() => 'erreur')) !== 'ok') return;
    try {
      const j = JSON.parse(localStorage.getItem('tempo-profil')), c = JSON.parse(localStorage.getItem('coach-sync')), avant = j.O.brand;
      if (avant && avant !== 'none' && NOMS[avant] && !c.reliees.includes(avant)) { c.reliees.push(avant); localStorage.setItem('coach-sync', JSON.stringify(c)); }
      j.O.brand = marque; localStorage.setItem('tempo-profil', JSON.stringify(j)); localStorage.removeItem(OB_KEY);
    } catch (e) {}
    try { sessionStorage.setItem('tempo-onglet', 'moi'); } catch (e) {}
    D().synchroAuto(true).then(() => TempoRetour.recharge());
  }
  window.TempoOnboarding = { start, openGoal, majPlan, accordMedical, prendreDistance, PLAN_V, state: () => O, engineInput, manque: () => CORE.filter(([k]) => !DONE[k]()) };
  (async () => {
    try { await D().charger(); } catch (e) {}
    // tous les écrans chargés (index.html envoie tempo-pret) avant de remettre le plan en place
    if (!window.TempoPlan) await new Promise((r) => document.addEventListener('tempo-pret', r, { once: true }));
    const fini = window.TempoProfil && window.TempoProfil.fait();
    if (fini) await finirConnexion();
    // un objectif déjà ouvert pendant ce chargement reste à l'écran
    if (fini && restore()) { if (!step) root.hidden = true; retourAvant(); return; }
    const sv = loadState();
    if (sv) {
      start(sv.at, true); Object.assign(O, sv.O, { connecting: false });
      if (sv.at === 'montre' && (O.brand === 'coros' || parPage())) {
        const st = await D().retourMontre().catch(() => 'erreur');
        if (st === 'ok') return syncWatchThen();
        if (st === 'attente') { O.watchErr = NOMS[O.brand] + ' n’a pas encore confirmé l’accès. Réessaie dans un instant.'; }
        else if (st !== 'aucun') O.watchErr = `La connexion à ${NOMS[O.brand]} a expiré : recommence.`;
      }
      rerender(); return;
    }
    start('langue', true);
  })();
})();
