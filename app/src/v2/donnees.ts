// Tempo V2 : les vraies données derrière les écrans du prototype.
// Séances gardées sur le téléphone (IndexedDB « carnet-coach », clé « data », même format que l'ancienne appli :
// l'historique des utilisateurs actuels est conservé), connexion COROS / Garmin par le serveur, import de l'archive Strava.
// Exposé aux écrans par window.TempoDonnees.
import * as TestEffort from '../core/testeffort';
import { choisirFcMax, fcMaxVue } from '../core/fcmax';
import { store, DAY } from '../core/util';
import { RUN_RE, mapActivities, parseCSV } from '../core/csv';
import { decodeFit, streamStats } from '../core/fit';
import { gunzip, openZip } from '../core/zipread';
import { toAutre, mergeAutres, sameAutre } from '../core/autres';
import { seanceDeFit } from '../core/fichiers';
import { resumer, type Resume } from '../core/resume';
import { analyse } from '../core/analyse';
import { construire, duPlan, fcMaxSaisie, lireProfil, profilAnalyse } from './vrai';
import { remplir, remplirJour } from './ecrans';
import { lireSaisie, sansDoublon, type Saisie, type SortieManuelle } from '../core/manuel.ts';
import { phraseSemaine } from '../core/phrasesemaine.ts';
import { detailSeance } from '../core/detail';
import { nolioVersPlan } from './nolio.ts';
import { niveauDepuis, preuves } from './niveau.ts';
import { bilan as bilanCore } from '../core/bilan.ts';
import { vitesseCritique } from '../core/niveausources.ts';
import { exporter } from '../core/sauvegarde';
import { nomFichier, workoutFit } from '../core/fitwkt';
import { nomAuto, nomSortie } from '../core/noms';

type Data = { runs: any[]; /** sorties notées à la main, à part des sorties mesurées (core/manuel.ts) */ manuel?: SortieManuelle[]; other?: any[]; wellness?: any[]; lastDate: number; streamed?: number; cutoff?: number; watchProfile?: any; montreNiveau?: any;
  /** dernière synchro réussie des séances (moteur adaptatif : un jour vide avant elle est une séance manquée, après elle une séance pas encore arrivée) */ syncAt?: number; montre?: boolean };
type Msg = (texte: string, part?: number) => void;

const IDB = {
  db: null as IDBDatabase | null,
  open(): Promise<IDBDatabase> {
    return new Promise((res, rej) => {
      if (this.db) return res(this.db);
      const r = indexedDB.open('carnet-coach', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => { this.db = r.result; res(r.result); };
      r.onerror = () => rej(r.error);
    });
  },
  async get(k: string): Promise<any> { const db = await this.open(); return new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
  async set(k: string, v: unknown): Promise<void> { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); },
};

let DATA: Data | null = null;
const vide = (): Data => ({ runs: [], other: [], lastDate: 0 });
const cfg = (): any => store.get('coach-sync') || {};
const base = () => (cfg().url || location.origin).replace(/\/+$/, '');
const H = (extra: Record<string, string> = {}) => { const t = cfg().token; return Object.assign(t ? { Authorization: 'Bearer ' + String(t).trim() } : {}, extra); };
const sameRun = (a: any, b: any) => Math.abs(a.date - b.date) < 10 * 60000 && Math.abs(a.km - b.km) < 0.5;
const mergeRuns = (b: any[], x: any[]) => { const o = b.slice(); x.forEach((r) => { if (!o.some((y) => sameRun(y, r))) o.push(r); }); return o.sort((p, q) => p.date - q.date); };
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
async function sauver() { if (DATA) await IDB.set('data', DATA); const c = cfg(); if (c.token) await IDB.set('sync', { url: c.url, token: c.token }); }

function hrG(): number {
  const sa = fcMaxSaisie(); if (sa) return sa;
  const wp = DATA?.watchProfile || {}; if (wp.hrMax) return +wp.hrMax;
  const age = wp.birthDate ? (Date.now() - Date.parse(wp.birthDate)) / (365.25 * DAY) : 35;
  return wp.sex === 'F' ? 206 - 0.88 * age : 208 - 0.7 * age;
}

export async function charger(): Promise<Data> {
  if (DATA) return DATA;
  try { const d = await IDB.get('data'); DATA = d && Array.isArray(d.runs) ? d : vide(); } catch { DATA = vide(); }
  if (!cfg().token) { const b = await IDB.get('sync').catch(() => null); if (b && b.token) store.set('coach-sync', { ...cfg(), ...b }); }
  return DATA!;
}

type Marque = 'coros' | 'polar' | 'suunto';
/** Lien secret créé par le serveur, la page de la marque s'ouvre, l'appli récupère la session au retour (retourMontre). */
export async function connecterMontre(marque: Marque, region = ''): Promise<void> {
  const r = await fetch(base() + '/session/link', { method: 'POST', headers: H() });
  if (!r.ok) throw new Error((await r.text()) || `Le serveur répond avec l’erreur ${r.status}.`);
  const { link } = await r.json();
  store.set('coach-sync', { ...cfg(), pending: { link, at: Date.now(), marque } });
  location.href = `${base()}/${marque}/login?link=${encodeURIComponent(link)}${marque === 'coros' ? '&region=' + encodeURIComponent(region) : ''}`;
}
/** Une montre vient d'être reliée : elle est notée, et la synchro suivante relit tout son historique (pas seulement les derniers jours). */
function montreReliee(marque: string) {
  const c = cfg(); c.reliees = [...new Set([...(c.reliees || []), marque])]; store.set('coach-sync', c);
  if (DATA) DATA.montre = false;
}
/** Polar et Suunto : connexion ouverte sur ce serveur (identifiants de la marque présents), et montres déjà reliées. */
export async function montres(): Promise<{ ouvertes: Record<string, boolean>; reliees: Record<string, boolean> }> {
  const h = await (await fetch(base() + '/hello', { cache: 'no-store' })).json(); const reliees: Record<string, boolean> = {};
  if (connecte()) { const r = await fetch(base() + '/status', { headers: H(), cache: 'no-store' }); if (r.ok) { const s = await r.json(); for (const k of ['coros', 'polar', 'suunto']) reliees[k] = !!s[k]?.connected; reliees.garmin = !!s.garmin?.configured; } }
  return { ouvertes: h.montres || {}, reliees };
}
/** Retour de la page COROS, Polar ou Suunto : 'ok' quand la session est prête, 'attente' sinon. */
export async function retourMontre(): Promise<'ok' | 'attente' | 'aucun' | 'expire'> {
  const c = cfg(), p = c.pending; if (!p) return 'aucun';
  if (Date.now() - p.at > 15 * 60e3) { delete c.pending; store.set('coach-sync', c); return 'expire'; }
  const r = await fetch(base() + '/session/claim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ link: p.link }) });
  const j = r.ok ? await r.json() : { status: 'error' };
  const cur = cfg();
  if (j.status === 'ok') { delete cur.pending; cur.token = j.token; store.set('coach-sync', cur); montreReliee(p.marque || 'coros'); return 'ok'; }
  if (j.status === 'expired') { delete cur.pending; store.set('coach-sync', cur); return 'expire'; }
  return 'attente';
}
/** Garmin : clé personnelle de l'utilisateur, vérifiée par le serveur. */
export async function connecterGarmin(key: string): Promise<void> {
  if (key.trim().length < 16) throw new Error('Colle la clé Garmin en entier.');
  const r = await fetch(base() + '/garmin/connect', { method: 'POST', headers: H({ 'Content-Type': 'application/json' }), body: JSON.stringify({ key: key.trim() }) });
  if (!r.ok) throw new Error((await r.text()) || `Le serveur répond avec l’erreur ${r.status}.`);
  const j = await r.json(); const c = cfg(); if (j.token) c.token = j.token; store.set('coach-sync', c); montreReliee('garmin');
}
export const connecte = () => !!cfg().token;
/* ——— Nolio : plan du coach. Clé personnelle (nolio_sk_…) vérifiée par le serveur ; le calendrier est gardé sur le téléphone ——— */
const NK = 'coach-nolio-plan';
export async function connecterNolio(key: string): Promise<void> {
  const k = key.trim(); if (!/^nolio_sk_\S{8,}$/.test(k)) throw new Error('La clé Nolio commence par nolio_sk_ : copie-la en entier.');
  const r = await fetch(base() + '/nolio/connect', { method: 'POST', headers: H({ 'Content-Type': 'application/json' }), body: JSON.stringify({ key: k }) });
  if (!r.ok) throw new Error((await r.text()) || `Le serveur répond avec l’erreur ${r.status}.`);
  const j = await r.json(); const c = cfg(); if (j.token) c.token = j.token; store.set('coach-sync', c);
  store.set('coach-nolio-on', true);
  await chargerPlanNolio();
}
export async function deconnecterNolio(): Promise<void> {
  try { await fetch(base() + '/nolio/disconnect', { method: 'POST', headers: H() }); } catch { /* hors connexion : on oublie quand même ici */ }
  store.set(NK, null); store.set('coach-nolio-on', false);
}
/** Relit le calendrier Nolio (de la semaine dernière à 16 semaines). 409 = Nolio pas connecté : on oublie le plan gardé. */
export async function chargerPlanNolio(): Promise<any> {
  if (!connecte() || !store.get('coach-nolio-on')) return null;
  const o = iso(Date.now() - 7 * DAY), n = iso(Date.now() + 112 * DAY);
  try {
    const r = await fetch(`${base()}/nolio/plan?oldest=${o}&newest=${n}`, { headers: H(), cache: 'no-store' });
    if (r.status === 409) { store.set(NK, null); store.set('coach-nolio-on', false); return null; }
    if (!r.ok) return store.get(NK);
    const j = await r.json(); store.set(NK, j); return j;
  } catch { return store.get(NK); }
}
export const nolioConnecte = () => !!store.get('coach-nolio-on');
/** Le plan du coach au format du plan de Tempo, ou null (pas de Nolio, ou aucune séance prévue). */
export const planNolioEP = () => { const j = store.get(NK); return j ? nolioVersPlan(j.rows) : null; };
export async function deconnecter(): Promise<void> {
  try { await fetch(base() + '/logout', { method: 'POST', headers: H() }); } catch { /* hors connexion */ }
  const c = cfg(); delete c.token; delete c.reliees; store.set('coach-sync', c); await IDB.set('sync', null).catch(() => {});
  if (DATA) { DATA.montre = false; await sauver().catch(() => {}); } // sans montre, une journée vide n'est plus « à synchroniser »
}

/** Synchro de la montre : résumés des séances, profil de la montre, puis fichiers détaillés (quota COROS : 50 par jour). */
export async function synchroniser(msg: Msg = () => {}): Promise<{ nouvelles: number }> {
  await charger(); if (!connecte()) throw new Error('Connecte d’abord ta montre.');
  const D = DATA!, c = cfg();
  const full = Date.now() - 730 * DAY;
  // première synchro d'une montre : tout l'historique, même si des séances sont déjà venues de Strava ou de fichiers
  const since = D.runs.length && D.montre ? Math.max(full, D.lastDate - 3 * DAY) : full;
  msg('Connexion à ton serveur…', 0.02);
  const res = await fetch(`${base()}/activities?oldest=${iso(since)}&newest=${iso(Date.now() + DAY)}`, { headers: H(), cache: 'no-store' });
  if (res.status === 401) throw new Error('Ce téléphone n’est plus connecté : reconnecte ta montre.');
  if (res.status === 409 || res.status === 502) throw new Error((await res.text().catch(() => '')) || 'Aucune montre connectée.');
  if (!res.ok) throw new Error(`Le serveur répond avec l’erreur ${res.status}.`);
  const list = await res.json();
  const all: any[] = Array.isArray(list) ? list : list.activities || [];
  // rien reçu et une source en erreur (accès retiré, consentement manquant) : on le dit, au lieu d'afficher « à jour »
  if (!all.length && list.errors && list.errors.length) throw new Error(list.errors[0].message);
  const TYPE: Record<string, string> = { Run: 'Run', TrailRun: 'Trail Run', VirtualRun: 'Virtual Run', Treadmill: 'Run' };
  const fresh: any[] = [];
  for (const a of all) {
    if (!RUN_RE.test(TYPE[a.type] || String(a.type || ''))) continue;
    const date = Date.parse(a.start_date || (a.start_date_local ? a.start_date_local + 'Z' : '')), dist = +(a.distance ?? a.icu_distance) || 0, mov = +(a.moving_time ?? a.elapsed_time) || 0;
    if (!date || dist < 500 || !mov) continue;
    const r: any = { id: 'w-' + a.id, srcId: a.id, source: a.source || 'montre', date, name: String(a.name || 'Course à pied').slice(0, 80), km: dist / 1000, mov: Math.min(mov, (dist / 1000) * 600),
      elapsed: +a.elapsed_time || null, hrAvg: +(a.average_heartrate ?? a.icu_average_hr) || null, hrMax: +(a.max_heartrate ?? a.icu_hr_max) || null,
      elev: +(a.total_elevation_gain ?? a.icu_elevation_gain) || 0, file: '', src: 'montre', ...(a.race || a.workout_type === 1 ? { race: true } : {}) };
    if (D.runs.some((x) => sameRun(x, r)) || fresh.some((x) => sameRun(x, r))) continue;
    if (a.fit === false) r.noFit = true; else r.fitPending = true;
    fresh.push(r);
  }
  D.syncAt = Date.now(); D.montre = true;
  D.other = mergeAutres(D.other || [], all.map(toAutre).filter(Boolean) as any[]);
  D.runs = mergeRuns(D.runs, fresh);
  D.lastDate = Math.max(D.runs.length ? D.runs[D.runs.length - 1].date : 0, ...(D.other || []).map((o: any) => o.date), 0);
  try { const r = await fetch(`${base()}/profile`, { headers: H(), cache: 'no-store' }); if (r.ok) { const p = await r.json(); D.watchProfile = Object.assign({}, p.coros || {}, p.polar || {}, p.garmin || {}); } } catch { /* profil facultatif */ }
  // niveau calculé par la montre (VO2max, seuil) : gardé avec la date de lecture ; une erreur est gardée pour être affichée
  try { const r = await fetch(`${base()}/niveau-montre`, { headers: H(), cache: 'no-store' }); if (r.ok) D.montreNiveau = { ...(await r.json()), lu: Date.now() }; } catch { /* facultatif */ }
  // fichiers des 60 derniers jours lus avant le contrôle du cardio (fitV 2) : relus une fois (quota COROS : la boucle s'arrête au 429)
  D.runs.forEach((x) => { if (x.srcId && !x.noFit && x.fitV !== 2 && !x.relu2 && x.date > Date.now() - 60 * DAY) { x.fitPending = true; x.relu2 = 1; } });
  try {
    const r = await fetch(`${base()}/wellness?oldest=${iso(Date.now() - 60 * DAY)}&newest=${iso(Date.now())}`, { headers: H(), cache: 'no-store' });
    if (r.ok) { const j = await r.json(); const m = new Map((D.wellness || []).map((d: any) => [d.date, d])); (j.days || []).forEach((d: any) => m.set(d.date, { ...m.get(d.date), ...d })); D.wellness = [...m.values()].sort((a: any, b: any) => a.date.localeCompare(b.date)).slice(-400); }
  } catch { /* VFC facultative */ }
  await sauver();
  // fichiers détaillés : les plus récents d'abord
  const todo = D.runs.filter((x) => x.fitPending && x.srcId).slice(-150).reverse(); let k = 0;
  for (const r of todo) {
    k++; msg(`Détail des séances : ${k} / ${todo.length}`, 0.1 + 0.9 * (k / todo.length));
    try {
      const f = await fetch(`${base()}/activity/${encodeURIComponent(r.srcId)}/fit`, { headers: H(), cache: 'no-store' });
      if (f.status === 429) break;
      if (f.ok) {
        let b = new Uint8Array(await f.arrayBuffer());
        if (b[0] === 0x1f && b[1] === 0x8b) b = await gunzip(b);
        if (b[0] === 0x50 && b[1] === 0x4b) { const z = await openZip(new Blob([b])); const fn = z.names.find((n: string) => /\.fit$/i.test(n)); if (fn) b = await z.read(fn); }
        const st = decodeFit(b); if (st) { Object.assign(r, streamStats(st, hrG())); r.hasStream = true; D.streamed = (D.streamed || 0) + 1; }
        r.fitPending = false;
      } else r.fitPending = f.status >= 500;
    } catch { /* réessayé à la prochaine synchro */ }
    if (k % 10 === 0) await sauver();
  }
  c.last = Date.now(); store.set('coach-sync', { ...cfg(), last: c.last }); await sauver();
  await chargerPlanNolio();
  return { nouvelles: fresh.length };
}

/** Archive Strava (.zip complet du compte) : sorties du fichier activities.csv, fichiers .fit lus seconde par seconde. */
export async function importerStrava(file: Blob, msg: Msg = () => {}): Promise<{ sorties: number; ajoutees: number }> {
  await charger();
  msg('Ouverture du .zip…', 0.02);
  const zip = await openZip(file);
  const csvPath = zip.names.find((n: string) => /(^|\/)activities\.csv$/i.test(n));
  if (!csvPath) throw new Error('Aucun fichier activities.csv dans ce .zip. Il faut l’export complet du compte Strava.');
  const root = csvPath.replace(/activities\.csv$/i, '');
  const runs = mapActivities(parseCSV(await zip.read(csvPath, true)));
  if (!runs.length) throw new Error('Aucune sortie de course à pied trouvée dans activities.csv.');
  const cutoff = Date.now() - 730 * DAY;
  const todo = runs.filter((r: any) => r.date >= cutoff && /\.fit(\.gz)?$/i.test(r.file));
  let done = 0;
  for (const r of todo) {
    const zn = zip.has(root + r.file) ? root + r.file : zip.has(r.file) ? r.file : null;
    if (zn) { try { let b = await zip.read(zn); if (/\.gz$/i.test(r.file)) b = await gunzip(b); const st = decodeFit(b); if (st) { Object.assign(r, streamStats(st, hrG())); r.hasStream = true; } } catch { /* fichier illisible : la sortie reste */ } }
    done++; if (done % 6 === 0 || done === todo.length) { msg(`Lecture des fichiers .fit : ${done} / ${todo.length}`, 0.05 + 0.95 * (done / todo.length)); await new Promise((r) => setTimeout(r, 0)); }
  }
  runs.forEach((r: any) => { r.src = 'strava'; });
  const D = DATA!, avant = D.runs.length; D.runs = mergeRuns(D.runs, runs); D.lastDate = Math.max(D.lastDate || 0, D.runs[D.runs.length - 1].date);
  await sauver();
  // l'import est gardé : si toutes les séances étaient déjà venues de la montre, aucune n'est marquée « strava », mais l'archive
  // est bien importée (Moi l'affichait « non importée »)
  const ajoutees = Math.max(0, D.runs.length - avant);
  store.set('coach-strava-import', { at: Date.now(), n: runs.length, ajoutees });
  return { sorties: runs.length, ajoutees };
}

/** Fichiers .fit (ou .fit.gz, ou .zip qui en contient) exportés d'une montre : seule voie pour Suunto sans accès partenaire, et
 *  pour l'historique Polar (AccessLink ne donne que les séances envoyées après la connexion). Lus sur le téléphone. */
export async function importerFichiers(files: File[], msg: Msg = () => {}): Promise<{ lues: number; ajoutees: number; completees: number; ignorees: number }> {
  await charger(); const D = DATA!; const R = { lues: 0, ajoutees: 0, completees: 0, ignorees: 0 };
  const lire: (() => Promise<Uint8Array | null>)[] = [];
  for (const f of files) {
    if (/\.zip$/i.test(f.name)) { const z = await openZip(f); z.names.filter((n: string) => /\.fit(\.gz)?$/i.test(n)).forEach((n: string) => lire.push(() => z.read(n))); }
    else lire.push(async () => new Uint8Array(await f.arrayBuffer()));
  }
  if (!lire.length) throw new Error('Aucun fichier .fit trouvé.');
  let k = 0;
  for (const l of lire) {
    k++; msg(`Lecture des fichiers .fit : ${k} / ${lire.length}`, k / lire.length);
    if (k % 6 === 0) await new Promise((r) => setTimeout(r, 0));
    try {
      let b = await l(); if (b && b[0] === 0x1f && b[1] === 0x8b) b = await gunzip(b);
      const st: any = b && decodeFit(b), s = seanceDeFit(st); if (!s) { R.ignorees++; continue; }
      R.lues++;
      if (s.sport !== 'run') {
        const o = toAutre({ id: 'fichier:' + s.date, source: 'fichier', sport: s.sport, start_date: new Date(s.date).toISOString(), distance: s.km * 1000, moving_time: s.mov, average_heartrate: s.hrAvg, max_heartrate: s.hrMax });
        if (o && !(D.other || []).some((x: any) => sameAutre(x, o))) { D.other = mergeAutres(D.other || [], [o]); R.ajoutees++; }
        continue;
      }
      const stats = streamStats(st, hrG()), deja = D.runs.find((x) => sameRun(x, s));
      if (deja) { if (!deja.hasStream) { Object.assign(deja, stats, { hasStream: true, fitPending: false }); R.completees++; } continue; }
      D.runs = mergeRuns(D.runs, [{ id: 'f-' + s.date, source: 'fichier', src: 'fichier', date: s.date, name: 'Course à pied', km: s.km, mov: s.mov, elapsed: s.elapsed, hrAvg: s.hrAvg, hrMax: s.hrMax, elev: s.elev, file: '', noFit: true, hasStream: true, ...stats }]);
      R.ajoutees++;
    } catch { R.ignorees++; }
  }
  if (R.lues) { D.lastDate = Math.max(D.lastDate || 0, ...D.runs.slice(-1).map((r) => r.date), ...(D.other || []).slice(-1).map((o: any) => o.date)); await sauver(); }
  return R;
}

/** Ce que les séances disent, pour préremplir l'onboarding ; src limite aux séances d'une source. */
export function resume(src?: 'montre' | 'strava'): Resume & { profil: any } {
  const runs = (DATA?.runs || []).filter((r) => !src || (src === 'strava' ? r.src === 'strava' : r.src !== 'strava'));
  const R = resumer(runs, src === 'strava' ? [] : DATA?.other || []);
  const wp = DATA?.watchProfile || {};
  const rh = (DATA?.wellness || []).filter((d: any) => d.restingHr > 0).slice(-7).map((d: any) => d.restingHr).sort((a: number, b: number) => a - b);
  return { ...R, profil: src === 'strava' ? {} : { naissance: wp.birthDate || null, sexe: wp.sex === 'F' ? 'f' : wp.sex === 'M' ? 'h' : null, taille: wp.heightCm || null, poids: wp.weightKg || null,
    hrMaxMontre: wp.hrMax || null, hrMaxVue: R.hrMaxMeasured, hrRest: rh.length >= 3 ? rh[Math.floor(rh.length / 2)] : wp.hrRest || null } };
}

/** Données de la page Progrès (même calcul que l'ancienne appli), ou null sans séance. */
export function progres(profil: { age: number; sex: string; hrMax?: number | null; hrMaxMontre?: number | null; hrRest?: number | null; weight?: number; height?: number }): any {
  if (!DATA || !DATA.runs.length) return null;
  const A: any = analyse(DATA, { months: 24, ...profil });
  const r1 = (x: number) => Math.round(x * 10) / 10;
  // part du temps au-dessus de 82 % de la FC max (zones de Seiler calculées par analyse) ; 0 sans fichier détaillé
  const hard = (r: any) => (Array.isArray(r.z) ? (r.z[2] + r.z[3] + r.z[4]) / Math.max(1, r.z.reduce((a: number, b: number) => a + b, 0)) : 0);
  return {
    vdot: A.vdot, slope: A.slope, trendA: A.trendA, months: A.months, env: A.env, weeks: A.weeks, years: A.years, records: A.records, ef: A.efMonthly,
    km12m: A.km12m, km12mPrev: A.km12mPrev, wkMax12m: A.wkMax12m, km4w: A.km4w, km12w: A.km12w, long8w: A.long8w, z12w: A.z12w, zoneBpm: A.zoneBpm, zonesTest: !!A.zonesTest, zoneMethode: A.zoneMethode,
    hrMax: A.hrMax, hrRest: A.hrRest, hrMaxSrc: A.hrMaxSrc, hrMaxObs: A.hrMaxObs, hrMaxPred: A.hrMaxPred, hrMaxEcartee: A.hrMaxEcartee, paces: A.paces, zonePace: A.zonePace, ctl: A.ctl, atl: A.atl, tsb: A.tsb, acwr: A.acwr, monotony: A.monotony, strain: A.strain,
    // d'où vient le niveau affiché (Forme) : plan, performance, cardio, déclaré ou par défaut
    vdotSrc: A.vdotSrc, vdotPlan: A.vdotPlan || '', vdotPlanAt: A.vdotPlanAt || null, vdotSeances: A.vdotSeances, vdotDecote: A.vdotDecote || 0, vdotCardioN: A.vdotCardioN || 0,
    vdotRun: A.vdotRun ? { date: A.vdotRun.date, name: A.vdotRun.name || '', km: A.vdotRun.km, mov: A.vdotRun.perf?.t || A.vdotRun.mov, d: A.vdotRun.perf?.d || null, manual: !!A.vdotRun.manual } : null,
    refsDecl: A.refsDecl || 0,
    ctlPeak: A.ctlPeak, ctlPeakT: A.ctlPeakT, pmc: A.pmc, proj: A.proj, eq: A.eq, lab: A.lab, cal: [],
    runs: DATA.runs.slice(-400).map((r) => [r.date, r1(r.km), Math.round(hard(r) * 100) / 100]),
  };
}

/** Refaire l'onboarding (choix de judo, 18 déc. 2026 : « Tout effacer, séances comprises ») : séances, autres sports, santé
 *  et mesures de la montre effacées ; la connexion à la montre reste, la synchro suivante (étape « montre » de l'onboarding)
 *  recharge tout l'historique, puisqu'il n'y a plus de séances. */
export async function effacerSeances(): Promise<void> {
  DATA = vide(); await IDB.set('data', DATA);
  try { localStorage.removeItem('coach-strava-import'); } catch { /* rien */ }
}

/** Export des données (Moi › Exporter mes données ; demande de judo, 19 déc. 2026, pour valider le moteur du niveau sur
 *  de vraies séances) : réglages, profil, plan et séances, sans les accès (core/sauvegarde.ts). */
export function exporterDonnees(): string {
  const ls: Record<string, string> = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k) ls[k] = localStorage.getItem(k) || ''; } } catch { /* rien */ }
  return JSON.stringify(exporter(ls, DATA, Date.now()));
}

/** Niveau combiné (toutes les sources, core/niveaucombine.ts), avec ce qui a été reçu ou non. refsO : chronos de
 *  l'onboarding en cours (sinon ceux du profil enregistré). */
export function niveau(refsO?: any, dur?: string | null): any {
  const A: any = (window as any).TEMPO_A || null, P = lireProfil();
  const hrRest = A && A.hrRest ? A.hrRest : resume('montre').profil?.hrRest || null;
  try { return niveauDepuis(DATA, { hrMax: A && A.hrMax ? A.hrMax : hrG(), hrRest, refsO: refsO || (P && P.O && P.O.refs) || {}, debutant: ['lt6', '6-24'].includes(String(dur ?? (P && P.O && P.O.dur) ?? '')) }); } catch (e) { console.error('niveau', e); return null; }
}

/** Bilan complet de l'entraînement (core/bilan.ts) : toutes les sorties reçues. Les chronos saisis et le test d'effort
 *  viennent du niveau combiné (mêmes contrôles de qualité) ; les courses sont relues dans les sorties par le bilan. */
export function bilanComplet(): any {
  if (!DATA || !DATA.runs || !DATA.runs.length) return null;
  const N = niveau(); const now = Date.now();
  const points = ((N && N.sources) || []).filter((s: any) => (s.type === 'saisi' || s.type === 'test') && !s.ecartee && s.brut > 25 && s.brut < 90)
    .map((s: any) => ({ date: s.date, vdot: s.brut, label: s.label }));
  const P = lireProfil();
  const vd = N && N.vdot ? N.vdot : P && P.EP && P.EP.vdot ? P.EP.vdot : null;
  let cs: any = null; try { cs = vitesseCritique(DATA.runs as any, now); } catch { cs = null; }
  const B = bilanCore({ now, runs: DATA.runs as any, points, vdotActuel: vd, vitesseCritique: cs, ...preuves(DATA) });
  // gardé pour comparer au bilan suivant : date, VDOT, erreurs et leur gravité
  let avant: any = null; try { avant = JSON.parse(localStorage.getItem('tempo-bilan') || 'null'); } catch { avant = null; }
  try { localStorage.setItem('tempo-bilan', JSON.stringify({ date: B.date, vdot: B.projection?.vdot0 ?? null, erreurs: B.erreurs.map((e) => [e.id, e.gravite]) })); } catch { /* stockage plein */ }
  return { ...B, avant };
}

/** Avant les écrans : séances chargées, puis tout ce qu'ils affichent (window.TempoVrai, window.TEMPO_A). */
export async function pret(): Promise<any> {
  await charger();
  const montre = resume('montre').profil || {};
  const V = construire(DATA, montre);
  const P = lireProfil();
  (window as any).TEMPO_A = P && DATA && DATA.runs.length ? (() => { try { return progres(profilAnalyse(P.O, montre, P.EP)); } catch (e) { console.error(e); return null; } })() : null;
  Object.assign(V, { connecte: connecte(), derniere: cfg().last || null, reliees: cfg().reliees || [], strava: stravaImport() });
  (window as any).TempoVrai = V;
  try { remplir(V); } catch (e) { console.error('écrans', e); }
  return V;
}

/** Synchronisation automatique : à l'ouverture et au retour au premier plan (au plus toutes les 10 min), ou à la demande.
 *  Avant (V2), la montre n'était synchronisée que pendant l'onboarding : les séances suivantes n'arrivaient jamais. */
let syncEnCours: Promise<any> | null = null;
export function synchroAuto(force = false): Promise<{ nouvelles: number } | { erreur: string } | null> {
  if (syncEnCours) return syncEnCours;
  if (!connecte()) return Promise.resolve(null);
  if (!force && Date.now() - (cfg().last || 0) < 10 * 60e3) return Promise.resolve(null);
  syncEnCours = synchroniser().catch((e: any) => ({ erreur: String(e && e.message || e) })).finally(() => { syncEnCours = null; });
  return syncEnCours;
}
/** Sorties de course (date, km) pour marquer les jours du plan. */
/** Détail d'une séance (résumé, tours, temps au km), retrouvée par sa date (core/detail). */
const trouver = (date: number) => (DATA?.runs || []).find((r) => r.date === date);
export const seance = (date: number) => { const r = trouver(date); return r ? { ...detailSeance(r), date: r.date, montre: !!r.srcId } : null; };
/** Séance synchronisée avant que Tempo garde les tours : on relit son fichier de la montre (une fois), puis le détail. */
export async function seanceTours(date: number) {
  const r = trouver(date); if (!r) return null;
  if (r.srcId && !r.lapsV && connecte()) {
    try {
      const f = await fetch(`${base()}/activity/${encodeURIComponent(r.srcId)}/fit`, { headers: H(), cache: 'no-store' });
      if (f.ok) {
        let b = new Uint8Array(await f.arrayBuffer());
        if (b[0] === 0x1f && b[1] === 0x8b) b = await gunzip(b);
        if (b[0] === 0x50 && b[1] === 0x4b) { const z = await openZip(new Blob([b])); const fn = z.names.find((n: string) => /\.fit$/i.test(n)); if (fn) b = await z.read(fn); }
        const st = decodeFit(b); if (st) { Object.assign(r, streamStats(st, hrG())); r.hasStream = true; }
        r.lapsV = 1; r.fitPending = false; await sauver();
      }
    } catch { /* hors connexion : le détail reste celui qu'on a */ }
  }
  return seance(date);
}
/** Toutes les séances de course, de la plus récente à la plus ancienne (200 au plus), pour la liste et le détail. */
const langue = () => (window as any).TempoLangue?.lang || 'fr';
export const historique = () => [...(DATA?.runs || []).slice(-200).map((r) => ({ date: r.date, name: nomSortie(r.name, langue()), auto: !r.name || !!nomAuto(r.name), km: r.km as number | null, mov: r.mov || null, tours: Array.isArray(r.laps) && r.laps.length > 1, manuel: '' })),
  ...manuelles().map((m) => ({ date: m.date, name: 'Notée à la main', auto: false, km: m.km, mov: m.min * 60, tours: false, manuel: m.id }))].sort((a, b) => b.date - a.date);
export const sorties = () => [...(DATA?.runs || []).map((r) => ({ date: r.date, km: r.km, min: (r.mov || 0) / 60 })), ...manuelles().map((m) => ({ date: m.date, km: m.km || 0, min: m.min }))];

/** Sorties notées à la main, sans celles qu'une montre a mesurées depuis. */
export const manuelles = (): SortieManuelle[] => sansDoublon(DATA?.manuel, DATA?.runs || []);
export async function ajouterSortie(x: Saisie): Promise<{ erreur?: string }> {
  await charger(); const r = lireSaisie(x, Date.now()); if ('erreur' in r) return r;
  DATA!.manuel = [...(DATA!.manuel || []), r.sortie]; await sauver(); return {};
}
export async function retirerSortie(id: string): Promise<void> {
  await charger(); DATA!.manuel = (DATA!.manuel || []).filter((m) => m.id !== id); await sauver();
}

/** Plan changé à l'écran (séance faite, douleur, échange…) : Aujourd'hui repart du plan enregistré, sans recharger la page. */
export function majPlan(): void {
  const V = (window as any).TempoVrai; if (!V || V.planNolio) return;
  V.profil = lireProfil(); if (!V.profil?.EP) return;
  duPlan(V, DATA, V.profil.EP, false);
  try { remplirJour(V); } catch (e) { console.error('écrans', e); }
  document.dispatchEvent(new Event('tempo-plan-maj'));
}

/** Archive Strava importée : date, courses lues, nouvelles séances (null si jamais importée). */
export function stravaImport(): { at: number | null; n: number | null; ajoutees: number | null } | null {
  const j = store.get('coach-strava-import'); if (j && j.at) return j;
  return DATA?.runs.some((r) => r.src === 'strava') ? { at: null, n: null, ajoutees: null } : null;
}
export const etat = () => ({ connecte: connecte(), sorties: DATA?.runs.length || 0, strava: !!stravaImport(), derniere: cfg().last || null });

/** Séance du jour en fichier .fit (« workout ») : à copier dans GARMIN/NewFiles, ou à ouvrir dans une appli qui lit ce format. */
export function fichierSeance(): { nom: string; octets: Uint8Array } | null {
  const m = (window as any).TempoVrai?.montre; if (!m || !m.etapes.length) return null;
  return { nom: nomFichier(iso(Date.now()), m.nom), octets: workoutFit(m.nom, 'run', m.etapes) };
}
/** Séance du jour dans le calendrier COROS : essai à blanc d'abord (le serveur vérifie chaque champ), puis envoi réel. */
export async function envoyerCoros(): Promise<{ ok: boolean; erreur?: string }> {
  const m = (window as any).TempoVrai?.montre; if (!m) return { ok: false, erreur: 'Pas de séance à envoyer aujourd’hui.' };
  const sessions = [{ date: iso(Date.now()), name: m.nom, description: `Tempo · ${m.km} km`, steps: m.etapes }];
  const appel = async (dryRun: boolean): Promise<string> => {
    const r = await fetch(base() + '/coros/workouts', { method: 'POST', headers: H({ 'Content-Type': 'application/json' }), body: JSON.stringify({ sessions, dryRun }) });
    if (r.status === 401 || r.status === 409) return 'Ta montre n’est plus reliée : relie-la dans Moi, puis recommence.';
    if (r.status === 501) return 'Ton compte COROS n’accepte pas encore les séances de Tempo : télécharge le fichier.';
    const j = await r.json().catch(() => null);
    return r.ok && j && j.results && j.results[0] && j.results[0].ok ? '' : 'COROS n’a pas accepté la séance : rien n’a été envoyé.';
  };
  try { const erreur = (await appel(true)) || (await appel(false)); return erreur ? { ok: false, erreur } : { ok: true }; }
  catch { return { ok: false, erreur: 'Pas de connexion : réessaie plus tard.' }; }
}

(window as any).TempoTest = TestEffort;
(window as any).TempoFcMax = { choisirFcMax, fcMaxVue };
(window as any).TempoDonnees = { pret, majPlan, manuelles, ajouterSortie, retirerSortie, phraseSemaine, synchroAuto, sorties, historique, stravaImport, seance, seanceTours, connecterNolio, deconnecterNolio, chargerPlanNolio, nolioConnecte, planNolioEP, charger, connecterMontre, retourMontre, montres, importerFichiers, connecterGarmin, deconnecter, synchroniser, importerStrava, resume, progres, niveau, bilanComplet, effacerSeances, exporterDonnees, fichierSeance, envoyerCoros, etat, connecte };
