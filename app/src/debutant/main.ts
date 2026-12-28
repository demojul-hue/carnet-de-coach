// Mode débutant de Tempo (demandes de judo, 26 et 28 déc. 2026) : appli à part, servie par debutant.html, du premier pas au 10 km.
// Quatre rubriques (Aujourd'hui, Programme, Progrès, Apprendre), des séances et du renforcement guidés à la voix.
// Calculs : core/debutant.ts et core/renfodebutant.ts (testés). Écrans du parcours : parcours.ts ; morceaux communs : pieces.ts ;
// textes : textes.ts. Données : clé « tempo-debutant » ; chaque sortie est aussi écrite dans les sorties notées à la main
// (IndexedDB « data ».manuel), pour ne rien perdre en passant à un autre mode.
import * as D from '../core/debutant.ts';
import type { Bloc } from '../core/debutant.ts';
import { derouler, EXOS, type PasR } from '../core/renfodebutant.ts';
import { exporter } from '../core/sauvegarde.ts';
import * as G from './gps.ts';
import * as Pa from './parcours.ts';
import { bande, btn, consigne, court, deroule, esc, km, legende, ligne, quand } from './pieces.ts';
import { articles, duree, ETAPES_TXT, EXO_TXT, GENRES, groupes, jourNom, L, LANGUE, loc, mettreLangue, mn, mots, nb, ROUT, santeQ, sources, type Langue } from './textes.ts';
import * as V from './voix.ts';

const CLE = 'tempo-debutant', CLE_SEANCE = 'tempo-debutant-seance';
const lire = (k: string): any => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const ecrire = (k: string, v: unknown) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage plein ou refusé */ } };
const root = document.getElementById('app')!;

/* ------------------------------------------------------------ état */
let E: D.Etat | null = D.lireEtat(lire(CLE));
const garder = (e: D.Etat) => { E = e; ecrire(CLE, e); };
let onglet: 'jour' | 'programme' | 'progres' | 'apprendre' = 'jour';
type Page = { p: string; id?: string };
let pile: Page[] = [];
let S: D.Course | null = lire(CLE_SEANCE);
if (S && (!Array.isArray(S.blocs) || typeof S.debut !== 'number' || Date.now() - S.debut > 6 * 36e5)) { S = null; ecrire(CLE_SEANCE, null); }
/** Questions du premier lancement, puis réponses après une séance. */
let Q: { i: number; prenom: string; niveau: number | null; but: D.But | null; jours: number[]; sante: string[]; rien: boolean; msg: string } = { i: 0, prenom: '', niveau: null, but: null, jours: [0, 2, 5], sante: [], rien: false, msg: '' };
let apres: { id: string; etape: 'effort' | 'mal' | 'fin' | 'alerte'; mal: boolean } | null = null;
let ecranOk = true;
/** Renforcement en cours : la même horloge que la séance, avec un exercice par bloc. */
let W: { r: D.Routine; pas: PasR[]; c: D.Course } | null = null;
/** Saisie en cours : sortie ajoutée, distance, course prévue. */
let A: { type: 'course' | 'marche'; hier: boolean; err: string } = { type: 'course', hier: false, err: '' };
let gpsRefus = false;

/* langue : celle de Tempo si elle est choisie, sinon celle du téléphone ; français et anglais seulement */
{ const l = lire('coach-lang') || (navigator.language || 'fr').slice(0, 2).toLowerCase(); mettreLangue(l === 'fr' ? 'fr' : 'en'); }
const FONDS = ['auto', 'papier', 'nuit'] as const;
const fondLu = () => { try { const b = localStorage.getItem('tempo-bg') || 'auto'; return b === 'auto' || b === 'nuit' ? b : 'papier'; } catch { return 'auto'; } };
const sombre = matchMedia('(prefers-color-scheme: dark)');
function fond() {
  const b = fondLu(), nuit = b === 'nuit' || (b === 'auto' && sombre.matches); document.documentElement.dataset.fond = nuit ? 'nuit' : 'clair';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', S && !apres && enCourse() ? '#B8300E' : nuit ? '#0E1118' : '#F2F0EA');
}
sombre.addEventListener('change', fond);

/* ------------------------------------------------------------ données partagées avec la version complète */
const base = (): Promise<IDBDatabase> => new Promise((ok, ko) => { const r = indexedDB.open('carnet-coach', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
async function donnees(change?: (d: any) => void): Promise<any> {
  const db = await base();
  try {
    return await new Promise((ok, ko) => { const t = db.transaction('kv', change ? 'readwrite' : 'readonly'), s = t.objectStore('kv'), q = s.get('data'); let d: any = null;
      q.onsuccess = () => { d = q.result; if (change) { d = d && Array.isArray(d.runs) ? d : { runs: [], other: [], lastDate: 0 }; change(d); s.put(d, 'data'); } }; t.oncomplete = () => ok(d); t.onerror = () => ko(t.error); });
  } finally { db.close(); }
}
const EFFORT: Record<D.Ressenti, number> = { facile: 2, bien: 3, dur: 5 };
/** Recopie une séance dans les sorties notées à la main ; jamais bloquant. */
const recopier = (f: D.Faite | null, id: string) => { void donnees((d) => { d.manuel = (d.manuel || []).filter((m: any) => m.id !== id); if (f) d.manuel.push({ id, date: f.date, min: f.min, km: f.km ?? null, rpe: f.ressenti ? EFFORT[f.ressenti] : null }); }).catch(() => {}); };

/* ------------------------------------------------------------ morceaux d'écran */
const leconDuJour = () => { const A = articles(); return A[Math.min(E!.F.length, 1e4) % A.length]; };
const lecon = () => { const a = leconDuJour(); return `<button type="button" class="lecon" data-a="article" data-id="${a.id}"><small>${L('À savoir', 'Good to know')}</small><b>${a.titre}</b><span>${a.court}</span></button>`; };

/* ------------------------------------------------------------ premier lancement */
const ETAPES = ['bienvenue', 'prenom', 'niveau', 'but', 'jours', 'sante', 'pret'] as const;
const NIV = (): [number, string][] => [[0, L('Moins d’une minute, ou je ne sais pas', 'Less than a minute, or I don’t know')], [1, L('Quelques minutes', 'A few minutes')], [2, L('Entre 5 et 15 minutes', '5 to 15 minutes')], [3, L('Entre 15 et 30 minutes', '15 to 30 minutes')], [4, L('30 minutes ou plus', '30 minutes or more')]];
const BUTS = (): [D.But, string, string][] => (['30min', '5k', '10k', 'forme'] as D.But[]).filter((b) => !(b === '30min' && Q.niveau === 4)).map((b) => [b, ...Pa.BUT_TXT()[b]]);
const choix = <T,>(a: string, l: [T, string, string?][], v: T | null) => `<div class="choix" role="radiogroup">${l.map(([k, t, s]) => `<button type="button" role="radio" aria-checked="${k === v}" data-a="${a}" data-v="${k}"><span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span></button>`).join('')}</div>`;
const jours7 = (j: number[]) => `<div class="j7" role="group" aria-label="${L('Jours de séance', 'Session days')}">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<button type="button" data-a="jour7" data-v="${i}" aria-pressed="${j.includes(i)}" aria-label="${jourNom(i)}">${jourNom(i).slice(0, 2)}</button>`).join('')}</div>`;
const joursPhrase = (j: number[]) => (D.joursValides(j, j.length as 2 | 3) && j.length >= 2 ? j.map(jourNom).join(', ').replace(/, ([^,]*)$/, L(' et $1', ' and $1')) : '');
const santeListe = (c: string[]) => `<div class="coche">${santeQ().map(([k, t]) => `<button type="button" role="checkbox" aria-checked="${c.includes(k)}" data-a="sante" data-v="${k}"><i aria-hidden="true"></i><span>${t}</span></button>`).join('')}</div>`;
const etatDeQ = (): D.Etat => { const e = D.nouveau({ prenom: Q.prenom.trim().slice(0, 40), but: Q.but || '30min', niveau: (Q.niveau ?? 0) as 0, jours: Q.jours, sante: Q.sante.filter((k) => k !== 'blessure'), accord: null, cree: Date.now(), voix: true, gps: true }); return { ...e, douleur: Q.sante.includes('blessure') ? Date.now() : null }; };
const finPrevue = (e: D.Etat) => { const C = D.calendrier(e, Date.now()); return new Date(C[C.length - 1].date).toLocaleDateString(loc(), { day: 'numeric', month: 'long' }); };
function accueil(): string {
  const e = ETAPES[Q.i]; let h = '', c = '', ok = true, txt = L('Continuer', 'Continue');
  if (e === 'bienvenue') {
    h = L('Tu débutes ? C’est ici.', 'New to running? Start here.'); txt = L('Commencer', 'Start');
    c = `<ol class="trois"><li><b>${L('Un vrai programme, à ton niveau.', 'A real programme, at your level.')}</b> ${L('De la première minute jusqu’à 30 minutes, 5 km ou 10 km.', 'From the first minute to 30 minutes, 5K or 10K.')}</li><li><b>${L('Une voix qui te guide.', 'A voice that guides you.')}</b> ${L('Quand courir, quand marcher, et la distance parcourue.', 'When to run, when to walk, and how far you went.')}</li><li><b>${L('Des jambes plus solides.', 'Stronger legs.')}</b> ${L('Dix minutes de renforcement, sans matériel.', 'Ten minutes of strength work, no equipment.')}</li></ol>`;
  } else if (e === 'prenom') { h = L('Comment tu t’appelles ?', 'What’s your name?'); c = `<label class="sr" for="q-prenom">${L('Prénom', 'First name')}</label><input id="q-prenom" class="champ" maxlength="40" autocomplete="given-name" value="${esc(Q.prenom)}" placeholder="${L('Ton prénom', 'Your first name')}">`; if (!Q.prenom.trim()) txt = L('Passer', 'Skip'); }
  else if (e === 'niveau') {
    h = L('Aujourd’hui, tu peux courir combien de temps ?', 'How long can you run today?'); ok = Q.niveau != null;
    c = `<p class="aide">${L('Tout doucement, sans t’arrêter. Au hasard, c’est très bien.', 'Very slowly, without stopping. A guess is fine.')}</p>${choix('niveau', NIV(), Q.niveau)}${Q.niveau === 4 ? `<div class="note"><b>${L('Tu as déjà une bonne base.', 'You already have a good base.')}</b><p>${L('Ici, tu peux viser un 5 km ou un 10 km. Pour un chrono, ou avec une montre, prends le mode pro.', 'Here you can aim for a 5K or a 10K. For a target time, or with a watch, choose pro mode.')}</p>${btn('complete', L('Ouvrir le mode pro', 'Open pro mode'), 'b2', 'data-v="pro"')}</div>` : ''}`;
  } else if (e === 'but') { h = L('Tu voudrais arriver à quoi ?', 'What would you like to reach?'); ok = !!Q.but; c = choix('but', BUTS(), Q.but); }
  else if (e === 'jours') {
    h = L('Quels jours ?', 'Which days?'); ok = !!joursPhrase(Q.jours);
    c = `<p class="aide">${L('Deux ou trois jours, avec toujours un jour de repos entre deux.', 'Two or three days, always with a rest day in between.')}</p>${jours7(Q.jours)}<p class="j7-p" aria-live="polite">${ok ? joursPhrase(Q.jours) : L('Choisis au moins deux jours.', 'Choose at least two days.')}</p><p class="aide">${L('Compte 30 à 45 minutes par séance. Tu pourras changer quand tu veux.', 'Allow 30 to 45 minutes per session. You can change this any time.')}</p>`;
  } else if (e === 'sante') {
    h = L('Ta santé d’abord.', 'Your health first.'); ok = Q.rien || Q.sante.length > 0;
    c = `<p class="aide">${L('Coche ce qui te concerne. Ça reste sur ton téléphone.', 'Tick what applies to you. It stays on your phone.')}</p><div class="coche"><button type="button" role="checkbox" class="rien" aria-checked="${Q.rien}" data-a="rien"><i aria-hidden="true"></i><span>${L('Rien de tout ça', 'None of these')}</span></button></div>${santeListe(Q.sante)}<p class="aide">${L('Tu reprends le sport après 35 ans (homme) ou 45 ans (femme) ? Un bilan chez ton médecin est conseillé avant de commencer.', 'Taking up sport again after 35 (men) or 45 (women)? A check-up with your doctor is advised before you start.')}</p>`;
  } else {
    const x = etatDeQ(), P = D.programme(x), j = D.aujourdhui(x, Date.now()), o = D.permis(x.R).quoi;
    txt = L('C’est parti', 'Let’s go');
    if (o === 'rien') { h = L('Vois d’abord un médecin.', 'See a doctor first.'); c = `<p class="gros">${L('Avec ce que tu as coché, ne cours pas avant son accord. Ton programme t’attend ici.', 'Given what you ticked, don’t run until they agree. Your programme will wait for you here.')}</p>`; txt = L('J’ai compris', 'I understand'); }
    else {
      h = Q.prenom.trim() ? L(`${esc(Q.prenom.trim())}, ton programme est prêt.`, `${esc(Q.prenom.trim())}, your programme is ready.`) : L('Ton programme est prêt.', 'Your programme is ready.');
      c = o === 'marche' ? `<p class="gros">${L('On commence par marcher. La course viendra quand ton médecin sera d’accord.', 'We’ll start by walking. Running will come when your doctor agrees.')}</p>`
        : `${Pa.escalier(P, -1)}<p class="gros">${L(`${nb(P.length, 'semaine', 'week')}, ${Q.jours.length} séances par semaine. Tu passes de ${mn(P[0].long)} à ${mn(P[P.length - 1].long)} de course sans t’arrêter.`, `${nb(P.length, 'semaine', 'week')}, ${Q.jours.length} sessions a week. You go from ${mn(P[0].long)} to ${mn(P[P.length - 1].long)} of running without stopping.`)}</p>`;
      if (x.douleur != null) c += `<p class="aide">${L('Tu as mal en ce moment : on commence quand la douleur est partie.', 'Something hurts at the moment: we’ll start when the pain has gone.')}</p>`;
      else if (j.type === 'seance' || j.type === 'repos') c += `<p class="aide">${L('Première séance : ', 'First session: ')}<b>${j.type === 'seance' ? quand(Date.now()) : quand(j.prochaine)}</b>.${o === 'course' ? ` ${L('Dernière : ', 'Last one: ')}<b>${finPrevue(x)}</b>.` : ''}</p>`;
    }
  }
  return `<main class="q" data-etape="${e}"><header class="q-h">${Q.i ? `<button type="button" class="ic" data-a="q-ret" aria-label="${L('Retour', 'Back')}">‹</button>` : langues()}<span class="q-pts" aria-hidden="true">${ETAPES.slice(1).map((_, i) => `<i class="${i < Q.i ? 'on' : ''}"></i>`).join('')}</span></header>
    <h1 tabindex="-1">${h}</h1><div class="q-c">${c}</div><footer>${btn('q-suite', txt, 'b1', ok ? '' : 'disabled')}${e === 'bienvenue' ? btn('complete', L('Je cours déjà', 'I already run'), 'lien', 'data-v="pro"') : ''}</footer></main>`;
}
const langues = () => `<span class="seg" role="group" aria-label="Langue · Language">${(['fr', 'en'] as Langue[]).map((l) => `<button type="button" data-a="langue" data-v="${l}" aria-pressed="${LANGUE === l}">${l.toUpperCase()}</button>`).join('')}</span>`;

/* ------------------------------------------------------------ Aujourd'hui */
function ecranJour(): string {
  const e = E!, j = D.aujourdhui(e, Date.now()), P = D.position(e), nom = e.R.prenom ? L(`Bonjour ${esc(e.R.prenom)}`, `Hello ${esc(e.R.prenom)}`) : new Date().toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' });
  const now = Date.now(), tete = (h: string, k = '') => `${Pa.bandeau(e, now)}<p class="k">${k || nom}</p><h1 tabindex="-1">${h}</h1>`;
  const v = D.verdict(e, now), epreuve = v && v.jours >= 0 && v.jours <= 60 ? ligne('page', esc(e.course!.nom) || L(`Ma course de ${km(e.course!.km)}`, `My ${km(e.course!.km)} race`), v.jours ? L(`dans ${nb(v.jours, 'jour', 'day')}`, `in ${nb(v.jours, 'jour', 'day')}`) : L('aujourd’hui', 'today'), 'data-v="course"') : '';
  const ou = (s: number, k: number) => L(`Semaine ${s + 1} · séance ${k + 1} sur ${P.semaines[s].n}`, `Week ${s + 1} · session ${k + 1} of ${P.semaines[s].n}`);
  if (j.type === 'medecin') return tete(L('Vois d’abord un médecin.', 'See a doctor first.')) + `<p class="gros">${L('Une douleur dans la poitrine ou un malaise, ça se vérifie avant de courir. Ton programme t’attend.', 'Chest pain or fainting needs checking before you run. Your programme will wait for you.')}</p>${btn('accord', L('Mon médecin est d’accord', 'My doctor agrees'), 'b2')}<p class="aide">${L('Si ça t’arrive maintenant : appelle le 15 ou le 112.', 'If it’s happening now: call 112, or your local emergency number.')}</p>`;
  if (j.type === 'douleur') return tete(L('On laisse passer la douleur.', 'Let the pain pass.')) + `<p class="gros">${L('Ne cours pas tant que tu as mal. Tu ne perds rien : ton programme t’attend.', 'Don’t run while it hurts. You lose nothing: your programme is waiting.')}</p>${j.jours >= 7 ? `<div class="note"><b>${L(`Ça fait ${nb(j.jours, 'jour', 'day')}.`, `It’s been ${nb(j.jours, 'jour', 'day')}.`)}</b><p>${L('Montre cette douleur à un médecin ou à un kiné.', 'Show this pain to a doctor or a physio.')}</p></div>` : ''}${btn('plusmal', L('Je n’ai plus mal', 'It no longer hurts'), 'b1')}${ligne('article', L('Courbature ou blessure ?', 'Sore or injured?'), '', 'data-id="courbatures"')}`;
  if (j.type === 'fini') { const g = D.progres(e); return tete(L('Tu l’as fait.', 'You did it.')) + `<p class="gros">${g.longue > g.depart ? L(`Au début, tu courais ${mn(g.depart)}. Maintenant, tu cours ${mn(g.longue)} sans t’arrêter.`, `At the start, you ran for ${mn(g.depart)}. Now you run for ${mn(g.longue)} without stopping.`) : L(`Tu cours ${mn(g.longue)} sans t’arrêter.`, `You run for ${mn(g.longue)} without stopping.`)}</p><h2>${L('Et maintenant ?', 'What next?')}</h2>${Pa.objectif(e, true)}${btn('entretien', L('Garder ce niveau', 'Keep this level'), 'b2')}${ligne('page', L('Voir les autres modes de Tempo', 'See Tempo’s other modes'), '', 'data-v="complete"')}`; }
  const w = P.semaines[j.semaine], c = consigne(j.blocs), g = j.genre ? GENRES()[j.genre] : null, r = D.resume(j.blocs), m = Math.round(D.courses(j.blocs).reduce((a, x) => a + x, 0)), k = j.marche ? L('En attendant l’accord de ton médecin', 'Until your doctor agrees') : P.fini ? L('Tu gardes ton niveau', 'Keeping your level') : ou(j.semaine, j.k);
  if (j.type === 'seance' && j.recul) return tete(L('Content de te revoir.', 'Good to see you again.')) + `<p class="gros">${L('Tu n’as pas couru depuis un moment. Pour tes jambes, mieux vaut reprendre un peu plus bas.', 'You haven’t run for a while. For your legs, it’s better to start again a little lower.')}</p>${btn('reculer', L(`Reprendre à la semaine ${j.semaine - j.recul + 1}`, `Restart from week ${j.semaine - j.recul + 1}`), 'b1', `data-v="${j.recul}"`)}${btn('garder', L('Continuer où j’en étais', 'Carry on where I was'), 'b2')}`;
  if (j.type === 'seance') {
    const note = j.retard ? L('Elle t’attendait. Tu n’as rien perdu.', 'It was waiting for you. You haven’t lost anything.') : '';
    return tete(c.h, k) + `<div class="carte">${g ? `<p class="tag">${g.t}</p>` : ''}<p>${c.p}</p>${bande(j.blocs)}${j.marche ? '' : legende()}${g ? `<dl class="fait"><div><dt>${L('En tout', 'In total')}</dt><dd>${r.min} min</dd></div><div><dt>${L('De course', 'Running')}</dt><dd>${m} min</dd></div><div><dt>${L('Effort', 'Effort')}</dt><dd>${g.e}</dd></div></dl>` : ''}</div>${note ? `<p class="aide">${note}</p>` : ''}${btn('avant', L('Commencer', 'Start'), 'b1')}<div class="cote">${btn('deja', L('Je l’ai déjà faite', 'I’ve already done it'), 'lien')}${g ? btn('detail', L('Tout le détail', 'Full details'), 'lien', `data-id="${j.semaine}-${j.k}"`) : ''}</div>${epreuve}${j.marche ? '' : lecon()}${j.marche ? ligne('accord', L('Mon médecin est d’accord pour que je coure', 'My doctor agrees that I can run')) : conseilMedecin()}`;
  }
  const R = D.renfoDuJour(e, now);
  return tete(j.faite ? L('C’est fait. Repose-toi.', 'Done. Now rest.') : L('Aujourd’hui, repos.', 'Rest day.')) + `<p class="gros">${L('Ton corps devient plus solide quand tu te reposes.', 'Your body gets stronger while you rest.')}</p>
    ${R && !j.faite ? Pa.carteRenfo(R) : ''}<button type="button" class="carte se" ${j.marche ? 'data-a="avant" disabled' : `data-a="detail" data-id="${j.semaine}-${j.k}"`}><small>${L('Prochaine séance', 'Next session')}<span>${r.min} min</span></small><b class="maj">${quand(j.prochaine)}</b><span>${g ? `${g.t} · ` : ''}${j.marche ? c.h : court(j.blocs)}</span>${bande(j.blocs)}</button>${j.possible ? btn('avant', L('Je préfère la faire aujourd’hui', 'I’d rather do it today'), 'b2') : ''}${epreuve}${lecon()}`;
}
const conseilMedecin = () => (D.permis(E!.R).conseil ? `<p class="aide">${L('Tu suis un traitement ou une maladie : parle de ce programme à ton médecin.', 'You have a condition or take medication: tell your doctor about this programme.')}</p>` : '');

const joursCourts = (j: number[]) => j.map((i) => jourNom(i).slice(0, 3)).join(', ');

/* ------------------------------------------------------------ Apprendre */
const ecranApprendre = () => `<h1 tabindex="-1">${L('Apprendre.', 'Learn.')}</h1>
  <button type="button" class="carte re" data-a="page" data-v="renfo"><span><small>${L('Sans matériel', 'No equipment')}</small><b>${L('Renforcement', 'Strength')}</b><span>${L('Quatre routines de 5 à 10 minutes, montrées et guidées.', 'Four 5 to 10 minute routines, shown and guided.')}</span></span>${Pa.figure('chaise', 84)}</button>
  <button type="button" class="urgence" data-a="page" data-v="alerte"><b>${L('Quand s’arrêter tout de suite', 'When to stop right away')}</b><span>${L('À lire une fois, avant de courir.', 'Read it once, before you run.')}</span></button>
  ${groupes().map(([g, t]) => `<h2>${t}</h2>${articles().filter((a) => a.groupe === g).map((a) => ligne('article', a.titre, '', `data-id="${a.id}"`)).join('')}`).join('')}
  <h2>${L('Pour comprendre les autres', 'Understanding others')}</h2>${ligne('page', L('Les mots des coureurs', 'Runners’ words'), '', 'data-v="mots"')}${ligne('page', L('Comment marche cette appli', 'How this app works'), '', 'data-v="appli"')}${ligne('page', L('D’où viennent ces conseils', 'Where this advice comes from'), '', 'data-v="sources"')}`;

/* ------------------------------------------------------------ pages */
const alerteTxt = () => `<p class="gros">${L('Arrête-toi et demande de l’aide si tu ressens :', 'Stop and ask for help if you feel:')}</p><ul class="puces"><li>${L('une douleur ou un poids dans la poitrine, le bras ou la mâchoire', 'pain or pressure in your chest, arm or jaw')}</li><li>${L('un malaise, la tête qui tourne', 'faint or dizzy')}</li><li>${L('le cœur qui bat de façon irrégulière', 'your heart beating irregularly')}</li><li>${L('un manque d’air qui ne passe pas en marchant', 'breathlessness that doesn’t ease when you walk')}</li></ul><a class="b1" href="tel:112">${L('Appeler le 112', 'Call 112')}</a><p class="aide">${L('En France, tu peux aussi appeler le 15.', 'In France you can also call 15.')} ${L('Même si ça passe, parles-en à un médecin avant de recourir.', 'Even if it passes, talk to a doctor before running again.')}</p>`;
let avis: 'vide' | 'envoi' | 'ok' | string = 'vide';
const PAGES: Record<string, () => [string, string]> = {
  course: () => Pa.course(E!, Date.now(), A.err),
  objectif: () => [L('Mon objectif.', 'My goal.'), `<p class="gros">${L('Le programme se refait à partir de ce que tu sais déjà courir. Tes séances restent.', 'The programme is rebuilt from what you can already run. Your sessions stay.')}</p>${Pa.objectif(E!, false)}`],
  agenda: () => [L('Dans mon agenda.', 'In my calendar.'), Pa.agenda()],
  etapes: () => [L('Tes étapes.', 'Your milestones.'), Pa.etapes(E!)],
  ajout: () => [L('Ajouter une sortie.', 'Add an outing.'), Pa.ajout(A.type, A.hier, A.err)],
  renfo: () => [L('Renforcement.', 'Strength.'), Pa.renfo(E!, Date.now())],
  avant: () => { const j = D.aujourdhui(E!, Date.now()), b = 'blocs' in j ? j.blocs : [];
    return [L('Avant de partir.', 'Before you go.'), `<ol class="trois"><li><b>${L('Monte le son.', 'Turn up the sound.')}</b> ${L('La voix te dit quand courir et quand marcher.', 'The voice tells you when to run and when to walk.')}</li><li><b>${L('Garde l’écran allumé.', 'Keep the screen on.')}</b> ${L('Si tu verrouilles le téléphone, la voix se tait.', 'If you lock the phone, the voice goes quiet.')}</li><li><b>${L('Va très lentement.', 'Go very slowly.')}</b> ${L('Tu dois pouvoir parler en courant.', 'You should be able to talk while running.')}</li></ol>${G.gpsDispo() ? `<div class="li"><span>${L('Mesurer la distance', 'Measure distance')}<small>${gpsRefus ? L('Ton téléphone refuse la position. Autorise-la dans ses réglages.', 'Your phone refuses location. Allow it in its settings.') : L('Avec le GPS. Ton trajet n’est ni gardé ni envoyé.', 'With GPS. Your route is neither kept nor sent.')}</small></span><button type="button" class="sw" role="switch" aria-checked="${E!.R.gps}" data-a="gps" aria-label="${L('Mesurer la distance', 'Measure distance')}"><i></i></button></div>` : ''}${V.voixDispo() ? btn('essai', L('Essayer la voix', 'Try the voice'), 'b2') : ''}${btn('go', L(`Démarrer · ${D.resume(b).min} min`, `Start · ${D.resume(b).min} min`), 'b1')}`]; },
  jours: () => [L('Tes jours.', 'Your days.'), `<p class="aide">${L('Deux ou trois jours, avec toujours un jour de repos entre deux.', 'Two or three days, always with a rest day in between.')}</p>${jours7(Q.jours)}<p class="j7-p" aria-live="polite">${joursPhrase(Q.jours) || L('Choisis au moins deux jours.', 'Choose at least two days.')}</p>${Q.jours.length !== E!.R.jours.length && joursPhrase(Q.jours) && D.position(E!).k ? `<p class="aide">${L('Le nombre de séances change : ta semaine en cours repart à sa première séance.', 'The number of sessions changes: your current week starts again at its first session.')}</p>` : ''}${btn('jours-ok', L('Enregistrer', 'Save'), 'b1', joursPhrase(Q.jours) ? '' : 'disabled')}`],
  journal: () => [L('Ton journal.', 'Your log.'), Pa.journal(E!)],
  refaire: () => { const P = D.position(E!), av = P.i > 0;
    return [L('Refaire une semaine.', 'Repeat a week.'), `<p class="gros">${L('Autant de fois que tu veux. Ce n’est pas un échec : c’est comme ça qu’on progresse sans se blesser.', 'As many times as you like. It isn’t failing: it’s how you progress without getting hurt.')}</p>${btn('refaire-ok', P.k || !av ? L(`Ajouter une deuxième semaine ${P.i + 1}`, `Add a second week ${P.i + 1}`) : L(`Refaire la semaine ${P.i}`, `Repeat week ${P.i}`), 'b1')}${av ? btn('reculer', L(`Repartir au début de la semaine ${P.i}`, `Go back to the start of week ${P.i}`), 'b2', 'data-v="1"') : ''}`]; },
  mots: () => [L('Les mots des coureurs.', 'Runners’ words.'), `<p class="aide">${L('Tu n’en as pas besoin pour courir. C’est pour comprendre les autres.', 'You don’t need them to run. They’re for understanding others.')}</p><dl class="mots">${mots().map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`],
  appli: () => [L('Comment ça marche.', 'How it works.'), `<div class="texte"><h2>${L('Aujourd’hui', 'Today')}</h2><p>${L('Ta séance du jour, ou ton jour de repos. Touche « Commencer », puis écoute.', 'Today’s session, or your rest day. Tap “Start”, then listen.')}</p><h2>${L('Et si je rate une séance ?', 'What if I miss a session?')}</h2><p>${L('Elle t’attend. Le programme avance quand tu fais tes séances, pas quand les jours passent.', 'It waits for you. The programme moves on when you do your sessions, not when days go by.')}</p><h2>${L('Et si c’est trop dur ?', 'What if it’s too hard?')}</h2><p>${L('Dis-le après la séance : Tempo te propose de refaire la semaine. Trop facile trois fois de suite ? Il te propose d’avancer.', 'Say so after the session: Tempo offers to repeat the week. Too easy three times in a row? It offers to move on.')}</p><h2>${L('Et la distance ?', 'What about distance?')}</h2><p>${L('Le GPS du téléphone la mesure pendant la séance. Tu peux aussi l’écrire après, dans Progrès.', 'Your phone’s GPS measures it during the session. You can also enter it afterwards, in Progress.')}</p><h2>${L('Il me faut une montre ?', 'Do I need a watch?')}</h2><p>${L('Non. Ton téléphone suffit, dans la main, une poche ou un brassard.', 'No. Your phone is enough, in your hand, a pocket or an armband.')}</p></div>`],
  sources: () => [L('D’où viennent ces conseils.', 'Where this advice comes from.'), `<div class="texte">${sources().map((s) => `<h2 translate="no">${s.u ? `<a href="${s.u}" target="_blank" rel="noopener">${s.c}</a>` : s.c}</h2><p>${s.use}</p>`).join('')}<p class="aide">${L('Tempo ne remplace pas un médecin.', 'Tempo is not a substitute for a doctor.')}</p></div>`],
  alerte: () => [L('Quand s’arrêter tout de suite.', 'When to stop right away.'), alerteTxt()],
  reglages: () => [L('Réglages.', 'Settings.'), `<label class="cp"><span>${L('Prénom', 'First name')}</span><input id="r-prenom" class="champ" maxlength="40" autocomplete="given-name" value="${esc(E!.R.prenom)}"></label>
    ${ligne('page', L('Mes jours', 'My days'), joursCourts(E!.R.jours), 'data-v="jours"')}
    <div class="li"><span>${L('Voix pendant la séance', 'Voice during sessions')}</span><button type="button" class="sw" role="switch" aria-checked="${E!.R.voix}" data-a="voix" aria-label="${L('Voix pendant la séance', 'Voice during sessions')}"><i></i></button></div>
    ${G.gpsDispo() ? `<div class="li"><span>${L('Mesurer la distance (GPS)', 'Measure distance (GPS)')}</span><button type="button" class="sw" role="switch" aria-checked="${E!.R.gps}" data-a="gps" aria-label="${L('Mesurer la distance', 'Measure distance')}"><i></i></button></div>` : ''}${ligne('page', L('Mon objectif', 'My goal'), '', 'data-v="objectif"')}
    <div class="li"><span>${L('Langue', 'Language')}</span>${langues()}</div>
    <div class="li"><span>${L('Fond', 'Background')}</span><span class="seg" role="group">${FONDS.map((f, i) => `<button type="button" data-a="fond" data-v="${f}" aria-pressed="${fondLu() === f}">${['Auto', L('Clair', 'Light'), L('Nuit', 'Dark')][i]}</button>`).join('')}</span></div>
    ${ligne('page', L('Mes réponses de santé', 'My health answers'), '', 'data-v="sante"')}${ligne('page', L('Un problème, une idée ?', 'A problem, an idea?'), '', 'data-v="avis"')}${ligne('exporter', L('Garder une copie de mes données', 'Keep a copy of my data'))}${ligne('page', L('Changer de mode', 'Change mode'), '', 'data-v="complete"')}${ligne('page', L('Tout recommencer', 'Start over'), '', 'data-v="zero"')}`],
  sante: () => [L('Ta santé.', 'Your health.'), `<p class="aide">${L('Coche ce qui te concerne. Ça reste sur ton téléphone.', 'Tick what applies to you. It stays on your phone.')}</p>${santeListe(E!.R.sante).replace(/<button[^>]*data-v="blessure".*?<\/button>/, '')}${btn('fermer', L('C’est bon', 'Done'), 'b1')}`],
  complete: () => [L('Changer de mode.', 'Change mode.'), `<p class="gros">${L('Pour préparer un chrono, relier une montre ou suivre un plan plus poussé.', 'To train for a target time, connect a watch or follow a more advanced plan.')}</p><button type="button" class="carte ob" data-a="complete" data-v="simplifie"><b>${L('Mode simplifié', 'Simplified mode')}</b><span>${L('Tout Tempo, avec des écrans plus clairs.', 'All of Tempo, with clearer screens.')}</span></button><button type="button" class="carte ob" data-a="complete" data-v="pro"><b>${L('Mode pro', 'Pro mode')}</b><span>${L('Tous les chiffres et tous les réglages.', 'Every number and every setting.')}</span></button><p class="aide">${L('Tes sorties y seront. Tu pourras revenir ici quand tu veux, dans Moi.', 'Your outings will be there. You can come back here any time, from Me.')}</p>`],
  zero: () => [L('Tout recommencer ?', 'Start over?'), `<p class="gros">${L('Ton programme et tes séances de cette version seront effacés de ce téléphone.', 'Your programme and the sessions from this version will be deleted from this phone.')}</p>${btn('zero', L('Tout effacer', 'Delete everything'), 'b1')}${btn('fermer', L('Annuler', 'Cancel'), 'b2')}`],
  avis: () => [L('Un problème, une idée ?', 'A problem, an idea?'), avis === 'ok' ? `<p class="gros">${L('Merci, c’est envoyé.', 'Thank you, it’s sent.')}</p>` : `<p class="aide">${L('Surtout si quelque chose n’est pas clair : c’est comme ça que l’appli s’améliore.', 'Especially if something isn’t clear: that’s how the app improves.')}</p><label class="sr" for="av">${L('Ton message', 'Your message')}</label><textarea id="av" class="champ" rows="6" maxlength="2000"></textarea>${avis !== 'vide' && avis !== 'envoi' ? `<p class="err" role="alert">${esc(avis)}</p>` : ''}${btn('avis', L('Envoyer', 'Send'), 'b1')}`],
};
const article = (id: string): [string, string] => { const a = articles().find((x) => x.id === id) || articles()[0]; const src = sources(); return [a.titre, `<p class="gros">${a.court}</p><div class="texte">${a.p.map((x) => `<p>${x}</p>`).join('')}</div>${a.src ? `<details class="src"><summary>${L('Source', 'Source')}</summary>${a.src.map((s) => src.find((x) => x.id === s)!).map((s) => `<p>${s.u ? `<a href="${s.u}" target="_blank" rel="noopener" translate="no">${s.c}</a>` : `<b>${s.c}</b>`} ${s.use}</p>`).join('')}</details>` : ''}`]; };

/* ------------------------------------------------------------ séance guidée */
const enCourse = () => !!S && S.blocs[D.ou(S, Date.now()).i].type !== 'marche' && !D.ou(S, Date.now()).fini;
const mmss = (s: number) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
let minuteur: ReturnType<typeof setInterval> | null = null, vu = { i: -1, dix: -1, moitie: false, conseil: -1 }, arretDemande = false;
const parle = (t: string) => { if (E?.R.voix !== false) V.dire(t); };
/** Rang de la course en cours et nombre de courses : une accélération ne compte pas pour une nouvelle course. */
const rang = (B: Bloc[], i: number) => ({ k: D.courses(B.slice(0, i + 1)).length, n: D.courses(B).length, v: B.slice(0, i + 1).filter((x) => x.type === 'vite').length, nv: B.filter((x) => x.type === 'vite').length });
function annonce(i: number) {
  const B = S!.blocs, b = B[i], { k, n, v, nv } = rang(B, i), suite = i > 0 && B[i - 1].type !== 'marche';
  V.vibrer(b.type !== 'marche' ? [400, 150, 400] : 600); V.bip(b.type !== 'marche' ? 2 : 1);
  if (S!.marche) return parle(L(`C’est parti. Marche ${mn(b.min)}, d’un bon pas.`, `Let’s go. Walk for ${mn(b.min)} at a brisk pace.`));
  if (i === 0) return parle(L(`C’est parti. Commence par marcher ${mn(b.min)}.`, `Let’s go. Start by walking for ${mn(b.min)}.`));
  if (i === B.length - 1) return parle(L(`Bravo, tu as fini de courir. Marche encore ${mn(b.min)}.`, `Well done, you’ve finished running. Walk for ${mn(b.min)} more.`));
  if (b.type === 'marche') return parle(L(`Marche ${mn(b.min)}. Reprends ton souffle.`, `Walk for ${mn(b.min)}. Catch your breath.`));
  if (b.type === 'vite') return parle(`${v === nv ? L('Dernière accélération. ', 'Last pick-up. ') : ''}${L('Un peu plus vite, vingt secondes.', 'A little faster, for twenty seconds.')}`);
  if (suite) return parle(L('Relâche. Reviens à ta vitesse tranquille.', 'Relax. Back to your easy speed.'));
  parle(`${n > 1 && k === n ? L('Dernière course. ', 'Last run. ') : ''}${L(`Cours doucement, ${mn(b.min)}.`, `Run gently for ${mn(b.min)}.`)}${k === 1 ? L(' Tu dois pouvoir parler.', ' You should be able to talk.') : ''}`);
}
function tic() {
  if (W) return ticRenfo(); if (!S) return; const now = Date.now(), o = D.ou(S, now);
  if (o.fini) return finir(true);
  if (S.depuis == null) {
    if (o.i !== vu.i) { const reprise = vu.i < 0 && o.t > 3; vu = { ...vu, i: o.i, dix: -1 }; if (!reprise) annonce(o.i); dessiner(); return; }
    const suiv = S.blocs[o.i + 1];
    if (o.reste <= 10 && vu.dix !== o.i && S.blocs[o.i].min >= 1 && suiv) { vu.dix = o.i; parle(suiv.type === 'vite' ? L('Dans dix secondes, tu accélères un peu.', 'In ten seconds, you pick up a little.') : suiv.type === 'course' ? L('Dans dix secondes, tu cours.', 'In ten seconds, you run.') : L('Dans dix secondes, tu marches.', 'In ten seconds, you walk.')); }
    else if (!vu.moitie && !S.marche && o.t >= o.tout / 2 && o.reste > 25 && S.blocs[o.i].min * 60 - o.reste > 12) { vu.moitie = true; parle(L('Tu as fait la moitié. Continue comme ça.', 'You’re halfway. Keep going.')); }
    // au tiers d'une course de quatre minutes ou plus : un conseil, une seule fois par course
    else if (vu.conseil !== o.i && S.blocs[o.i].type === 'course' && S.blocs[o.i].min >= 4 && o.reste < S.blocs[o.i].min * 40 && o.reste > 30) { vu.conseil = o.i; parle(Pa.conseilVoix(E!.F.length + o.i)); }
  }
  const c = root.querySelector('.g-t'); if (c) c.textContent = mmss(o.reste);
  const t = root.querySelector('.g-tot'); if (t) t.textContent = resteTxt(o.tout - o.t);
  const d = root.querySelector('.g-km'); if (d) d.textContent = kmTxt();
}
const resteTxt = (s: number) => L(`Encore ${mn(Math.max(1, Math.ceil(s / 60)))} en tout`, `${mn(Math.max(1, Math.ceil(s / 60)))} left in total`);
const kmTxt = () => (S?.m && S.m >= 50 ? km(Math.round(S.m / 10) / 100) : '');
function ecranSeance(): string {
  const o = D.ou(S!, Date.now()), b = S!.blocs[o.i], c = b.type !== 'marche', f = b.type === 'vite', s = S!.blocs[o.i + 1], { k, n, v, nv } = rang(S!.blocs, o.i), pause = S!.depuis != null;
  if (arretDemande) return `<main class="g m" data-g="arret"><h1 tabindex="-1">${L('Tu t’arrêtes là ?', 'Stopping here?')}</h1><p class="gros">${L('Aucun problème. Ce que tu as fait compte déjà.', 'No problem. What you’ve done already counts.')}</p><div class="g-b">${btn('g-non', L('Reprendre la séance', 'Resume the session'), 'b1')}${btn('g-oui', L('Oui, j’arrête', 'Yes, I’m stopping'), 'b2')}${btn('g-mal', L('Je ne me sens pas bien', 'I don’t feel well'), 'lien')}</div></main>`;
  return `<main class="g ${c ? 'c' : 'm'}${f ? ' f' : ''}${pause ? ' p' : ''}" data-g="${b.type}"><p class="g-k">${pause ? L('En pause', 'Paused') : f ? L(`Accélération ${v} sur ${nv}`, `Pick-up ${v} of ${nv}`) : c && n > 1 ? L(`Course ${k} sur ${n}`, `Run ${k} of ${n}`) : !S!.marche && o.i === 0 ? L('Échauffement', 'Warm-up') : !S!.marche && !s ? L('Pour finir', 'To finish') : '&nbsp;'}</p>
    <h1 tabindex="-1" aria-live="assertive">${f ? L('Un peu plus vite', 'A bit faster') : c ? L('Cours', 'Run') : L('Marche', 'Walk')}</h1><p class="g-t" role="timer">${mmss(o.reste)}</p><p class="g-km">${kmTxt()}</p>
    <p class="g-c">${f ? L('Des pas plus rapides, pas un sprint.', 'Quicker steps, not a sprint.') : c ? L('Doucement. Tu dois pouvoir parler.', 'Gently. You should be able to talk.') : o.i === 0 ? L('D’un bon pas, pour réveiller ton corps.', 'At a brisk pace, to wake up your body.') : L('Tranquillement. Reprends ton souffle.', 'Easily. Catch your breath.')}</p>
    <div class="g-bas">${bande(S!.blocs, o.i)}<p class="g-s"><span>${s ? (s.type === 'vite' ? L('Ensuite : 20 secondes un peu plus vite', 'Next: 20 seconds a bit faster') : c && s.type === 'course' ? L('Ensuite : cours tranquillement', 'Next: run easily') : L(`Ensuite : ${s.type === 'course' ? 'cours' : 'marche'} ${mn(s.min)}`, `Next: ${s.type === 'course' ? 'run' : 'walk'} for ${mn(s.min)}`)) : L('Ensuite : c’est fini', 'Next: you’re done')}</span><span class="g-tot">${resteTxt(o.tout - o.t)}</span></p>${ecranOk ? '' : `<p class="g-e">${L('Règle ton téléphone pour que l’écran reste allumé : sinon, la voix se tait.', 'Set your phone to keep the screen on: otherwise the voice goes quiet.')}</p>`}
    <div class="g-b">${btn('g-pause', pause ? L('Reprendre', 'Resume') : L('Pause', 'Pause'), 'b1')}<div>${btn('g-passer', L('Passer', 'Skip'), 'lien')}${btn('g-stop', L('Arrêter', 'Stop'), 'lien')}</div></div></div></main>`;
}
/** Mètres ajoutés par le GPS : gardés avec la séance, donc retrouvés si la page se recharge. */
function mesurerDistance() {
  if (E?.R.gps === false) return;
  G.suivre((m) => { if (!S || S.depuis != null) return G.couper(); const c = enCourse(); S = { ...S, m: (S.m ?? 0) + m, mc: (S.mc ?? 0) + (c ? m : 0) }; ecrire(CLE_SEANCE, S); }, () => { gpsRefus = true; });
}
async function lancer(blocs: Bloc[], marche: boolean, genre: D.Genre | null) {
  S = { ...D.demarrer(blocs, marche, Date.now()), genre }; gpsRefus = false; mesurerDistance(); ecrire(CLE_SEANCE, S); vu = { i: -1, dix: -1, moitie: false, conseil: -1 }; arretDemande = false; V.preparer(); boucle(); tic(); ecranOk = await V.ecranAllume(); dessiner();
}
function boucle() { if (minuteur) clearInterval(minuteur); minuteur = S || W ? setInterval(tic, 250) : null; }
function finir(complete: boolean) {
  if (!S || !E) return; const c = S, now = Date.now(), f = complete ? D.fait(c, now) : D.fait(c.depuis == null ? D.pauser(c, now) : c, now);
  S = null; G.arreter(); ecrire(CLE_SEANCE, null); boucle(); V.ecranLibre(); arretDemande = false; pile = pile.filter((p) => p.p !== 'avant');
  if (f < 60) { dessiner(); return; } // moins d'une minute : lancée par erreur, rien à garder
  if (complete) { V.vibrer([200, 100, 200, 100, 500]); parle(L('C’est fini. Bravo !', 'All done. Well done!')); }
  // blocs passés : la plus longue course se lit sur le temps vraiment fait, jamais sur le temps sauté
  noterSeance(c.blocs, f, c.saut ? Math.min(D.plusLongCouru(c.blocs, f), D.resume(c.blocs).course) : D.plusLongCouru(c.blocs, f), c.marche, now, c.genre, distance(c, f));
}
/** Distance GPS d'une séance : rien sous 200 m ; la part courue seulement si aucun bloc n'a été passé (le temps couru serait faux). */
function distance(c: D.Course, f: number): { km?: number; kmc?: number; mc?: number } {
  if (!c.m || c.m < 200) return {}; let t = 0, s = 0; for (const b of c.blocs) { const d = Math.min(b.min * 60, Math.max(0, f - t)); if (b.type !== 'marche') s += d; t += b.min * 60; }
  return { km: Math.round(c.m / 10) / 100, ...(!c.saut && c.mc && s >= 60 ? { kmc: Math.round(c.mc / 10) / 100, mc: Math.round(s / 6) / 10 } : {}) };
}
function noterSeance(blocs: Bloc[], faitS: number, long: number, marche: boolean, now: number, genre?: D.Genre | null, d: { km?: number; kmc?: number; mc?: number } = {}) {
  garder(D.terminer(E!, { date: now, blocs, faitS, longMin: long, marche, genre, ...d })); const f = E!.F[E!.F.length - 1]; recopier(f, f.id); apres = { id: f.id, etape: 'effort', mal: false }; dessiner();
}

/* ------------------------------------------------------------ après la séance */
/* ------------------------------------------------------------ renforcement guidé */
const cote = (c: 0 | 1 | 2) => (c === 1 ? L('Jambe droite', 'Right leg') : c === 2 ? L('Jambe gauche', 'Left leg') : '');
function lancerRenfo(r: D.Routine) { const d = derouler(r); W = { r, pas: d.pas, c: D.demarrer(d.blocs, false, Date.now()) }; vu = { i: -1, dix: -1, moitie: false, conseil: -1 }; V.preparer(); boucle(); tic(); void V.ecranAllume(); }
function ticRenfo() {
  const o = D.ou(W!.c, Date.now()); if (o.fini) return finirRenfo(true);
  if (W!.c.depuis == null && o.i !== vu.i) {
    vu = { ...vu, i: o.i }; const p = W!.pas[o.i], t = EXO_TXT()[p.ex];
    if (p.pause) { V.bip(1); parle(p.cote === 2 ? L('Change de côté.', 'Switch sides.') : `${o.i ? L('Pause. Ensuite : ', 'Rest. Next: ') : L('On commence par : ', 'We start with: ')}${t.t}. ${p.tour === 1 ? t.h : ''}`); } else { V.bip(2); V.vibrer(300); parle(L(`C’est parti, ${EXOS[p.ex].s} secondes.`, `Go, ${EXOS[p.ex].s} seconds.`)); }
    return dessiner();
  }
  const c = root.querySelector('.g-t'); if (c) c.textContent = mmss(o.reste);
}
function finirRenfo(complete: boolean) {
  const w = W!, now = Date.now(), f = D.fait(w.c, now); W = null; boucle(); V.ecranLibre(); V.taire();
  // gardé si la moitié est faite ; sinon rien n'est noté
  if (f >= w.c.blocs.reduce((a, b) => a + b.min, 0) * 30) { garder({ ...E!, renfo: [...E!.renfo, { id: 'r-' + now, date: now, min: Math.max(1, Math.round(f / 60)), r: w.r }] }); if (complete) { V.vibrer([200, 100, 200, 100, 500]); parle(L('C’est fini. Bravo !', 'All done. Well done!')); } renfoFait = w.r; }
  dessiner();
}
let renfoFait: D.Routine | null = null;
function ecranRenfo(): string {
  const o = D.ou(W!.c, Date.now()), p = W!.pas[o.i], t = EXO_TXT()[p.ex], n = W!.pas.length / 2, pause = W!.c.depuis != null;
  return `<main class="g w ${p.pause ? 'm' : 'e'}${pause ? ' p' : ''}" data-g="renfo"><p class="g-k">${pause ? L('En pause', 'Paused') : p.pause ? (p.cote === 2 ? L('Change de côté', 'Switch sides') : L('Prépare-toi', 'Get ready')) : L(`Exercice ${Math.floor(o.i / 2) + 1} sur ${n}`, `Exercise ${Math.floor(o.i / 2) + 1} of ${n}`)}</p><h1 tabindex="-1" aria-live="assertive">${t.t}</h1>${p.cote ? `<p class="g-k">${cote(p.cote)}</p>` : ''}<div class="g-f">${Pa.figure(p.ex, 230)}</div><p class="g-t" role="timer">${mmss(o.reste)}</p><p class="g-c">${t.h}</p><div class="g-bas"><div class="g-b">${btn('w-pause', pause ? L('Reprendre', 'Resume') : L('Pause', 'Pause'), 'b1')}<div>${btn('w-passer', L('Passer', 'Skip'), 'lien')}${btn('w-stop', L('Arrêter', 'Stop'), 'lien')}</div></div></div></main>`;
}
const ecranRenfoFait = () => { const n = E!.renfo.length, s = D.semaines(E!, Date.now(), 1)[0].renfo; return `<main class="q" data-apres="renfo"><h1 tabindex="-1">${L('Bien joué.', 'Nice work.')}</h1><div class="q-c"><p class="gros">${L(`${ROUT()[renfoFait!].t} : ${E!.renfo[n - 1].min} minutes. C’est ton ${s === 1 ? '1er' : s + 'e'} renforcement de la semaine.`, `${ROUT()[renfoFait!].t}: ${E!.renfo[n - 1].min} minutes. That’s strength session ${s} this week.`)}</p><p class="aide">${L('Des courbatures demain ? C’est normal les premières fois.', 'Sore tomorrow? That’s normal the first few times.')}</p>${btn('renfo-ok', L('Terminer', 'Finish'), 'b1')}</div></main>`; };

const RES = (): Record<D.Ressenti, string> => ({ facile: L('facile', 'easy'), bien: L('bien', 'good'), dur: L('trop dur', 'too hard') });
function ecranApres(): string {
  const f = E!.F.find((x) => x.id === apres!.id)!; let h = '', c = '';
  if (apres!.etape === 'effort') { h = f.compte || f.marche ? L('Bravo. C’était comment ?', 'Well done. How was it?') : L('C’est déjà ça. C’était comment ?', 'That’s a start. How was it?'); c = choix('effort', [['facile', L('Facile', 'Easy'), L('je pouvais parler tout le temps', 'I could talk the whole time')], ['bien', L('Bien', 'Good'), L('un peu dur, mais ça allait', 'a bit hard, but fine')], ['dur', L('Trop dur', 'Too hard'), L('je n’en pouvais plus', 'I was exhausted')]], null as D.Ressenti | null); }
  else if (apres!.etape === 'mal') { h = L('Tu as mal quelque part ?', 'Does anything hurt?'); c = choix('mal', [['non', L('Non', 'No')], ['raide', L('Un peu raide', 'A bit stiff'), L('dans les muscles, c’est normal', 'in the muscles, that’s normal')], ['oui', L('Oui, à un endroit précis', 'Yes, in one precise spot'), L('pied, genou, tibia, hanche…', 'foot, knee, shin, hip…')], ['poitrine', L('J’ai eu mal dans la poitrine, ou un malaise', 'I had chest pain, or felt faint')]], null as string | null); }
  else if (apres!.etape === 'alerte') { h = L('Arrête-toi ici.', 'Stop here.'); c = alerteTxt() + btn('apres-ok', L('J’ai compris', 'I understand'), 'b2'); }
  else {
    const avant = new Set(D.etapes({ ...E!, F: E!.F.filter((x) => x !== f) }).filter((x) => x.date).map((x) => x.id)), nouvelles = D.etapes(E!).filter((x) => x.date && !avant.has(x.id)), g = D.progres(E!), j = D.aujourdhui(E!, Date.now()), record = f.long > 0 && E!.F.filter((x) => x !== f).every((x) => x.long < f.long), nx = apres!.mal ? '' : j.type === 'repos' ? L(`Prochaine séance : <b>${quand(j.prochaine)}</b>.`, `Next session: <b>${quand(j.prochaine)}</b>.`) : '';
    h = apres!.mal ? L('Repose-toi.', 'Rest now.') : record && E!.F.length > 1 ? L(`${mn(f.long)} sans marcher. C’est ton record.`, `${mn(f.long)} without walking. That’s your best.`) : !f.compte && !f.marche ? L('C’est déjà ça.', 'That’s a start.') : E!.F.length === 1 ? L('Ta première séance est faite.', 'Your first session is done.') : L(`${E!.F.length} séances faites.`, `${E!.F.length} sessions done.`);
    const dur = f.ressenti === 'dur' && f.compte && j.type !== 'fini';
    c = `<p class="gros">${apres!.mal ? L('Ne cours pas tant que tu as mal. Ton programme t’attend.', 'Don’t run while it hurts. Your programme will wait.') : f.compte || f.marche ? E!.F.length === 1 ? L(`${duree(f.min)} dehors. Le plus dur, c’était de commencer.`, `${duree(f.min)} outside. Starting was the hardest part.`) : L(`${duree(f.min)} aujourd’hui, ${duree(g.minutes)} depuis le début.`, `${duree(f.min)} today, ${duree(g.minutes)} since you started.`) : L('Tu referas cette séance la prochaine fois. Beaucoup de gens s’y reprennent à deux fois.', 'You’ll do this session again next time. Many people need two goes.')}</p>${f.km ? `<p class="gros">${L('Distance : ', 'Distance: ')}<b>${km(f.km)}</b>.</p>` : ''}${nouvelles.length ? `<div class="note"><b>${nouvelles.length > 1 ? L('Étapes franchies', 'Milestones reached') : L('Étape franchie', 'Milestone reached')}</b><p>${nouvelles.map((x) => ETAPES_TXT()[x.id]).join(', ')}.</p></div>` : ''}${nx ? `<p class="aide">${nx}</p>` : ''}
      ${dur ? `<div class="note"><b>${L('Trop dur ? On refait la semaine.', 'Too hard? Let’s repeat the week.')}</b><p>${L('Tu y retrouveras les mêmes séances. La deuxième fois, elles paraissent souvent plus faciles. Et ralentis encore.', 'You’ll get the same sessions. They often feel easier the second time. And slow down even more.')}</p>${btn('refaire-ok', L('Oui, refaire la semaine', 'Yes, repeat the week'), 'b2')}</div>` : f.ressenti === 'facile' && f.compte && !apres!.mal ? `<p class="aide">${L('Facile, c’est voulu : tes jambes ont besoin de temps. Garde cette vitesse.', 'Easy is the idea: your legs need time. Keep this speed.')}</p>` : ''}${btn('apres-ok', L('Terminer', 'Finish'), 'b1')}`;
  }
  return `<main class="q" data-apres="${apres!.etape}"><h1 tabindex="-1">${h}</h1><div class="q-c">${c}</div></main>`;
}

/* ------------------------------------------------------------ dessin et navigation */
const ONG = (): [typeof onglet, string, string][] => [['jour', L('Aujourd’hui', 'Today'), '<circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>'], ['programme', L('Programme', 'Programme'), '<path d="M4 20v-5h5v-5h5V5h6"/>'], ['progres', L('Progrès', 'Progress'), '<path d="M4 17l5-5 4 3 7-8M20 12V7h-5"/>'], ['apprendre', L('Apprendre', 'Learn'), '<path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 18v.01"/><circle cx="12" cy="12" r="9.5"/>']];
let dernier = '';
const unePassee = (id: string): [string, string] => { const f = E!.F.find((x) => x.id === id); return f ? Pa.seance(f, choix('re-effort', (['facile', 'bien', 'dur'] as D.Ressenti[]).map((k) => [k, RES()[k][0].toUpperCase() + RES()[k].slice(1)]), f.ressenti), A.err) : [L('Séance effacée.', 'Session deleted.'), '']; };
/** Espaces insécables du français, dans le texte seulement (jamais dans une balise) : pas de « ? » seul en début de ligne. */
const typo = (h: string) => LANGUE !== 'fr' ? h : h.replace(/<[^>]*>|[^<]+/g, (x) => x[0] === '<' ? x : x.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) (min|minutes?|h|km|fois)\b/g, '$1\u00a0$2'));
function dessiner() {
  document.documentElement.lang = LANGUE; const p = pile[pile.length - 1]; let h: string, cle: string;
  if (S && E) { h = ecranSeance(); cle = 'g'; }
  else if (W && E) { h = ecranRenfo(); cle = 'w'; }
  else if (renfoFait && E) { h = ecranRenfoFait(); cle = 'wf'; }
  else if (apres && E) { h = ecranApres(); cle = 'a' + apres.etape; }
  else if (!E) { h = accueil(); cle = 'q' + Q.i; }
  else if (p) { const [t, c] = p.p === 'article' ? article(p.id!) : p.p === 'semaine' ? Pa.semaine(E, +p.id!, Date.now()) : p.p === 'detail' ? Pa.detail(E, p.id!) : p.p === 'routine' ? Pa.routine(p.id as D.Routine) : p.p === 'seance' ? unePassee(p.id!) : (PAGES[p.p] || PAGES.appli)(); h = `<main class="page" data-page="${p.p}"><header><button type="button" class="ic" data-a="fermer" aria-label="${L('Retour', 'Back')}">‹</button></header><h1 tabindex="-1">${t}</h1>${c}</main>`; cle = 'p' + pile.length + p.p + (p.id || ''); }
  else {
    const c = onglet === 'jour' ? ecranJour() : onglet === 'programme' ? Pa.programme(E, Date.now()) : onglet === 'progres' ? Pa.progres(E, Date.now()) : ecranApprendre();
    h = `<main class="t" data-onglet="${onglet}"><header><span class="logo" translate="no">Tempo</span><button type="button" class="ic" data-a="page" data-v="reglages" aria-label="${L('Réglages', 'Settings')}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/></svg></button></header>${c}</main>
      <nav class="nav">${ONG().map(([k, t, d]) => `<button type="button" data-a="onglet" data-v="${k}" ${onglet === k ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg><span>${t}</span></button>`).join('')}</nav>`; cle = 't' + onglet;
  }
  const y = root.scrollTop; root.innerHTML = typo(h); fond();
  if (cle !== dernier) { root.scrollTop = 0; if (dernier && cle !== 'g') root.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true }); } else root.scrollTop = y;
  dernier = cle;
}
const ouvrir = (p: string, id?: string) => { pile.push({ p, id }); history.pushState({ n: pile.length }, ''); dessiner(); };
const fermer = () => { if (pile.length) history.back(); };
addEventListener('popstate', () => {
  if (W) { history.pushState({ n: pile.length }, ''); if (W.c.depuis == null) W.c = D.pauser(W.c, Date.now()); V.taire(); dessiner(); return; }
  if (S) { history.pushState({ n: 1 }, ''); arretDemande = true; dessiner(); return; } // retour du téléphone pendant une séance : on demande d'abord
  if (pile.length) { pile.pop(); dessiner(); } else if (!E && Q.i > 0) { Q.i--; dessiner(); }
});
/** Quitte toutes les pages d'un coup (après une action qui change le programme). */
const accueilir = (o: typeof onglet) => { const n = pile.length; pile = []; onglet = o; dessiner(); if (n) history.go(-n); };
const versMode = (v: string) => { try { if (v === 'simplifie') localStorage.setItem('tempo-version', v); else localStorage.removeItem('tempo-version'); sessionStorage.setItem('tempo-onglet', 'jour'); } catch { /* */ } location.replace('./'); };
const bascule = (l: number[], v: number): number[] => { // un jour voisin d'un jour choisi le remplace : il y a toujours un jour de repos
  if (l.includes(v)) return l.filter((x) => x !== v); const r = l.filter((x) => ![1, 6].includes(Math.abs(x - v))); return (r.length >= 3 ? l : [...r, v]).sort((a, b) => a - b); };

root.addEventListener('click', (ev) => {
  const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (!b || (b as HTMLButtonElement).disabled) return;
  const a = b.dataset.a!, v = b.dataset.v ?? '', id = b.dataset.id ?? '', now = Date.now();
  switch (a) {
    case 'langue': mettreLangue(v as Langue); ecrire('coach-lang', v); dessiner(); break;
    case 'q-suite': if (Q.i < ETAPES.length - 1) { Q.i++; history.pushState({ q: Q.i }, ''); dessiner(); } else { garder(etatDeQ()); onglet = 'jour'; dernier = ''; dessiner(); } break;
    case 'q-ret': history.back(); break;
    case 'niveau': Q.niveau = +v; if (Q.niveau === 4 && Q.but === '30min') Q.but = null; dessiner(); break;
    case 'but': Q.but = v as D.But; dessiner(); break;
    case 'jour7': Q.jours = bascule(Q.jours, +v); dessiner(); break;
    case 'rien': Q.rien = !Q.rien; if (Q.rien) Q.sante = []; dessiner(); break;
    case 'sante': if (!E) { Q.sante = Q.sante.includes(v) ? Q.sante.filter((k) => k !== v) : [...Q.sante, v]; Q.rien = false; } else garder({ ...E, R: { ...E.R, accord: null, sante: E.R.sante.includes(v) ? E.R.sante.filter((k) => k !== v) : [...E.R.sante, v] } }); dessiner(); break;
    case 'onglet': onglet = v as typeof onglet; dessiner(); break;
    case 'page': if (v === 'jours') Q.jours = E!.R.jours; if (v === 'avis') avis = 'vide'; A.err = ''; ouvrir(v); break;
    case 'article': case 'semaine': case 'detail': case 'routine': case 'seance': A.err = ''; ouvrir(a, id); break;
    case 'gps': garder({ ...E!, R: { ...E!.R, gps: !E!.R.gps } }); gpsRefus = false; dessiner(); break;
    case 'avancer': garder(D.avancer(E!)); dessiner(); break;
    case 'objectif': garder(D.nouvelObjectif(E!, v as D.But)); accueilir('programme'); break;
    case 'course-ok': {
      const c = champ('c-date').split('-').map(Number), n = nombre('c-km'), d = c.length === 3 ? new Date(c[0], c[1] - 1, c[2]).getTime() : NaN;
      if (!Number.isFinite(d)) A.err = L('Choisis la date de la course.', 'Choose the race date.'); else if (D.ecartJours(now, d) < 0) A.err = L('Cette date est passée.', 'That date is in the past.'); else if (!n || n < 1 || n > 50) A.err = L('Écris une distance entre 1 et 50 km.', 'Enter a distance between 1 and 50 km.');
      else { A.err = ''; garder({ ...E!, course: { nom: champ('c-nom').slice(0, 60), date: d, km: n } }); root.scrollTop = 0; } redessiner(); break; }
    case 'course-non': garder({ ...E!, course: null }); dessiner(); break;
    case 'agenda-ok': telecharger(`tempo-seances.ics`, Pa.ics(E!, now, champ('a-h')), 'text/calendar'); break;
    case 'ajout-type': A.type = v as 'course'; redessiner(); break;
    case 'ajout-jour': A.hier = v === '1'; redessiner(); break;
    case 'ajout-ok': { const m = Math.round(nombre('n-min') || 0), n = nombre('n-km');
      if (m < 1 || m > 600) A.err = L('Écris une durée entre 1 et 600 minutes.', 'Enter a duration between 1 and 600 minutes.'); else if (champ('n-km') && (!n || n > 100)) A.err = L('Vérifie la distance.', 'Check the distance.');
      else { const t = A.hier ? now - 864e5 : now; garder(D.ajouter(E!, { date: t, min: m, type: A.type, ...(n ? { km: n } : {}) })); if (A.type === 'course') recopier(E!.F.find((f) => f.date === t)!, 'd-' + t); A = { type: 'course', hier: false, err: '' }; accueilir('progres'); break; } redessiner(); break; }
    case 'km-ok': { const n = nombre('f-km'); if (champ('f-km') && (!n || n > 100)) { A.err = L('Vérifie la distance.', 'Check the distance.'); redessiner(); break; } A.err = ''; garder(D.mesurer(E!, id, n)); { const f = E!.F.find((x) => x.id === id)!; if (f.libre !== 'marche') recopier(f, id); } fermer(); break; }
    case 're-effort': { const i = pile[pile.length - 1]?.id; if (i) { garder(D.noter(E!, i, v as D.Ressenti)); const f = E!.F.find((x) => x.id === i)!; if (f.libre !== 'marche') recopier(f, i); } dessiner(); break; }
    case 'renfo-go': lancerRenfo(id as D.Routine); break;
    case 'w-pause': W!.c = D.pauser(W!.c, now); if (W!.c.depuis != null) V.taire(); dessiner(); break;
    case 'w-passer': W!.c = D.passer(W!.c.depuis == null ? W!.c : D.pauser(W!.c, now), now); tic(); break;
    case 'w-stop': finirRenfo(false); break;
    case 'renfo-ok': renfoFait = null; accueilir('jour'); break;
    case 'renfo-x': garder({ ...E!, renfo: E!.renfo.filter((x) => x.id !== id) }); dessiner(); break;
    case 'fermer': fermer(); break;
    case 'avant': ouvrir('avant'); break;
    case 'essai': V.preparer(); V.bip(2); V.dire(L('Bonjour. Cours doucement : tu dois pouvoir parler.', 'Hello. Run gently: you should be able to talk.')); break;
    case 'go': { const j = D.aujourdhui(E!, now); if ('blocs' in j) void lancer(j.blocs, j.marche, j.genre); break; }
    case 'deja': { const j = D.aujourdhui(E!, now); if ('blocs' in j) { const m = D.resume(j.blocs).min * 60; noterSeance(j.blocs, m, D.plusLongCouru(j.blocs, m), j.marche, now, j.genre); } break; }
    case 'g-pause': G.couper(); S = D.pauser(S!, now); ecrire(CLE_SEANCE, S); dessiner(); if (S.depuis != null) V.taire(); break;
    case 'g-passer': S = D.passer(S!.depuis == null ? S! : D.pauser(S!, now), now); ecrire(CLE_SEANCE, S); tic(); break;
    case 'g-stop': arretDemande = true; if (S!.depuis == null) { S = D.pauser(S!, now); ecrire(CLE_SEANCE, S); } V.taire(); dessiner(); break;
    case 'g-non': arretDemande = false; if (S!.depuis != null) { S = D.pauser(S!, now); ecrire(CLE_SEANCE, S); } dessiner(); break;
    case 'g-oui': finir(false); break;
    case 'g-mal': { const avant = E!.F.length; finir(false); garder({ ...E!, R: { ...E!.R, accord: null, sante: [...new Set([...E!.R.sante, 'malaise'])] } }); if (E!.F.length > avant) apres!.etape = 'alerte'; else ouvrir('alerte'); dessiner(); break; }
    case 'effort': garder(D.noter(E!, apres!.id, v as D.Ressenti)); recopier(E!.F.find((f) => f.id === apres!.id)!, apres!.id); apres!.etape = 'mal'; dessiner(); break;
    case 'mal':
      if (v === 'poitrine') { garder({ ...E!, R: { ...E!.R, accord: null, sante: [...new Set([...E!.R.sante, 'poitrine'])] } }); apres!.etape = 'alerte'; }
      else { if (v === 'oui') { garder({ ...E!, douleur: now }); apres!.mal = true; } apres!.etape = 'fin'; }
      dessiner(); break;
    case 'apres-ok': apres = null; accueilir('jour'); break;
    case 'refaire': ouvrir('refaire'); break;
    case 'refaire-ok': garder(D.refaire(E!)); if (apres) { apres = null; accueilir('jour'); } else accueilir('programme'); break;
    case 'reculer': garder({ ...D.reculer(E!, +v), repris: now }); accueilir(pile.length ? 'programme' : 'jour'); break;
    case 'garder': garder({ ...E!, repris: now }); dessiner(); break;
    case 'plusmal': garder({ ...E!, douleur: null }); dessiner(); break;
    case 'accord': garder({ ...E!, R: { ...E!.R, accord: now } }); dessiner(); break;
    case 'entretien': garder({ ...E!, entretien: true }); dessiner(); break;
    case 'jours-ok': garder(D.changerJours(E!, Q.jours)); fermer(); break;
    case 'effacer': garder(D.effacer(E!, id)); recopier(null, id); fermer(); break;
    case 'voix': garder({ ...E!, R: { ...E!.R, voix: !E!.R.voix } }); dessiner(); break;
    case 'fond': try { localStorage.setItem('tempo-bg', v); } catch { /* */ } dessiner(); break;
    case 'complete': versMode(v); break;
    case 'zero': E!.F.forEach((f) => recopier(null, f.id)); ecrire(CLE, null); E = null; Q = { i: 0, prenom: '', niveau: null, but: null, jours: [0, 2, 5], sante: [], rien: false, msg: '' }; accueilir('jour'); break;
    case 'exporter': void copie(); break;
    case 'avis': void envoyerAvis(); break;
  }
});
root.addEventListener('input', (ev) => {
  const t = ev.target as HTMLInputElement;
  if (t.id === 'q-prenom') { Q.prenom = t.value; const s = root.querySelector('[data-a="q-suite"]'); if (s) s.textContent = Q.prenom.trim() ? L('Continuer', 'Continue') : L('Passer', 'Skip'); }
  if (t.id === 'r-prenom' && E) garder({ ...E, R: { ...E.R, prenom: t.value.trim().slice(0, 40) } });
});
root.addEventListener('keydown', (ev) => { if ((ev as KeyboardEvent).key === 'Enter' && (ev.target as HTMLElement).id === 'q-prenom') { (ev.target as HTMLElement).blur(); root.querySelector<HTMLElement>('[data-a="q-suite"]')?.click(); } });

const champ = (id: string) => ((root.querySelector('#' + id) as HTMLInputElement | null)?.value || '').trim();
const nombre = (id: string): number | null => { const n = parseFloat(champ(id).replace(',', '.')); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null; };
/** Redessine sans perdre ce qui est en train d'être écrit. */
function redessiner() { const l = [...root.querySelectorAll('input')].map((x) => [x.id, x.value]); dessiner(); for (const [i, v] of l) { const x = root.querySelector<HTMLInputElement>('#' + i); if (x) x.value = v; } }
function telecharger(nom: string, txt: string, type: string) { const u = URL.createObjectURL(new Blob([txt], { type })), x = document.createElement('a'); x.href = u; x.download = nom; x.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
async function copie() {
  const ls: Record<string, string> = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; ls[k] = localStorage.getItem(k)!; } } catch { /* */ }
  const d = await donnees().catch(() => null); telecharger(`tempo-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(exporter(ls, d, Date.now())), 'application/json');
}
async function envoyerAvis() {
  const msg = (root.querySelector('#av') as HTMLTextAreaElement).value.trim(); if (msg.length < 3 || avis === 'envoi') return; avis = 'envoi';
  const ua = navigator.userAgent, os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : 'ordinateur', version = document.querySelector('meta[name="tempo-version"]')?.getAttribute('content') || 'dev';
  try { const r = await fetch('/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'autre', msg, ecran: 'débutant', version, appareil: `${os} · ${innerWidth}×${innerHeight}`, lang: LANGUE }) }); if (!r.ok) throw new Error(); avis = 'ok'; dessiner(); }
  catch { avis = L('Envoi impossible pour le moment. Réessaie quand tu as du réseau.', 'Couldn’t send it for now. Try again when you’re online.'); dessiner(); const t = root.querySelector('#av') as HTMLTextAreaElement | null; if (t) t.value = msg; }
}

/* ------------------------------------------------------------ lancement */
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (S) { void V.ecranAllume().then((ok) => { ecranOk = ok; }); tic(); } if (W) { void V.ecranAllume(); tic(); } if (!S && !W && !root.querySelector('input:focus')) dessiner(); });
try { history.replaceState({ n: 0 }, ''); } catch { /* */ }
if (S && E) { mesurerDistance(); boucle(); void V.ecranAllume().then((ok) => { ecranOk = ok; }); }
dessiner(); if (S) tic();
/* mise à jour en arrière-plan ; jamais de rechargement pendant une séance */
if ('serviceWorker' in navigator) {
  const avait = !!navigator.serviceWorker.controller; let faite = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (avait && !faite && !S && !W && !apres && !renfoFait && E) { faite = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then((r) => document.addEventListener('visibilitychange', () => { if (!document.hidden && !S && !W) r.update().catch(() => {}); })).catch(() => {});
}
