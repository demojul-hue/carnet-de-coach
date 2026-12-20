// Backtest sur de vraies données (export de Moi › Exporter mes données), sans fuite d'information : pour chaque course
// réelle, le niveau est calculé avec ce que Tempo savait la veille (sorties, chronos saisis et test d'effort antérieurs),
// puis comparé au VDOT de la course. Les mesures de la montre (VO2max, seuil) ne sont connues qu'à la date de l'export :
// elles sont laissées de côté, sinon le futur entrerait dans le passé. Ancien moteur : combinaison de la PR 39
// (niveau-v1.ts) sur les mêmes sources.
//
// Usage : node --experimental-strip-types scripts/backtest/reel.ts <export.json> [dossier de sortie]
// Le fichier d'export contient des données personnelles : ne jamais le mettre dans le dépôt.
import fs from 'node:fs';
import { combiner, vdotOf } from '../../app/src/core/niveaucombine.ts';
import { combiner as combinerV1 } from './niveau-v1.ts';
import { sourcesNiveau, estCourse, D_PLUS_S, type RunN } from '../../app/src/core/niveausources.ts';
import { lire as lireTest } from '../../app/src/core/testeffort.ts';
import { dateRef } from '../../app/src/core/references.ts';
import { parseHMS } from '../../app/src/core/temps.ts';

const DAY = 864e5;
const DIST: Record<string, number> = { '800': 800, '1500': 1500, '3000': 3000, '5k': 5000, '10k': 10000, semi: 21097.5, mara: 42195 };
const SPORTS_CROISES = ['bike', 'swim', 'hike', 'ski'];

const fichier = process.argv[2]; if (!fichier) { console.error('Usage : reel.ts <export.json> [dossier]'); process.exit(1); }
const dir = process.argv[3] || '/tmp/backtest-reel';
const X = JSON.parse(fs.readFileSync(fichier, 'utf8'));
const ls: Record<string, string> = X.ls || {}, D = X.data || {};
const runs: RunN[] = (D.runs || []).filter((r: any) => r && r.date > 0 && r.km > 0 && r.mov > 0);
const autres: any[] = D.other || [];
let profil: any = null; try { profil = JSON.parse(ls['tempo-profil'] || 'null'); } catch { profil = null; }
const O = (profil && profil.O) || {};
const refs = Object.entries(O.refs || {}).map(([k, r]: any) => { const s = r && parseHMS(r.time), y = r && +r.year, m = r && +r.month;
  return s && DIST[k] && y > 1990 ? { m: DIST[k], s, t: dateRef({ y, m: m >= 1 && m <= 12 ? m : undefined }) } : null; }).filter(Boolean) as any[];
const T = (() => { try { return lireTest((k) => ls[k] ?? null); } catch { return null; } })();
const hrMax = +(O.fcMax || 0) || null, hrRest = +(O.fcRepos || 0) || null;
const debutant = O.dur === 'lt6' || O.dur === '6-24';

// Courses jugées = la « vérité » : marquées comme course, sinon une distance de course sur route (5, 10, 15, 20 km, semi,
// marathon, à 2 % près) courue au cardio de course (≥ 88 % de la FC max, 85 % au-delà de 30 km), hors tapis et séances de
// répétitions. Les cross, trails et sorties rapides de distance quelconque ne servent pas de vérité : leur VDOT dépend du
// terrain (sur les données de judo : 15,8 km à 6:26/km au cardio de course, 23 km sans dénivelé enregistré).
const ROUTE = [5000, 10000, 15000, 20000, 21097.5, 42195];
const estJugee = (r: any) => r.race || (hrMax && r.hrAvg && !/indoor|tapis/i.test(r.name || '') && !(r.reps && r.reps.recs && r.reps.recs.length)
  && ROUTE.some((m) => Math.abs(r.km * 1000 - m) <= m * 0.02) && r.hrAvg >= (r.km > 30 ? 0.85 : 0.88) * hrMax);
const courses = runs.filter((r) => r.km >= 3 && estCourse(r, hrMax) && estJugee(r)).sort((a, b) => a.date - b.date);
const lignes: string[] = ['date,course,distance_km,vdot_course,ancien,nouveau,nouveau_plan,bas,haut,sources'];
const err: { a: number; n: number; p: number; dans: boolean }[] = [];
for (const c of courses) {
  const now = c.date - DAY, avant = runs.filter((r) => r.date < now);
  if (avant.length < 10) continue;
  const S = sourcesNiveau({ now, runs: avant, hrMax, hrRest, refs: refs.filter((p) => p.t < now),
    test: T && T.date && T.date < now ? { date: T.date, vma: T.vma, paceVt2: T.paceVt2 } : null, montre: null }).sources;
  if (!S.length) continue;
  const nuits = (D.wellness || []).filter((w: any) => w && w.date && ((w.sleepScore || 0) > 0 || (w.sleepH || 0) > 0 || w.hrv > 0 || w.restingHr > 0)).map((w: any) => Date.parse(w.date + 'T12:00:00Z'));
  const ctx = { now, jours: avant.map((r) => r.date), km: avant.map((r) => ({ t: r.date, km: r.km })), debutant,
    preuve: (a: number, b: number) => nuits.some((t: number) => t > a && t < b) || autres.some((x) => x.date > a && x.date < b),
    croise: (a: number, b: number) => autres.filter((x) => x.date > a && x.date < b && SPORTS_CROISES.includes(x.sport)).reduce((s, x) => s + (+x.mov || 0), 0) / 3600 >= Math.max(1, (b - a) / (7 * DAY)) };
  const A = combinerV1(S as any, ctx), N = combiner(S, ctx);
  if (A.vdot == null || N.vdot == null) continue;
  const m = c.km * 1000, vrai = vdotOf(m, Math.max(c.mov * 0.9, c.mov - D_PLUS_S * ((c as any).asc || c.elev || 0))); // ramenée au plat
  const nouveau = (m <= 5100 ? (N.vitesse || N.endurance) : (N.endurance || N.vitesse))?.vdot ?? N.vdot;
  const plan = m <= 5100 ? N.plan!.vdot : (N.plan!.vdotE ?? N.plan!.vdot);
  err.push({ a: A.vdot - vrai, n: nouveau - vrai, p: plan - vrai, dans: vrai >= N.bas! && vrai <= N.haut! });
  lignes.push([new Date(c.date).toISOString().slice(0, 10), JSON.stringify(c.name || ''), c.km.toFixed(2), vrai.toFixed(1), A.vdot, nouveau.toFixed(1), plan, N.bas, N.haut, S.length].join(','));
}
const moy = (f: (e: typeof err[0]) => number) => err.reduce((a, e) => a + f(e), 0) / Math.max(1, err.length);
const res = err.length ? [
  `Courses évaluées : ${err.length}`,
  `Erreur moyenne : ancien ${moy((e) => Math.abs(e.a)).toFixed(2)} · nouveau ${moy((e) => Math.abs(e.n)).toFixed(2)} · plan prudent ${moy((e) => Math.abs(e.p)).toFixed(2)} points`,
  `Erreur quadratique : ancien ${Math.sqrt(moy((e) => e.a * e.a)).toFixed(2)} · nouveau ${Math.sqrt(moy((e) => e.n * e.n)).toFixed(2)}`,
  `Biais : ancien ${moy((e) => e.a).toFixed(2)} · nouveau ${moy((e) => e.n).toFixed(2)} · plan ${moy((e) => e.p).toFixed(2)}`,
  `Course dans la fourchette annoncée : ${Math.round(100 * err.filter((e) => e.dans).length / err.length)} %`,
  `Plan plus vif que la course de plus d'un point : ancien ${Math.round(100 * err.filter((e) => e.a > 1).length / err.length)} % · nouveau ${Math.round(100 * err.filter((e) => e.p > 1).length / err.length)} %`,
].join('\n') : 'Aucune course évaluable (il faut des courses précédées d’au moins 10 sorties).';
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(`${dir}/courses.csv`, lignes.join('\n') + '\n'); fs.writeFileSync(`${dir}/resultats.txt`, res + '\n');
console.log(res);
