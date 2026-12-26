// Tempo V2 : les textes et chiffres fixes des écrans du prototype, remplacés par ceux de la personne.
// Exécuté avant les scripts des écrans (index.html les charge après TempoDonnees.pret()).
// Règle : une donnée absente ne s'affiche pas (élément masqué ou « — »), jamais un exemple.
import { versEtapes } from '../core/versmontre';
import { DAY } from '../core/util';
import { annulerJour } from '../core/seancedujour.ts';

const $ = (s: string, r: ParentNode = document) => r.querySelector(s) as HTMLElement | null;
const $$ = (s: string, r: ParentNode = document) => [...r.querySelectorAll(s)] as HTMLElement[];
const txt = (s: string, v: string) => { const e = $(s); if (e) e.textContent = v; };
const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const fr = (n: number, d = 0) => (Math.round(n * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',');
export const mmss = (s: number) => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const hms = (s: number) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const FAMC: Record<string, string> = { e: 'facile', q: 'seuil', v: 'vo2', l: 'longue', r: 'repos', race: 'course' };
const FAMT: Record<string, string> = { facile: 'Facile', seuil: 'Seuil', vo2: 'VO2 max', longue: 'Longue', repos: 'Repos', course: 'Course' };

function allure(P: any, p: string): string {
  if (!P) return '';
  if (p === 'E') return `${mmss(P.E[0])}–${mmss(P.E[1])}`;
  return P[p] ? mmss(P[p]) : '';
}
/** Étapes de la séance pour la carte du jour (barres et liste) : minutes, type, consigne. */
export function etapes(day: any, P: any): { m: number; k: string; t: string; s: string }[] {
  const sp = day && day.spec; if (!sp) return [];
  const pm = (p: string) => (p === 'E' ? (P.E[0] + P.E[1]) / 2 : P[p] || P.E[1]);
  const out: { m: number; k: string; t: string; s: string }[] = [];
  for (const g of sp.seq) {
    if (g.k === 'wu') out.push({ m: Math.round((g.km * pm('E')) / 60), k: 'e', t: 'Échauffement', s: `${fr(g.km)} km à ${allure(P, 'E')}/km` });
    else if (g.k === 'cd') out.push({ m: Math.round((g.km * pm('REC')) / 60), k: 'e', t: 'Retour au calme', s: `${fr(g.km)} km très facile` });
    else if (g.k === 'run') out.push({ m: Math.round((g.km * pm(g.p || 'E')) / 60), k: g.p === 'M' || g.p === 'T' ? 'w' : 'e', t: g.label || `${fr(g.km)} km`, s: g.note || `à ${allure(P, g.p || 'E')}/km` });
    else if (g.k === 'strides') out.push({ m: 5, k: 'r', t: `${g.n} lignes droites`, s: '80 m en accélérant, retour en marchant' });
    else if (g.k === 'drills') out.push({ m: 5, k: 'r', t: 'Gammes', s: 'montées de genoux, talons-fesses, pas chassés' });
    else if (g.k === 'walk') out.push({ m: Math.round((g.n * (g.run + g.walk)) / 60), k: 'e', t: 'Course-marche', s: `${g.n} × ${Math.round(g.run / 60)} min de course, ${Math.round(g.walk / 60)} min de marche` });
    else if (g.k === 'rep') {
      const one = g.t ? g.t / 60 : ((g.d / 1000) * pm(g.p)) / 60, rec = g.rec ? (g.rec.t || (g.rec.d ? g.rec.d * 0.34 : 60)) / 60 : 1;
      const nom = g.d ? `${g.d >= 1000 && g.d % 1000 === 0 ? g.d / 1000 + ' km' : g.d + ' m'}` : `${Math.round(g.t / 60) || 1} min`;
      const cible = g.p === 'hill' ? 'en côte, effort fort et contrôlé' : g.p === 'fart' ? 'allègre, au ressenti' : `à ${allure(P, g.p)}/km`;
      for (let i = 0; i < g.n; i++) {
        out.push({ m: Math.max(1, Math.round(one)), k: 'w', t: g.n > 1 ? `${i + 1} / ${g.n} · ${nom}` : nom, s: cible });
        if (i < g.n - 1) out.push({ m: Math.max(1, Math.round(rec)), k: 'r', t: 'Récupération', s: g.rec && g.rec.how === 'marche' ? 'en marchant' : 'en trottinant' });
      }
    }
  }
  return out;
}

/** Montres que Tempo sait relier : identifiant de l'onboarding → nom affiché. */
const MARQUES: Record<string, string> = { coros: 'COROS', garmin: 'Garmin', polar: 'Polar', suunto: 'Suunto' };
/** Aujourd'hui seulement : rappelé quand le plan change (donnees.ts › majPlan), donc tout ce qui est masqué est d'abord remis. */
export function remplirJour(V: any): void {
  // allures de la semaine en cours quand le moteur les donne (les mêmes que dans Plan), sinon celles du plan
  const P0 = V.profil?.EP?.paces || null, P = P0 ? { ...P0, ...(V.plan?.wk?.paces || {}) } : null;
  // état de l'écran : plan en cours, données sans objectif, ou débutant sans montre
  const st = V.plan && V.plan.wk ? 'plan' : V.A ? 'noobj' : 'deb';
  const jour = $('#s-jour'); if (jour) jour.dataset.state = st;
  V.etat = st;

  // disponibilité du jour
  const dp = $('#s-jour .dispo');
  if (dp) {
    if (!V.dispo) { dp.dataset.show = ''; dp.hidden = true; }
    else {
      txt('#s-jour .dispo-num', String(V.dispo.score)); txt('#s-jour .dispo-etat', V.dispo.titre); txt('#s-jour .dispo-side > .body-s', V.dispo.phrase);
      const bt = $('#s-jour .batt'); if (bt) bt.dataset.v = V.dispo.verdict;
      // moment où la récupération sera complète, sous la batterie
      let rc = $('#s-jour .dispo-recup') as HTMLElement | null;
      if (!rc && bt) { rc = document.createElement('span'); rc.className = 'dispo-recup mono'; (bt.closest('.dispo-pied') || bt).after(rc); }
      if (rc) { const dit = V.dispo.recup && !/c’est fait/.test(V.dispo.recup); rc.textContent = dit ? V.dispo.recup : ''; rc.hidden = !dit; }
      const bf = $('#s-jour .batt-fill') as HTMLElement | null; if (bf) bf.style.width = Math.max(0, Math.min(100, V.dispo.score)) + '%';
    }
  }

  // avis médical attendu : dit ici aussi, avant toute séance (avant : seulement dans Plan)
  $('#s-jour .sante-j')?.remove();
  if (V.sante?.bloque) {
    const el = document.createElement('div'); el.className = 'sante-j'; el.setAttribute('role', 'note');
    el.innerHTML = `<p><b>Avis médical attendu.</b> ${V.sante.niveau >= 4 ? '<span>Tu as signalé une douleur à la poitrine ou un malaise.</span> <span>Consulte un médecin avant de courir.</span> <span>Si elle est là maintenant, appelle le 112.</span>' : '<span>Tu as signalé un problème cardiaque, de l’hypertension ou une activité encadrée.</span> <span>Vois ton médecin avant tout effort intense.</span>'}</p><button type="button" class="pill" data-sante-ouvre>J’ai vu mon médecin</button>`;
    $('#s-jour .hello-row')?.after(el);
  }

  // séance du jour et de demain
  const pl = V.plan;
  if (pl && pl.wk) {
    const d = pl.wk.days[pl.jour], dm = pl.jour < 6 ? pl.wk.days[pl.jour + 1] : null;
    txt('#s-jour .sec-h[data-show="plan"] .mono:last-child', `Semaine ${pl.semaine} sur ${pl.total}${pl.phase ? ' · ' + pl.phase.toLowerCase() : ''}`);
    const card = $('#card-today');
    if (card && d) {
      $$('#card-today .card-more, #card-today .profile, #card-today .etapes, #card-today .card-actions, #card-today .card-actions [data-fiche], #card-today .renfo-line').forEach((e) => { e.style.display = ''; });
      $$('#card-today .fait-v, #card-today .adapt-p').forEach((e) => e.remove()); card.classList.remove('faite');
      const lab0 = $('#card-today .row-between .mono'); if (lab0) lab0.textContent = 'Aujourd’hui';
      const fam = FAMC[d.f] || 'facile';
      card.className = card.className.replace(/fam-\S+/, 'fam-' + fam);
      txt('#card-today .fam-tag', ''); const ft = $('#card-today .fam-tag'); if (ft) ft.innerHTML = `<i aria-hidden="true"></i>${FAMT[fam]}`;
      const ct = $('#card-today .card-t'); if (ct) { const parts = String(d.t).split(/\s(?=\d)/); ct.innerHTML = esc(parts[0]) + (parts[1] ? '<br>' + esc(parts.slice(1).join(' ')) : ''); }
      const E0 = P?.E ? (P.E[0] + P.E[1]) / 2 : 0;
      // séance adaptée dans Plan : sans durée enregistrée, elle est estimée à l'allure facile
      const mins = Math.round((d.sec || (d.km || 0) * E0) / 60);
      const main = d.spec?.seq?.find((g: any) => g.k === 'rep') || d.spec?.seq?.find((g: any) => g.k === 'run');
      const kv = $('#card-today .card-kv');
      if (kv) kv.innerHTML = d.cancel ? '' : d.f === 'r' ? '<div><dt class="mono">Aujourd’hui</dt><dd>repos</dd></div>'
        : `<div><dt class="mono">Distance</dt><dd>${fr(d.km)} km</dd></div><div><dt class="mono">Durée</dt><dd>${mins ? mins + ' min' : '—'}</dd></div><div><dt class="mono">Allure</dt><dd>${main && P ? (main.p === 'hill' || main.p === 'fart' ? 'au ressenti' : allure(P, main.p || 'E')) : '—'}</dd></div>`;
      const rl = $('#card-today .renfo-line'); if (rl && !d.renfo) rl.style.display = 'none';
      if (d.f === 'r' || d.cancel) { $$('#card-today .card-more, #card-today .profile, #card-today .card-actions, #card-today .etapes').forEach((e) => { e.style.display = 'none'; }); }
      // séance déjà faite aujourd'hui : la carte le dit, avec ce qui a été couru et le verdict, plus d'envoi vers la montre
      const F = V.faite;
      if (F) {
        card.classList.add('faite');
        const lab = $('#card-today .row-between .mono'); if (lab) lab.innerHTML = '<span>Aujourd’hui</span> · <span>faite</span>';
        if (kv) kv.innerHTML = (d.f === 'r' ? '<div><dt class="mono">Prévu</dt><dd>repos</dd></div>' : `<div><dt class="mono">Prévu</dt><dd>${fr(d.km)} km</dd></div>`)
          + `<div><dt class="mono">Fait</dt><dd>${F.km ? fr(F.km, 1) + ' km' : '—'}</dd></div><div><dt class="mono">Durée</dt><dd>${F.min ? F.min + ' min' : '—'}</dd></div>`;
        $$('#card-today .card-more, #card-today .profile, #card-today .etapes, #card-today .card-actions [data-fiche="fit"]').forEach((e) => { e.style.display = 'none'; });
        const j0 = new Date(new Date().toDateString()).getTime();
        const q = (V.debrief || []).find((x: any) => x.date != null && x.date >= j0 && x.date < j0 + DAY);
        if (q && kv) kv.insertAdjacentHTML('afterend', `<p class="fait-v body-s"><b class="vd-${q.vd}">${esc(q.w)}</b> <span>${esc(q.r)}</span></p>`);
      }
      // séance cochée « faite » ou « pas faite » dans Plan, sans sortie enregistrée
      if (!F && (d.manual || d.skipped) && d.f !== 'r') {
        if (d.manual) card.classList.add('faite');
        const lab = $('#card-today .row-between .mono'); if (lab) lab.innerHTML = `<span>Aujourd’hui</span> · <span>${d.manual ? 'faite' : 'pas faite'}</span>`;
        $$('#card-today .card-more, #card-today .profile, #card-today .etapes, #card-today .card-actions [data-fiche="fit"]').forEach((e) => { e.style.display = 'none'; });
      }
      // séance adaptée dans Plan (douleur, maladie, fatigue, manque de temps) : la raison est dite ici aussi
      if (d.adapted && !F && !d.manual && !V.adaptJour) kv?.insertAdjacentHTML('afterend', `<div class="adapt-j adapt-p"><p class="body-s"><b>Séance adaptée</b> <span>${esc(d.adapted)}</span></p></div>`);
      // séance raccourcie ou reportée par la disponibilité du jour (core/seancedujour.ts), avec retour à la séance prévue
      $('#card-today .adapt-j:not(.adapt-p)')?.remove();
      if (V.adaptJour && !F) {
        const kvx = $('#card-today .card-kv');
        if (kvx) {
          kvx.insertAdjacentHTML('afterend', `<div class="adapt-j"><p class="body-s"><b>${esc(V.adaptJour.titre)}</b> <span>${esc(V.adaptJour.phrase)}</span></p><button type="button" class="adapt-j-undo mono">Garder la séance prévue</button></div>`);
          $('#card-today .adapt-j-undo')?.addEventListener('click', (e) => {
            e.stopPropagation();
            try { const j = JSON.parse(localStorage.getItem('tempo-profil') || 'null'); if (j && j.v === 2 && j.EP && annulerJour(j.EP, Date.now())) localStorage.setItem('tempo-profil', JSON.stringify(j)); } catch { /* */ }
            try { sessionStorage.setItem('tempo-onglet', 'jour'); } catch { /* */ } (window as any).TempoRetour.recharge();
          });
        }
      }
      V.seg = P ? etapes(d, P) : [];
      // « Vers la montre » : la même séance en étapes structurées (core/versmontre.ts), en fichier .fit ou vers le calendrier COROS
      const vm = P && d.f !== 'r' ? versEtapes(d.spec, P) : [];
      V.montre = vm.length ? { nom: String(d.t), etapes: vm, km: d.km, min: Math.round((d.sec || 0) / 60) } : null;
      V.seance = { t: d.t, f: fam, km: d.km, rec: main?.p === 'REC', min: mins, hr: d.spec?.hr || '', zone: d.spec?.zone || '', jour: JOURS[pl.jour], semaine: pl.semaine };
    }
    const mc = $('#s-jour .mini-card');
    if (mc) {
      mc.hidden = !dm;
      if (!dm) { /* dimanche : rien à montrer */ }
      else {
        const fam = FAMC[dm.f] || 'facile'; mc.className = mc.className.replace(/fam-\S+/, 'fam-' + fam);
        txt('#s-jour .mini-card .mono', `Demain · ${JOURS[pl.jour + 1]}`);
        const t = $('#s-jour .mini-card .fam-tag'); if (t) t.innerHTML = `<i aria-hidden="true"></i>${FAMT[fam]}`;
        txt('#s-jour .mini-t', dm.t); txt('#s-jour .mini-v', dm.f === 'r' ? '' : fr(dm.km) + ' km');
        txt('#s-jour .mini-card .body-s', dm.spec?.hr ? `${dm.spec.zone || ''} · ${dm.spec.hr}` : '');
      }
    }
  }

  sansMontre(V);
}

const MOISC = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
/** Sans montre : les sorties notées à la main, dans l'état « débutant » d'Aujourd'hui. */
function sansMontre(V: any): void {
  const h = $('#deb-n'), l = $('#deb-l'); if (!h || !l) return;
  const M = [...(V.manuel || [])].reverse();
  h.textContent = M.length ? `${M.length} sortie${M.length > 1 ? 's' : ''}` : 'aucune pour l’instant';
  l.innerHTML = M.slice(0, 5).map((m: any) => { const d = new Date(m.date); return `<li><span class="mono">${d.getDate()} ${MOISC[d.getMonth()]}</span><b>${m.min} min</b><span>${m.km ? fr(m.km, 1) + ' km' : ''}</span></li>`; }).join('');
  l.hidden = !M.length;
  const p = $('#deb-p'); if (p) p.hidden = !!M.length;
}

export function remplir(V: any): void {
  const now = new Date();
  // en-tête et prénom
  txt('#s-jour .top .mono', now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase()));
  const nom = V.prenom || '';
  const hello = $('#s-jour .hello'); if (hello) hello.innerHTML = `${now.getHours() < 5 ? 'Bonne nuit' : now.getHours() < 12 ? 'Bonjour' : now.getHours() < 18 ? 'Bon après-midi' : 'Bonsoir'} <span class="hi-n">${nom ? esc(nom) + '.' : 'à toi.'}</span>`;
  $$('.avatar, .me-av').forEach((a) => { a.textContent = nom ? nom[0].toUpperCase() : '·'; });
  const mn = $('#s-moi .me-n'); if (mn) mn.textContent = nom || 'Toi';
  remplirJour(V);
  // la phrase du coach : seulement si les séances la justifient
  const coach = $('#s-jour p.coach[data-show="plan"]');
  if (coach) {
    const dbf = V.debrief || []; const q = dbf.filter((x: any) => x.f !== 'facile').slice(0, 2);
    // rien à commenter sans séance mesurée, ni quand la dernière date de plus de 14 jours
    const vieux = !dbf.length || Date.now() - (dbf[0].quand || 0) > 14 * DAY; if (vieux) coach.remove();
    else coach.textContent = q.length && q.every((x: any) => x.vd === 'prod') ? 'Tes deux dernières séances de qualité ont fait leur travail. Garde la même retenue.' : dbf[0].conseil || '';
  }
  // sans données de la montre : pas de titre au-dessus d'une liste vide
  if (!V.cases?.length) { const c = $('#cases'), h = c?.previousElementSibling; if (h?.classList.contains('sec-h')) h.remove(); c?.setAttribute('data-show', ''); }
  const n = (V.debrief || []).length;
  txt('#s-jour .sec-h[data-show="plan"] + .debrief', ''); // (liste remplie par v2.js)
  $$('#s-jour .sec-h').forEach((h) => { const a = h.querySelector('.mono'), b = h.querySelectorAll('.mono')[1]; if (!a || !b) return;
    if (/dernières séances|dernières sorties/.test(a.textContent || '')) b.textContent = n ? `${n} jugée${n > 1 ? 's' : ''}` : 'aucune pour l’instant'; });

  // Progrès : niveau, temps estimés, allures (données de core/analyse)
  const T = (window as any).TEMPO_A;
  const pg = $('#s-progres');
  if (pg) {
    if (!T) { pg.dataset.vide = '1'; ['.pg-n', '.pg-t'].forEach((c) => txt('#s-progres ' + c, '')); $('#s-progres .pg-n')?.removeAttribute('aria-label'); }
    else {
      const env = (T.env || []).slice(-12); const first = env[0]?.v;
      txt('#s-progres .pg-n', fr(T.vdot, 1)); $('#s-progres .pg-n')?.setAttribute('aria-label', 'VDOT ' + fr(T.vdot, 1));
      txt('#s-progres .pg-side > .mono', T.vdotSrc === 'plan' ? 'Niveau de ton plan · VDOT' : 'Ton niveau · VDOT');
      // tendance lue sur la courbe des séances (premier et dernier point), pas sur le chiffre, qui peut venir du plan
      const fin = env.length ? env[env.length - 1].v : null, dv = first != null && fin != null ? fin - first : 0;
      txt('#s-progres .pg-t', env.length < 2 ? '' : Math.abs(dv) < 0.5 ? 'Stable' : dv > 0 ? 'En progrès' : 'En baisse');
      txt('#s-progres .pg-side .body-s', env.length >= 2 ? `${dv >= 0 ? '+' : '−'}${fr(Math.abs(dv), 1)} en ${env.length} mois sur la courbe de tes séances.` : '');
      $$('#s-progres .sec-h .mono').forEach((m) => { if (/^issues du VDOT/.test(m.textContent || '')) m.textContent = 'issues du VDOT ' + fr(T.vdot, 1); });
    }
  }

  // Moi : ce qui est vraiment relié, rien d'inventé
  const O = V.profil?.O || {};
  const g = O.g || {};
  const sous = $('#s-moi .me .body-s');
  if (sous) sous.textContent = [g.type === 'course' ? ({ '5k': '5 km', '10k': '10 km', semi: 'Semi-marathon', mara: 'Marathon', trail: 'Trail' } as any)[g.dist] || 'Course' : g.type ? 'Sans course' : '', g.sessions ? `${g.sessions} sorties par semaine` : '', MARQUES[O.brand] ? 'montre ' + MARQUES[O.brand] : ''].filter(Boolean).join(' · ');
  // Plan › « Jours de sortie » : les vrais jours de l'objectif
  const JC: [string, string][] = [['lu', 'lun'], ['ma', 'mar'], ['me', 'mer'], ['je', 'jeu'], ['ve', 'ven'], ['sa', 'sam'], ['di', 'dim']];
  const jrs = JC.filter(([k]) => (g.days || []).includes(k)).map(([, l]) => l);
  if (jrs.length) txt('#jours-txt', jrs.join(' · ') + (g.sessions ? ` · ${g.sessions} sorties par semaine` : ''));
  // bilan chiffré et groupes : pas encore dans la V2 → masqués plutôt qu'un exemple
  $$('#s-moi .card.bilan, #s-moi .card.defi').forEach((c) => { c.style.display = 'none'; const h = c.previousElementSibling as HTMLElement | null; if (h && h.classList.contains('sec-h')) h.style.display = 'none'; });
  txt('#s-moi .top .r', '');
  const reliees: string[] = V.reliees || [];
  const synchro = V.derniere ? ' · synchro ' + new Date(V.derniere).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  V.services = [...Object.entries(MARQUES).map(([k, nom]) => { const on = !!V.connecte && (reliees.includes(k) || (O.brand === k && (k === 'coros' || k === 'garmin'))); return [nom, on ? 'reliée' + synchro : 'non reliée', on]; }),
    ['Fichiers .fit', 'ajouter des séances exportées de ta montre', false],
    ['Strava', V.strava ? (V.strava.at ? `archive importée le ${new Date(V.strava.at).toLocaleDateString('fr-BE', { day: 'numeric', month: 'short' })}${V.strava.n != null ? ` · ${V.strava.n} courses, ${V.strava.ajoutees} nouvelles` : ''}` : 'archive importée') : 'archive non importée', !!V.strava],
    ['Nolio', V.planNolio ? 'reliée · plan de ton coach affiché' : (() => { try { return JSON.parse(localStorage.getItem('coach-nolio-on') || 'false'); } catch { return false; } })() ? 'reliée · aucune séance prévue' : 'non reliée · plan de ton coach', !!V.planNolio]];
  void hms; void DAY;
}
