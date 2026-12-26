// Version débutant de Tempo (demande de judo, 26 déc. 2026) : appli à part, servie par debutant.html, pour une personne qui n'a
// jamais couru. Trois rubriques (Aujourd'hui, Programme, Apprendre), une séance guidée à la voix, aucun terme de coureur.
// Calculs : core/debutant.ts (testé). Textes : textes.ts. Données : clé « tempo-debutant » ; chaque séance est aussi écrite dans
// les sorties notées à la main (IndexedDB « data ».manuel), pour ne rien perdre en passant à la version complète.
import * as D from '../core/debutant.ts';
import type { Bloc } from '../core/beginner.ts';
import { exporter } from '../core/sauvegarde.ts';
import { articles, duree, fois, groupes, jourNom, L, LANGUE, loc, mettreLangue, mn, mots, nb, santeQ, sources, type Langue } from './textes.ts';
import * as V from './voix.ts';

const CLE = 'tempo-debutant', CLE_SEANCE = 'tempo-debutant-seance';
const lire = (k: string): any => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const ecrire = (k: string, v: unknown) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage plein ou refusé */ } };
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const root = document.getElementById('app')!;

/* ------------------------------------------------------------ état */
let E: D.Etat | null = D.lireEtat(lire(CLE));
const garder = (e: D.Etat) => { E = e; ecrire(CLE, e); };
let onglet: 'jour' | 'programme' | 'apprendre' = 'jour';
type Page = { p: string; id?: string };
let pile: Page[] = [];
let S: D.Course | null = lire(CLE_SEANCE);
if (S && (!Array.isArray(S.blocs) || typeof S.debut !== 'number' || Date.now() - S.debut > 6 * 36e5)) { S = null; ecrire(CLE_SEANCE, null); }
/** Questions du premier lancement, puis réponses après une séance. */
let Q: { i: number; prenom: string; niveau: number | null; but: D.But | null; jours: number[]; sante: string[]; rien: boolean; msg: string } = { i: 0, prenom: '', niveau: null, but: null, jours: [0, 2, 5], sante: [], rien: false, msg: '' };
let apres: { id: string; etape: 'effort' | 'mal' | 'fin' | 'alerte'; mal: boolean } | null = null;
let ecranOk = true;

/* langue : celle de Tempo si elle est choisie, sinon celle du téléphone ; français et anglais seulement */
{ const l = lire('coach-lang') || (navigator.language || 'fr').slice(0, 2).toLowerCase(); mettreLangue(l === 'fr' ? 'fr' : 'en'); }
const FONDS = ['auto', 'papier', 'nuit'] as const;
const fondLu = () => { try { const b = localStorage.getItem('tempo-bg') || 'auto'; return b === 'auto' || b === 'nuit' ? b : 'papier'; } catch { return 'auto'; } };
const sombre = matchMedia('(prefers-color-scheme: dark)');
function fond() {
  const b = fondLu(), nuit = b === 'nuit' || (b === 'auto' && sombre.matches); document.documentElement.dataset.fond = nuit ? 'nuit' : 'clair';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', S && !apres && enCourse() ? '#B8300E' : nuit ? '#0E1118' : '#EFEDE6');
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
const recopier = (f: D.Faite | null, id: string) => { void donnees((d) => { d.manuel = (d.manuel || []).filter((m: any) => m.id !== id); if (f) d.manuel.push({ id, date: f.date, min: f.min, km: null, rpe: f.ressenti ? EFFORT[f.ressenti] : null }); }).catch(() => {}); };

/* ------------------------------------------------------------ morceaux d'écran */
const btn = (a: string, txt: string, cl = 'b1', x = '') => `<button type="button" class="${cl}" data-a="${a}" ${x}>${txt}</button>`;
const ligne = (a: string, txt: string, val = '', x = '') => `<button type="button" class="li" data-a="${a}" ${x}><span>${txt}</span><span class="li-v">${val} <i aria-hidden="true">›</i></span></button>`;
/** La séance en un dessin : hautes barres rouges = courir, basses = marcher ; la largeur est la durée. */
const bande = (b: Bloc[], ici = -1, cl = '') => `<div class="bande ${cl}" aria-hidden="true">${b.map((x, i) => `<i class="${x.type === 'course' ? 'c' : 'm'}${ici >= 0 && i < ici ? ' ok' : i === ici ? ' ici' : ''}" style="flex-grow:${x.min}"></i>`).join('')}</div>`;
const legende = () => `<p class="leg"><span><i class="c"></i>${L('courir', 'run')}</span><span><i class="m"></i>${L('marcher', 'walk')}</span></p>`;
function consigne(b: Bloc[]): { h: string; p: string } {
  const r = D.resume(b);
  if (!r.course) return { h: L(`Marche ${mn(r.min)}.`, `Walk for ${mn(r.min)}.`), p: L('D’un bon pas, sans courir.', 'At a brisk pace, without running.') };
  const autour = L(`${mn(r.min)} en tout, avec cinq minutes de marche avant et après.`, `${mn(r.min)} in total, with five minutes of walking before and after.`);
  if (r.fois === 1) return { h: L(`Cours ${mn(r.course)} sans t’arrêter.`, `Run for ${mn(r.course)} without stopping.`), p: autour };
  return { h: L(`Cours ${mn(r.course)}, marche ${mn(r.marche)}.`, `Run ${mn(r.course)}, walk ${mn(r.marche)}.`), p: `<b>${L(`À faire ${fois(r.fois)}.`, `Do it ${fois(r.fois)}.`)}</b> ${autour}` };
}
const semTxt = (w: D.SemaineD) => { const r = D.resume(w.blocs); return r.fois === 1 ? L(`Courir ${mn(r.course)} sans s’arrêter`, `Run ${mn(r.course)} without stopping`) : L(`Courir ${r.course} min, marcher ${r.marche} min, ${r.fois} fois`, `Run ${r.course} min, walk ${r.marche} min, ${r.fois} times`); };
const quand = (t: number, now = Date.now()) => { const n = D.ecartJours(now, t); return n === 0 ? L('aujourd’hui', 'today') : n === 1 ? L('demain', 'tomorrow') : n < 7 ? new Date(t).toLocaleDateString(loc(), { weekday: 'long' }) : new Date(t).toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' }); };
const leconDuJour = () => { const A = articles(); return A[Math.min(E!.F.length, 1e4) % A.length]; };
const lecon = () => { const a = leconDuJour(); return `<button type="button" class="lecon" data-a="article" data-id="${a.id}"><small>${L('À savoir', 'Good to know')}</small><b>${a.titre}</b><span>${a.court}</span></button>`; };

/* ------------------------------------------------------------ premier lancement */
const ETAPES = ['bienvenue', 'prenom', 'niveau', 'but', 'jours', 'sante', 'pret'] as const;
const NIV = (): [number, string][] => [[0, L('Moins d’une minute, ou je ne sais pas', 'Less than a minute, or I don’t know')], [1, L('Quelques minutes', 'A few minutes')], [2, L('Entre 5 et 15 minutes', '5 to 15 minutes')], [3, L('Entre 15 et 30 minutes', '15 to 30 minutes')], [4, L('Plus de 30 minutes', 'More than 30 minutes')]];
const BUTS = (): [D.But, string, string][] => [['30min', L('Courir 30 minutes sans m’arrêter', 'Run 30 minutes without stopping'), L('le plus choisi pour débuter', 'the usual first goal')], ['5k', L('Finir mon premier 5 km', 'Finish my first 5K'), L('environ 35 à 45 minutes de course', 'about 35 to 45 minutes of running')], ['forme', L('Bouger régulièrement', 'Be active regularly'), L('sans objectif précis', 'no particular target')]];
const choix = <T,>(a: string, l: [T, string, string?][], v: T | null) => `<div class="choix" role="radiogroup">${l.map(([k, t, s]) => `<button type="button" role="radio" aria-checked="${k === v}" data-a="${a}" data-v="${k}"><span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span></button>`).join('')}</div>`;
const jours7 = (j: number[]) => `<div class="j7" role="group" aria-label="${L('Jours de séance', 'Session days')}">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<button type="button" data-a="jour7" data-v="${i}" aria-pressed="${j.includes(i)}" aria-label="${jourNom(i)}">${jourNom(i).slice(0, 2)}</button>`).join('')}</div>`;
const joursPhrase = (j: number[]) => (D.joursValides(j, j.length as 2 | 3) && j.length >= 2 ? j.map(jourNom).join(', ').replace(/, ([^,]*)$/, L(' et $1', ' and $1')) : '');
const santeListe = (c: string[]) => `<div class="coche">${santeQ().map(([k, t]) => `<button type="button" role="checkbox" aria-checked="${c.includes(k)}" data-a="sante" data-v="${k}"><i aria-hidden="true"></i><span>${t}</span></button>`).join('')}</div>`;
const etatDeQ = (): D.Etat => { const e = D.nouveau({ prenom: Q.prenom.trim().slice(0, 40), but: Q.but || '30min', niveau: Math.min(3, Q.niveau ?? 0) as 0, jours: Q.jours, sante: Q.sante.filter((k) => k !== 'blessure'), accord: null, cree: Date.now(), voix: true }); return { ...e, douleur: Q.sante.includes('blessure') ? Date.now() : null }; };
function accueil(): string {
  const e = ETAPES[Q.i]; let h = '', c = '', ok = true, txt = L('Continuer', 'Continue');
  if (e === 'bienvenue') {
    h = L('Tu n’as jamais couru ? C’est ici.', 'Never run before? Start here.'); txt = L('Commencer', 'Start');
    c = `<ol class="trois"><li><b>${L('Tu marches, tu cours un peu.', 'You walk, you run a little.')}</b> ${L('Une minute pour commencer.', 'One minute to begin with.')}</li><li><b>${L('Ton téléphone te guide.', 'Your phone guides you.')}</b> ${L('Il te dit quand courir et quand marcher.', 'It tells you when to run and when to walk.')}</li><li><b>${L('En deux à trois mois,', 'In two to three months,')}</b> ${L('tu cours trente minutes sans t’arrêter.', 'you run for thirty minutes without stopping.')}</li></ol>`;
  } else if (e === 'prenom') { h = L('Comment tu t’appelles ?', 'What’s your name?'); c = `<label class="sr" for="q-prenom">${L('Prénom', 'First name')}</label><input id="q-prenom" class="champ" maxlength="40" autocomplete="given-name" value="${esc(Q.prenom)}" placeholder="${L('Ton prénom', 'Your first name')}">`; if (!Q.prenom.trim()) txt = L('Passer', 'Skip'); }
  else if (e === 'niveau') {
    h = L('Aujourd’hui, tu peux courir combien de temps ?', 'How long can you run today?'); ok = Q.niveau != null && Q.niveau < 4;
    c = `<p class="aide">${L('Tout doucement, sans t’arrêter. Au hasard, c’est très bien.', 'Very slowly, without stopping. A guess is fine.')}</p>${choix('niveau', NIV(), Q.niveau)}${Q.niveau === 4 ? `<div class="note"><b>${L('Tu ne débutes plus.', 'You’re past the beginning.')}</b><p>${L('Ce programme serait trop facile pour toi. La version complète de Tempo te conviendra mieux.', 'This programme would be too easy for you. The full version of Tempo will suit you better.')}</p>${btn('complete', L('Ouvrir la version complète', 'Open the full version'), 'b2')}</div>` : ''}`;
  } else if (e === 'but') { h = L('Tu voudrais arriver à quoi ?', 'What would you like to reach?'); ok = !!Q.but; c = choix('but', BUTS(), Q.but); }
  else if (e === 'jours') {
    h = L('Quels jours ?', 'Which days?'); ok = !!joursPhrase(Q.jours);
    c = `<p class="aide">${L('Deux ou trois jours, avec toujours un jour de repos entre deux.', 'Two or three days, always with a rest day in between.')}</p>${jours7(Q.jours)}<p class="j7-p" aria-live="polite">${ok ? joursPhrase(Q.jours) : L('Choisis au moins deux jours.', 'Choose at least two days.')}</p><p class="aide">${L('Compte 40 minutes par séance. Tu pourras changer quand tu veux.', 'Allow 40 minutes per session. You can change this any time.')}</p>`;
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
        : `${escalier(P, -1)}<p class="gros">${L(`${nb(P.length, 'semaine', 'week')}, ${Q.jours.length} séances par semaine. Tu passes de ${mn(P[0].long)} à ${mn(P[P.length - 1].long)} de course sans t’arrêter.`, `${nb(P.length, 'semaine', 'week')}, ${Q.jours.length} sessions a week. You go from ${mn(P[0].long)} to ${mn(P[P.length - 1].long)} of running without stopping.`)}</p>`;
      if (x.douleur != null) c += `<p class="aide">${L('Tu as mal en ce moment : on commence quand la douleur est partie.', 'Something hurts at the moment: we’ll start when the pain has gone.')}</p>`;
      else if (j.type === 'seance' || j.type === 'repos') c += `<p class="aide">${L('Première séance : ', 'First session: ')}<b>${j.type === 'seance' ? quand(Date.now()) : quand(j.prochaine)}</b>.</p>`;
    }
  }
  return `<main class="q" data-etape="${e}"><header class="q-h">${Q.i ? `<button type="button" class="ic" data-a="q-ret" aria-label="${L('Retour', 'Back')}">‹</button>` : langues()}<span class="q-pts" aria-hidden="true">${ETAPES.slice(1).map((_, i) => `<i class="${i < Q.i ? 'on' : ''}"></i>`).join('')}</span></header>
    <h1 tabindex="-1">${h}</h1><div class="q-c">${c}</div><footer>${btn('q-suite', txt, 'b1', ok ? '' : 'disabled')}${e === 'bienvenue' ? btn('complete', L('Je cours déjà', 'I already run'), 'lien') : ''}</footer></main>`;
}
const langues = () => `<span class="seg" role="group" aria-label="Langue · Language">${(['fr', 'en'] as Langue[]).map((l) => `<button type="button" data-a="langue" data-v="${l}" aria-pressed="${LANGUE === l}">${l.toUpperCase()}</button>`).join('')}</span>`;

/* ------------------------------------------------------------ Aujourd'hui */
function ecranJour(): string {
  const e = E!, j = D.aujourdhui(e, Date.now()), P = D.position(e), nom = e.R.prenom ? L(`Bonjour ${esc(e.R.prenom)}`, `Hello ${esc(e.R.prenom)}`) : new Date().toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' });
  const tete = (h: string, k = '') => `<p class="k">${k || nom}</p><h1 tabindex="-1">${h}</h1>`;
  const ou = (s: number, k: number) => L(`Semaine ${s + 1} · séance ${k + 1} sur ${P.semaines[s].n}`, `Week ${s + 1} · session ${k + 1} of ${P.semaines[s].n}`);
  if (j.type === 'medecin') return tete(L('Vois d’abord un médecin.', 'See a doctor first.')) + `<p class="gros">${L('Une douleur dans la poitrine ou un malaise, ça se vérifie avant de courir. Ton programme t’attend.', 'Chest pain or fainting needs checking before you run. Your programme will wait for you.')}</p>${btn('accord', L('Mon médecin est d’accord', 'My doctor agrees'), 'b2')}<p class="aide">${L('Si ça t’arrive maintenant : appelle le 15 ou le 112.', 'If it’s happening now: call 112, or your local emergency number.')}</p>`;
  if (j.type === 'douleur') return tete(L('On laisse passer la douleur.', 'Let the pain pass.')) + `<p class="gros">${L('Ne cours pas tant que tu as mal. Tu ne perds rien : ton programme t’attend.', 'Don’t run while it hurts. You lose nothing: your programme is waiting.')}</p>${j.jours >= 7 ? `<div class="note"><b>${L(`Ça fait ${nb(j.jours, 'jour', 'day')}.`, `It’s been ${nb(j.jours, 'jour', 'day')}.`)}</b><p>${L('Montre cette douleur à un médecin ou à un kiné.', 'Show this pain to a doctor or a physio.')}</p></div>` : ''}${btn('plusmal', L('Je n’ai plus mal', 'It no longer hurts'), 'b1')}${ligne('article', L('Courbature ou blessure ?', 'Sore or injured?'), '', 'data-id="courbatures"')}`;
  if (j.type === 'fini') { const g = D.progres(e); return tete(L('Tu l’as fait.', 'You did it.')) + `<p class="gros">${L(`Au début, tu courais ${mn(g.depart)}. Maintenant, tu cours ${mn(g.longue)} sans t’arrêter.`, `At the start, you ran for ${mn(g.depart)}. Now you run for ${mn(g.longue)} without stopping.`)}</p>${btn('entretien', L('Continuer à ce rythme', 'Carry on at this level'), 'b1')}${btn('complete', L('Passer à la version complète', 'Move to the full version'), 'b2')}<p class="aide">${L('La version complète prépare des courses et suit une montre. Elle parle un langage de coureur : tu en as maintenant un peu l’habitude.', 'The full version prepares you for races and works with a watch. It uses runners’ language: you’re getting used to it now.')}</p>`; }
  const w = P.semaines[j.semaine], c = consigne(j.blocs), k = j.marche ? L('En attendant l’accord de ton médecin', 'Until your doctor agrees') : P.fini ? L('Tu gardes ton niveau', 'Keeping your level') : ou(j.semaine, j.k);
  if (j.type === 'seance' && j.recul) return tete(L('Content de te revoir.', 'Good to see you again.')) + `<p class="gros">${L('Tu n’as pas couru depuis un moment. Pour tes jambes, mieux vaut reprendre un peu plus bas.', 'You haven’t run for a while. For your legs, it’s better to start again a little lower.')}</p>${btn('reculer', L(`Reprendre à la semaine ${j.semaine - j.recul + 1}`, `Restart from week ${j.semaine - j.recul + 1}`), 'b1', `data-v="${j.recul}"`)}${btn('garder', L('Continuer où j’en étais', 'Carry on where I was'), 'b2')}`;
  if (j.type === 'seance') {
    const note = !j.marche && w.douce && !P.fini ? L('Semaine plus douce : ton corps récupère.', 'A gentler week: your body recovers.') : j.retard ? L('Elle t’attendait. Tu n’as rien perdu.', 'It was waiting for you. You haven’t lost anything.') : '';
    return tete(c.h, k) + `<p class="gros">${c.p}</p>${bande(j.blocs)}${j.marche ? '' : legende()}${note ? `<p class="aide">${note}</p>` : ''}${btn('avant', L('Commencer', 'Start'), 'b1')}${btn('deja', L('Je l’ai déjà faite', 'I’ve already done it'), 'lien')}${j.marche ? '' : lecon()}${j.marche ? ligne('accord', L('Mon médecin est d’accord pour que je coure', 'My doctor agrees that I can run')) : conseilMedecin()}`;
  }
  return tete(j.faite ? L('C’est fait. Repose-toi.', 'Done. Now rest.') : L('Aujourd’hui, repos.', 'Rest day.')) + `<p class="gros">${L('Ton corps devient plus solide quand tu te reposes.', 'Your body gets stronger while you rest.')}</p>
    <div class="suite"><small>${L('Prochaine séance', 'Next session')}</small><b>${quand(j.prochaine)}</b><span>${j.marche ? c.h : semTxt(w)}</span>${bande(j.blocs)}</div>${j.possible ? btn('avant', L('Je préfère la faire aujourd’hui', 'I’d rather do it today'), 'b2') : ''}${lecon()}`;
}
const conseilMedecin = () => (D.permis(E!.R).conseil ? `<p class="aide">${L('Tu suis un traitement ou une maladie : parle de ce programme à ton médecin.', 'You have a condition or take medication: tell your doctor about this programme.')}</p>` : '');

/* ------------------------------------------------------------ Programme */
/** L'escalier : une barre par semaine, sa hauteur est la plus longue course sans marcher. */
function escalier(P: D.SemaineD[], ici: number, fini = false): string {
  const max = Math.max(...P.map((w) => w.long));
  return `<div class="esc" role="img" aria-label="${L(`De ${mn(P[0].long)} à ${mn(max)} de course sans marcher`, `From ${mn(P[0].long)} to ${mn(max)} of running without walking`)}">${P.map((w, i) => `<i class="${fini || i < ici ? 'ok' : i === ici ? 'ici' : ''}" style="height:${Math.max(4, w.long / max * 100).toFixed(1)}%"></i>`).join('')}</div><p class="esc-l"><span>${P[0].long} min</span><span>${P[P.length - 1].long} min</span></p>`;
}
function ecranProgramme(): string {
  const e = E!, P = D.position(e), g = D.progres(e), marche = D.permis(e.R).quoi !== 'course';
  const liste = P.semaines.map((w, i) => { const f = P.fini || i < P.i, ici = !P.fini && i === P.i;
    return `<li class="${f ? 'ok' : ici ? 'ici' : ''}"><b>${L('Semaine', 'Week')} ${i + 1}</b><span>${semTxt(w)}${w.refaite ? ` · ${L('refaite', 'repeated')}` : w.douce ? ` · ${L('plus douce', 'gentler')}` : ''}</span><em>${f ? `<span class="sr">${L('faite', 'done')}</span>✓` : ici ? L(`${P.k} sur ${w.n}`, `${P.k} of ${w.n}`) : ''}</em></li>`; }).join('');
  return `<p class="k">${BUTS().find((b) => b[0] === e.R.but)![1]}</p><h1 tabindex="-1">${P.fini ? L('Programme terminé.', 'Programme complete.') : L(`Semaine ${P.i + 1} sur ${P.semaines.length}.`, `Week ${P.i + 1} of ${P.semaines.length}.`)}</h1>
    ${escalier(P.semaines, P.i, P.fini)}<p class="aide">${L('Chaque barre est une semaine. Sa hauteur : le temps couru sans marcher.', 'Each bar is a week. Its height: the time run without walking.')}</p>
    ${marche ? `<div class="note"><p>${L('La course commence quand ton médecin est d’accord. En attendant, tes marches comptent aussi.', 'Running starts when your doctor agrees. Until then, your walks count too.')}</p></div>` : ''}
    ${g.seances ? `<dl class="fait"><div><dt>${L('Séances faites', 'Sessions done')}</dt><dd>${g.seances}</dd></div><div><dt>${L('Temps dehors', 'Time outside')}</dt><dd>${duree(g.minutes)}</dd></div>${g.longue ? `<div><dt>${L('Sans marcher', 'Without walking')}</dt><dd>${g.longue} min</dd></div>` : ''}</dl>` : ''}
    <h2>${L('Toutes les semaines', 'Every week')}</h2><ol class="sem">${liste}</ol>
    <h2>${L('L’adapter', 'Adapt it')}</h2>${P.fini ? '' : ligne('refaire', L('Refaire une semaine', 'Repeat a week'))}${ligne('page', L('Changer mes jours', 'Change my days'), joursCourts(e.R.jours), 'data-v="jours"')}${g.seances ? ligne('page', L('Mes séances', 'My sessions'), String(g.seances), 'data-v="journal"') : ''}`;
}
const joursCourts = (j: number[]) => j.map((i) => jourNom(i).slice(0, 3)).join(', ');

/* ------------------------------------------------------------ Apprendre */
const ecranApprendre = () => `<h1 tabindex="-1">${L('Tes questions.', 'Your questions.')}</h1>
  <button type="button" class="urgence" data-a="page" data-v="alerte"><b>${L('Quand s’arrêter tout de suite', 'When to stop right away')}</b><span>${L('À lire une fois, avant de courir.', 'Read it once, before you run.')}</span></button>
  ${groupes().map(([g, t]) => `<h2>${t}</h2>${articles().filter((a) => a.groupe === g).map((a) => ligne('article', a.titre, '', `data-id="${a.id}"`)).join('')}`).join('')}
  <h2>${L('Pour comprendre les autres', 'Understanding others')}</h2>${ligne('page', L('Les mots des coureurs', 'Runners’ words'), '', 'data-v="mots"')}${ligne('page', L('Comment marche cette appli', 'How this app works'), '', 'data-v="appli"')}${ligne('page', L('D’où viennent ces conseils', 'Where this advice comes from'), '', 'data-v="sources"')}`;

/* ------------------------------------------------------------ pages */
const alerteTxt = () => `<p class="gros">${L('Arrête-toi et demande de l’aide si tu ressens :', 'Stop and ask for help if you feel:')}</p><ul class="puces"><li>${L('une douleur ou un poids dans la poitrine, le bras ou la mâchoire', 'pain or pressure in your chest, arm or jaw')}</li><li>${L('un malaise, la tête qui tourne', 'faint or dizzy')}</li><li>${L('le cœur qui bat de façon irrégulière', 'your heart beating irregularly')}</li><li>${L('un manque d’air qui ne passe pas en marchant', 'breathlessness that doesn’t ease when you walk')}</li></ul><a class="b1" href="tel:112">${L('Appeler le 112', 'Call 112')}</a><p class="aide">${L('En France, tu peux aussi appeler le 15.', 'In France you can also call 15.')} ${L('Même si ça passe, parles-en à un médecin avant de recourir.', 'Even if it passes, talk to a doctor before running again.')}</p>`;
let avis: 'vide' | 'envoi' | 'ok' | string = 'vide';
const PAGES: Record<string, () => [string, string]> = {
  avant: () => { const j = D.aujourdhui(E!, Date.now()), b = 'blocs' in j ? j.blocs : [];
    return [L('Avant de partir.', 'Before you go.'), `<ol class="trois"><li><b>${L('Monte le son.', 'Turn up the sound.')}</b> ${L('La voix te dit quand courir et quand marcher.', 'The voice tells you when to run and when to walk.')}</li><li><b>${L('Garde l’écran allumé.', 'Keep the screen on.')}</b> ${L('Si tu verrouilles le téléphone, la voix se tait.', 'If you lock the phone, the voice goes quiet.')}</li><li><b>${L('Va très lentement.', 'Go very slowly.')}</b> ${L('Tu dois pouvoir parler en courant.', 'You should be able to talk while running.')}</li></ol>${V.voixDispo() ? btn('essai', L('Essayer la voix', 'Try the voice'), 'b2') : ''}${btn('go', L(`Démarrer · ${D.resume(b).min} min`, `Start · ${D.resume(b).min} min`), 'b1')}`]; },
  jours: () => [L('Tes jours.', 'Your days.'), `<p class="aide">${L('Deux ou trois jours, avec toujours un jour de repos entre deux.', 'Two or three days, always with a rest day in between.')}</p>${jours7(Q.jours)}<p class="j7-p" aria-live="polite">${joursPhrase(Q.jours) || L('Choisis au moins deux jours.', 'Choose at least two days.')}</p>${Q.jours.length !== E!.R.jours.length && joursPhrase(Q.jours) && D.position(E!).k ? `<p class="aide">${L('Le nombre de séances change : ta semaine en cours repart à sa première séance.', 'The number of sessions changes: your current week starts again at its first session.')}</p>` : ''}${btn('jours-ok', L('Enregistrer', 'Save'), 'b1', joursPhrase(Q.jours) ? '' : 'disabled')}`],
  journal: () => [L('Mes séances.', 'My sessions.'), `<ol class="jl">${E!.F.slice().reverse().map((f) => `<li><span><b>${new Date(f.date).toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' })}</b><small>${duree(f.min)}${f.long ? ` · ${L(`${mn(f.long)} sans marcher`, `${mn(f.long)} without walking`)}` : ''}${f.ressenti ? ` · ${RES()[f.ressenti]}` : ''}${f.compte || f.marche ? '' : ` · ${L('arrêtée avant la fin', 'stopped early')}`}</small></span><button type="button" class="x" data-a="effacer" data-id="${f.id}" aria-label="${L('Effacer cette séance', 'Delete this session')}">×</button></li>`).join('')}</ol>`],
  refaire: () => { const P = D.position(E!), av = P.i > 0;
    return [L('Refaire une semaine.', 'Repeat a week.'), `<p class="gros">${L('Autant de fois que tu veux. Ce n’est pas un échec : c’est comme ça qu’on progresse sans se blesser.', 'As many times as you like. It isn’t failing: it’s how you progress without getting hurt.')}</p>${btn('refaire-ok', P.k || !av ? L(`Ajouter une deuxième semaine ${P.i + 1}`, `Add a second week ${P.i + 1}`) : L(`Refaire la semaine ${P.i}`, `Repeat week ${P.i}`), 'b1')}${av ? btn('reculer', L(`Repartir au début de la semaine ${P.i}`, `Go back to the start of week ${P.i}`), 'b2', 'data-v="1"') : ''}`]; },
  mots: () => [L('Les mots des coureurs.', 'Runners’ words.'), `<p class="aide">${L('Tu n’en as pas besoin pour courir. C’est pour comprendre les autres.', 'You don’t need them to run. They’re for understanding others.')}</p><dl class="mots">${mots().map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`],
  appli: () => [L('Comment ça marche.', 'How it works.'), `<div class="texte"><h2>${L('Aujourd’hui', 'Today')}</h2><p>${L('Ta séance du jour, ou ton jour de repos. Touche « Commencer », puis écoute.', 'Today’s session, or your rest day. Tap “Start”, then listen.')}</p><h2>${L('Et si je rate une séance ?', 'What if I miss a session?')}</h2><p>${L('Elle t’attend. Le programme avance quand tu fais tes séances, pas quand les jours passent.', 'It waits for you. The programme moves on when you do your sessions, not when days go by.')}</p><h2>${L('Et si c’est trop dur ?', 'What if it’s too hard?')}</h2><p>${L('Dis-le après la séance : Tempo te propose de refaire la semaine.', 'Say so after the session: Tempo offers to repeat the week.')}</p><h2>${L('Il me faut une montre ?', 'Do I need a watch?')}</h2><p>${L('Non. Ton téléphone suffit, dans la main, une poche ou un brassard.', 'No. Your phone is enough, in your hand, a pocket or an armband.')}</p></div>`],
  sources: () => [L('D’où viennent ces conseils.', 'Where this advice comes from.'), `<div class="texte">${sources().map((s) => `<h2 translate="no">${s.u ? `<a href="${s.u}" target="_blank" rel="noopener">${s.c}</a>` : s.c}</h2><p>${s.use}</p>`).join('')}<p class="aide">${L('Tempo ne remplace pas un médecin.', 'Tempo is not a substitute for a doctor.')}</p></div>`],
  alerte: () => [L('Quand s’arrêter tout de suite.', 'When to stop right away.'), alerteTxt()],
  reglages: () => [L('Réglages.', 'Settings.'), `<label class="cp"><span>${L('Prénom', 'First name')}</span><input id="r-prenom" class="champ" maxlength="40" autocomplete="given-name" value="${esc(E!.R.prenom)}"></label>
    ${ligne('page', L('Mes jours', 'My days'), joursCourts(E!.R.jours), 'data-v="jours"')}
    <div class="li"><span>${L('Voix pendant la séance', 'Voice during sessions')}</span><button type="button" class="sw" role="switch" aria-checked="${E!.R.voix}" data-a="voix" aria-label="${L('Voix pendant la séance', 'Voice during sessions')}"><i></i></button></div>
    <div class="li"><span>${L('Langue', 'Language')}</span>${langues()}</div>
    <div class="li"><span>${L('Fond', 'Background')}</span><span class="seg" role="group">${FONDS.map((f, i) => `<button type="button" data-a="fond" data-v="${f}" aria-pressed="${fondLu() === f}">${['Auto', L('Clair', 'Light'), L('Nuit', 'Dark')][i]}</button>`).join('')}</span></div>
    ${ligne('page', L('Mes réponses de santé', 'My health answers'), '', 'data-v="sante"')}${ligne('page', L('Un problème, une idée ?', 'A problem, an idea?'), '', 'data-v="avis"')}${ligne('exporter', L('Garder une copie de mes données', 'Keep a copy of my data'))}${ligne('page', L('Je cours déjà : version complète', 'I already run: full version'), '', 'data-v="complete"')}${ligne('page', L('Tout recommencer', 'Start over'), '', 'data-v="zero"')}`],
  sante: () => [L('Ta santé.', 'Your health.'), `<p class="aide">${L('Coche ce qui te concerne. Ça reste sur ton téléphone.', 'Tick what applies to you. It stays on your phone.')}</p>${santeListe(E!.R.sante).replace(/<button[^>]*data-v="blessure".*?<\/button>/, '')}${btn('fermer', L('C’est bon', 'Done'), 'b1')}`],
  complete: () => [L('La version complète.', 'The full version.'), `<p class="gros">${L('Pour les personnes qui courent déjà trente minutes : plan pour une course, vitesses, montre, nutrition.', 'For people who already run for thirty minutes: race plans, speeds, watch, nutrition.')}</p><p class="aide">${L('Tes séances y seront. Tu pourras revenir ici quand tu veux, dans Moi.', 'Your sessions will be there. You can come back here any time, from Me.')}</p>${btn('complete', L('Ouvrir la version complète', 'Open the full version'), 'b1')}`],
  zero: () => [L('Tout recommencer ?', 'Start over?'), `<p class="gros">${L('Ton programme et tes séances de cette version seront effacés de ce téléphone.', 'Your programme and the sessions from this version will be deleted from this phone.')}</p>${btn('zero', L('Tout effacer', 'Delete everything'), 'b1')}${btn('fermer', L('Annuler', 'Cancel'), 'b2')}`],
  avis: () => [L('Un problème, une idée ?', 'A problem, an idea?'), avis === 'ok' ? `<p class="gros">${L('Merci, c’est envoyé.', 'Thank you, it’s sent.')}</p>` : `<p class="aide">${L('Surtout si quelque chose n’est pas clair : c’est comme ça que l’appli s’améliore.', 'Especially if something isn’t clear: that’s how the app improves.')}</p><label class="sr" for="av">${L('Ton message', 'Your message')}</label><textarea id="av" class="champ" rows="6" maxlength="2000"></textarea>${avis !== 'vide' && avis !== 'envoi' ? `<p class="err" role="alert">${esc(avis)}</p>` : ''}${btn('avis', L('Envoyer', 'Send'), 'b1')}`],
};
const article = (id: string): [string, string] => { const a = articles().find((x) => x.id === id) || articles()[0]; const src = sources(); return [a.titre, `<p class="gros">${a.court}</p><div class="texte">${a.p.map((x) => `<p>${x}</p>`).join('')}</div>${a.src ? `<details class="src"><summary>${L('Source', 'Source')}</summary>${a.src.map((s) => src.find((x) => x.id === s)!).map((s) => `<p>${s.u ? `<a href="${s.u}" target="_blank" rel="noopener" translate="no">${s.c}</a>` : `<b>${s.c}</b>`} ${s.use}</p>`).join('')}</details>` : ''}`]; };

/* ------------------------------------------------------------ séance guidée */
const enCourse = () => !!S && S.blocs[D.ou(S, Date.now()).i].type === 'course' && !D.ou(S, Date.now()).fini;
const mmss = (s: number) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
let minuteur: ReturnType<typeof setInterval> | null = null, vu = { i: -1, dix: -1, moitie: false }, arretDemande = false;
const parle = (t: string) => { if (E?.R.voix !== false) V.dire(t); };
function annonce(i: number) {
  const b = S!.blocs[i], n = S!.blocs.filter((x) => x.type === 'course').length, k = S!.blocs.slice(0, i + 1).filter((x) => x.type === 'course').length;
  V.vibrer(b.type === 'course' ? [400, 150, 400] : 600); V.bip(b.type === 'course' ? 2 : 1);
  if (S!.marche) return parle(L(`C’est parti. Marche ${mn(b.min)}, d’un bon pas.`, `Let’s go. Walk for ${mn(b.min)} at a brisk pace.`));
  if (i === 0) return parle(L(`C’est parti. Commence par marcher ${mn(b.min)}.`, `Let’s go. Start by walking for ${mn(b.min)}.`));
  if (i === S!.blocs.length - 1) return parle(L(`Bravo, tu as fini de courir. Marche encore ${mn(b.min)}.`, `Well done, you’ve finished running. Walk for ${mn(b.min)} more.`));
  if (b.type === 'marche') return parle(L(`Marche ${mn(b.min)}. Reprends ton souffle.`, `Walk for ${mn(b.min)}. Catch your breath.`));
  parle(`${n > 1 && k === n ? L('Dernière course. ', 'Last run. ') : ''}${L(`Cours doucement, ${mn(b.min)}.`, `Run gently for ${mn(b.min)}.`)}${k === 1 ? L(' Tu dois pouvoir parler.', ' You should be able to talk.') : ''}`);
}
function tic() {
  if (!S) return; const now = Date.now(), o = D.ou(S, now);
  if (o.fini) return finir(true);
  if (S.depuis == null) {
    if (o.i !== vu.i) { const reprise = vu.i < 0 && o.t > 3; vu = { i: o.i, dix: -1, moitie: vu.moitie }; if (!reprise) annonce(o.i); dessiner(); return; }
    const suiv = S.blocs[o.i + 1];
    if (o.reste <= 10 && vu.dix !== o.i && S.blocs[o.i].min >= 1 && suiv) { vu.dix = o.i; parle(suiv.type === 'course' ? L('Dans dix secondes, tu cours.', 'In ten seconds, you run.') : L('Dans dix secondes, tu marches.', 'In ten seconds, you walk.')); }
    else if (!vu.moitie && !S.marche && o.t >= o.tout / 2 && o.reste > 25 && S.blocs[o.i].min * 60 - o.reste > 12) { vu.moitie = true; parle(L('Tu as fait la moitié. Continue comme ça.', 'You’re halfway. Keep going.')); }
  }
  const c = root.querySelector('.g-t'); if (c) c.textContent = mmss(o.reste);
  const t = root.querySelector('.g-tot'); if (t) t.textContent = resteTxt(o.tout - o.t);
}
const resteTxt = (s: number) => L(`Encore ${mn(Math.max(1, Math.ceil(s / 60)))} en tout`, `${mn(Math.max(1, Math.ceil(s / 60)))} left in total`);
function ecranSeance(): string {
  const o = D.ou(S!, Date.now()), b = S!.blocs[o.i], c = b.type === 'course', s = S!.blocs[o.i + 1], n = S!.blocs.filter((x) => x.type === 'course').length, k = S!.blocs.slice(0, o.i + 1).filter((x) => x.type === 'course').length, pause = S!.depuis != null;
  if (arretDemande) return `<main class="g m" data-g="arret"><h1 tabindex="-1">${L('Tu t’arrêtes là ?', 'Stopping here?')}</h1><p class="gros">${L('Aucun problème. Ce que tu as fait compte déjà.', 'No problem. What you’ve done already counts.')}</p><div class="g-b">${btn('g-non', L('Reprendre la séance', 'Resume the session'), 'b1')}${btn('g-oui', L('Oui, j’arrête', 'Yes, I’m stopping'), 'b2')}${btn('g-mal', L('Je ne me sens pas bien', 'I don’t feel well'), 'lien')}</div></main>`;
  return `<main class="g ${c ? 'c' : 'm'}${pause ? ' p' : ''}" data-g="${b.type}"><p class="g-k">${pause ? L('En pause', 'Paused') : c && n > 1 ? L(`Course ${k} sur ${n}`, `Run ${k} of ${n}`) : !S!.marche && o.i === 0 ? L('Échauffement', 'Warm-up') : !S!.marche && !s ? L('Pour finir', 'To finish') : '&nbsp;'}</p>
    <h1 tabindex="-1" aria-live="assertive">${c ? L('Cours', 'Run') : L('Marche', 'Walk')}</h1><p class="g-t" role="timer">${mmss(o.reste)}</p>
    <p class="g-c">${c ? L('Doucement. Tu dois pouvoir parler.', 'Gently. You should be able to talk.') : o.i === 0 ? L('D’un bon pas, pour réveiller ton corps.', 'At a brisk pace, to wake up your body.') : L('Tranquillement. Reprends ton souffle.', 'Easily. Catch your breath.')}</p>
    <div class="g-bas">${bande(S!.blocs, o.i)}<p class="g-s"><span>${s ? L(`Ensuite : ${s.type === 'course' ? 'cours' : 'marche'} ${mn(s.min)}`, `Next: ${s.type === 'course' ? 'run' : 'walk'} for ${mn(s.min)}`) : L('Ensuite : c’est fini', 'Next: you’re done')}</span><span class="g-tot">${resteTxt(o.tout - o.t)}</span></p>${ecranOk ? '' : `<p class="g-e">${L('Règle ton téléphone pour que l’écran reste allumé : sinon, la voix se tait.', 'Set your phone to keep the screen on: otherwise the voice goes quiet.')}</p>`}
    <div class="g-b">${btn('g-pause', pause ? L('Reprendre', 'Resume') : L('Pause', 'Pause'), 'b1')}<div>${btn('g-passer', L('Passer', 'Skip'), 'lien')}${btn('g-stop', L('Arrêter', 'Stop'), 'lien')}</div></div></div></main>`;
}
async function lancer(blocs: Bloc[], marche: boolean) {
  S = D.demarrer(blocs, marche, Date.now()); ecrire(CLE_SEANCE, S); vu = { i: -1, dix: -1, moitie: false }; arretDemande = false; V.preparer(); boucle(); tic(); ecranOk = await V.ecranAllume(); dessiner();
}
function boucle() { if (minuteur) clearInterval(minuteur); minuteur = S ? setInterval(tic, 250) : null; }
function finir(complete: boolean) {
  if (!S || !E) return; const c = S, now = Date.now(), f = complete ? D.fait(c, now) : D.fait(c.depuis == null ? D.pauser(c, now) : c, now);
  S = null; ecrire(CLE_SEANCE, null); boucle(); V.ecranLibre(); arretDemande = false; pile = pile.filter((p) => p.p !== 'avant');
  if (f < 60) { dessiner(); return; } // moins d'une minute : lancée par erreur, rien à garder
  if (complete) { V.vibrer([200, 100, 200, 100, 500]); parle(L('C’est fini. Bravo !', 'All done. Well done!')); }
  // blocs passés : la plus longue course se lit sur le temps vraiment fait, jamais sur le temps sauté
  noterSeance(c.blocs, f, c.saut ? Math.min(D.plusLongCouru(c.blocs, f), D.resume(c.blocs).course) : D.plusLongCouru(c.blocs, f), c.marche, now);
}
function noterSeance(blocs: Bloc[], faitS: number, long: number, marche: boolean, now: number) {
  garder(D.terminer(E!, { date: now, blocs, faitS, longMin: long, marche })); const f = E!.F[E!.F.length - 1]; recopier(f, f.id); apres = { id: f.id, etape: 'effort', mal: false }; dessiner();
}

/* ------------------------------------------------------------ après la séance */
const RES = (): Record<D.Ressenti, string> => ({ facile: L('facile', 'easy'), bien: L('bien', 'good'), dur: L('trop dur', 'too hard') });
function ecranApres(): string {
  const f = E!.F.find((x) => x.id === apres!.id)!; let h = '', c = '';
  if (apres!.etape === 'effort') { h = f.compte || f.marche ? L('Bravo. C’était comment ?', 'Well done. How was it?') : L('C’est déjà ça. C’était comment ?', 'That’s a start. How was it?'); c = choix('effort', [['facile', L('Facile', 'Easy'), L('je pouvais parler tout le temps', 'I could talk the whole time')], ['bien', L('Bien', 'Good'), L('un peu dur, mais ça allait', 'a bit hard, but fine')], ['dur', L('Trop dur', 'Too hard'), L('je n’en pouvais plus', 'I was exhausted')]], null as D.Ressenti | null); }
  else if (apres!.etape === 'mal') { h = L('Tu as mal quelque part ?', 'Does anything hurt?'); c = choix('mal', [['non', L('Non', 'No')], ['raide', L('Un peu raide', 'A bit stiff'), L('dans les muscles, c’est normal', 'in the muscles, that’s normal')], ['oui', L('Oui, à un endroit précis', 'Yes, in one precise spot'), L('pied, genou, tibia, hanche…', 'foot, knee, shin, hip…')], ['poitrine', L('J’ai eu mal dans la poitrine, ou un malaise', 'I had chest pain, or felt faint')]], null as string | null); }
  else if (apres!.etape === 'alerte') { h = L('Arrête-toi ici.', 'Stop here.'); c = alerteTxt() + btn('apres-ok', L('J’ai compris', 'I understand'), 'b2'); }
  else {
    const g = D.progres(E!), j = D.aujourdhui(E!, Date.now()), record = f.long > 0 && E!.F.filter((x) => x !== f).every((x) => x.long < f.long), nx = apres!.mal ? '' : j.type === 'repos' ? L(`Prochaine séance : <b>${quand(j.prochaine)}</b>.`, `Next session: <b>${quand(j.prochaine)}</b>.`) : '';
    h = apres!.mal ? L('Repose-toi.', 'Rest now.') : record && E!.F.length > 1 ? L(`${mn(f.long)} sans marcher. C’est ton record.`, `${mn(f.long)} without walking. That’s your best.`) : !f.compte && !f.marche ? L('C’est déjà ça.', 'That’s a start.') : E!.F.length === 1 ? L('Ta première séance est faite.', 'Your first session is done.') : L(`${E!.F.length} séances faites.`, `${E!.F.length} sessions done.`);
    const dur = f.ressenti === 'dur' && f.compte && j.type !== 'fini';
    c = `<p class="gros">${apres!.mal ? L('Ne cours pas tant que tu as mal. Ton programme t’attend.', 'Don’t run while it hurts. Your programme will wait.') : f.compte || f.marche ? E!.F.length === 1 ? L(`${duree(f.min)} dehors. Le plus dur, c’était de commencer.`, `${duree(f.min)} outside. Starting was the hardest part.`) : L(`${duree(f.min)} aujourd’hui, ${duree(g.minutes)} depuis le début.`, `${duree(f.min)} today, ${duree(g.minutes)} since you started.`) : L('Tu referas cette séance la prochaine fois. Beaucoup de gens s’y reprennent à deux fois.', 'You’ll do this session again next time. Many people need two goes.')}</p>${nx ? `<p class="aide">${nx}</p>` : ''}
      ${dur ? `<div class="note"><b>${L('Trop dur ? On refait la semaine.', 'Too hard? Let’s repeat the week.')}</b><p>${L('Tu y retrouveras les mêmes séances. La deuxième fois, elles paraissent souvent plus faciles. Et ralentis encore.', 'You’ll get the same sessions. They often feel easier the second time. And slow down even more.')}</p>${btn('refaire-ok', L('Oui, refaire la semaine', 'Yes, repeat the week'), 'b2')}</div>` : f.ressenti === 'facile' && f.compte && !apres!.mal ? `<p class="aide">${L('Facile, c’est voulu : tes jambes ont besoin de temps. Garde cette vitesse.', 'Easy is the idea: your legs need time. Keep this speed.')}</p>` : ''}${btn('apres-ok', L('Terminer', 'Finish'), 'b1')}`;
  }
  return `<main class="q" data-apres="${apres!.etape}"><h1 tabindex="-1">${h}</h1><div class="q-c">${c}</div></main>`;
}

/* ------------------------------------------------------------ dessin et navigation */
const ONG = (): [typeof onglet, string, string][] => [['jour', L('Aujourd’hui', 'Today'), '<circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>'], ['programme', L('Programme', 'Programme'), '<path d="M4 20v-5h5v-5h5V5h6"/>'], ['apprendre', L('Apprendre', 'Learn'), '<path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 18v.01"/><circle cx="12" cy="12" r="9.5"/>']];
let dernier = '';
/** Espaces insécables du français, dans le texte seulement (jamais dans une balise) : pas de « ? » seul en début de ligne. */
const typo = (h: string) => LANGUE !== 'fr' ? h : h.replace(/<[^>]*>|[^<]+/g, (x) => x[0] === '<' ? x : x.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) (min|minutes?|h|km|fois)\b/g, '$1\u00a0$2'));
function dessiner() {
  document.documentElement.lang = LANGUE; const p = pile[pile.length - 1]; let h: string, cle: string;
  if (S && E) { h = ecranSeance(); cle = 'g'; }
  else if (apres && E) { h = ecranApres(); cle = 'a' + apres.etape; }
  else if (!E) { h = accueil(); cle = 'q' + Q.i; }
  else if (p) { const [t, c] = p.p === 'article' ? article(p.id!) : (PAGES[p.p] || PAGES.appli)(); h = `<main class="page" data-page="${p.p}"><header><button type="button" class="ic" data-a="fermer" aria-label="${L('Retour', 'Back')}">‹</button></header><h1 tabindex="-1">${t}</h1>${c}</main>`; cle = 'p' + pile.length + p.p + (p.id || ''); }
  else {
    const c = onglet === 'jour' ? ecranJour() : onglet === 'programme' ? ecranProgramme() : ecranApprendre();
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
  if (S) { history.pushState({ n: 1 }, ''); arretDemande = true; dessiner(); return; } // retour du téléphone pendant une séance : on demande d'abord
  if (pile.length) { pile.pop(); dessiner(); } else if (!E && Q.i > 0) { Q.i--; dessiner(); }
});
/** Quitte toutes les pages d'un coup (après une action qui change le programme). */
const accueilir = (o: typeof onglet) => { const n = pile.length; pile = []; onglet = o; dessiner(); if (n) history.go(-n); };
const versComplete = () => { try { localStorage.removeItem('tempo-version'); sessionStorage.setItem('tempo-onglet', 'jour'); } catch { /* */ } location.replace('./'); };
const bascule = (l: number[], v: number): number[] => { // un jour voisin d'un jour choisi le remplace : il y a toujours un jour de repos
  if (l.includes(v)) return l.filter((x) => x !== v); const r = l.filter((x) => ![1, 6].includes(Math.abs(x - v))); return (r.length >= 3 ? l : [...r, v]).sort((a, b) => a - b); };

root.addEventListener('click', (ev) => {
  const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (!b || (b as HTMLButtonElement).disabled) return;
  const a = b.dataset.a!, v = b.dataset.v ?? '', id = b.dataset.id ?? '', now = Date.now();
  switch (a) {
    case 'langue': mettreLangue(v as Langue); ecrire('coach-lang', v); dessiner(); break;
    case 'q-suite': if (Q.i < ETAPES.length - 1) { Q.i++; history.pushState({ q: Q.i }, ''); dessiner(); } else { garder(etatDeQ()); onglet = 'jour'; dernier = ''; dessiner(); } break;
    case 'q-ret': history.back(); break;
    case 'niveau': Q.niveau = +v; dessiner(); break;
    case 'but': Q.but = v as D.But; dessiner(); break;
    case 'jour7': Q.jours = bascule(Q.jours, +v); dessiner(); break;
    case 'rien': Q.rien = !Q.rien; if (Q.rien) Q.sante = []; dessiner(); break;
    case 'sante': if (!E) { Q.sante = Q.sante.includes(v) ? Q.sante.filter((k) => k !== v) : [...Q.sante, v]; Q.rien = false; } else garder({ ...E, R: { ...E.R, accord: null, sante: E.R.sante.includes(v) ? E.R.sante.filter((k) => k !== v) : [...E.R.sante, v] } }); dessiner(); break;
    case 'onglet': onglet = v as typeof onglet; dessiner(); break;
    case 'page': if (v === 'jours') Q.jours = E!.R.jours; if (v === 'avis') avis = 'vide'; ouvrir(v); break;
    case 'article': ouvrir('article', id); break;
    case 'fermer': fermer(); break;
    case 'avant': ouvrir('avant'); break;
    case 'essai': V.preparer(); V.bip(2); V.dire(L('Bonjour. Cours doucement : tu dois pouvoir parler.', 'Hello. Run gently: you should be able to talk.')); break;
    case 'go': { const j = D.aujourdhui(E!, now); if ('blocs' in j) void lancer(j.blocs, j.marche); break; }
    case 'deja': { const j = D.aujourdhui(E!, now); if ('blocs' in j) { const m = D.resume(j.blocs).min * 60; noterSeance(j.blocs, m, D.plusLongCouru(j.blocs, m), j.marche, now); } break; }
    case 'g-pause': S = D.pauser(S!, now); ecrire(CLE_SEANCE, S); dessiner(); if (S.depuis != null) V.taire(); break;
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
    case 'effacer': garder(D.effacer(E!, id)); recopier(null, id); if (E!.F.length) dessiner(); else fermer(); break;
    case 'voix': garder({ ...E!, R: { ...E!.R, voix: !E!.R.voix } }); dessiner(); break;
    case 'fond': try { localStorage.setItem('tempo-bg', v); } catch { /* */ } dessiner(); break;
    case 'complete': versComplete(); break;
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

async function copie() {
  const ls: Record<string, string> = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; ls[k] = localStorage.getItem(k)!; } } catch { /* */ }
  const d = await donnees().catch(() => null), u = URL.createObjectURL(new Blob([JSON.stringify(exporter(ls, d, Date.now()))], { type: 'application/json' })), a = document.createElement('a');
  a.href = u; a.download = `tempo-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
}
async function envoyerAvis() {
  const msg = (root.querySelector('#av') as HTMLTextAreaElement).value.trim(); if (msg.length < 3 || avis === 'envoi') return; avis = 'envoi';
  const ua = navigator.userAgent, os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : 'ordinateur', version = document.querySelector('meta[name="tempo-version"]')?.getAttribute('content') || 'dev';
  try { const r = await fetch('/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'autre', msg, ecran: 'débutant', version, appareil: `${os} · ${innerWidth}×${innerHeight}`, lang: LANGUE }) }); if (!r.ok) throw new Error(); avis = 'ok'; dessiner(); }
  catch { avis = L('Envoi impossible pour le moment. Réessaie quand tu as du réseau.', 'Couldn’t send it for now. Try again when you’re online.'); dessiner(); const t = root.querySelector('#av') as HTMLTextAreaElement | null; if (t) t.value = msg; }
}

/* ------------------------------------------------------------ lancement */
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (S) { void V.ecranAllume().then((ok) => { ecranOk = ok; }); tic(); } if (!S) dessiner(); });
try { history.replaceState({ n: 0 }, ''); } catch { /* */ }
if (S && E) { boucle(); void V.ecranAllume().then((ok) => { ecranOk = ok; }); }
dessiner(); if (S) tic();
/* mise à jour en arrière-plan ; jamais de rechargement pendant une séance */
if ('serviceWorker' in navigator) {
  const avait = !!navigator.serviceWorker.controller; let faite = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (avait && !faite && !S && !apres && E) { faite = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then((r) => document.addEventListener('visibilitychange', () => { if (!document.hidden && !S) r.update().catch(() => {}); })).catch(() => {});
}
