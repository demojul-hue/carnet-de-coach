// « VDOT des séances » : le plan s'adapte aux séances de qualité réellement courues (demande de judo, 8 déc. 2026).
// Module pur, testé dans app/test/vdotseances.test.ts.
//
// Pour chaque séance de qualité des 28 derniers jours (seuil, VMA, vitesse, allure de course, pyramides) : chaque répétition
// lue dans le fichier de la montre (core/reps.ts) est comparée à l'allure prévue pour son groupe ce jour-là. L'écart se
// compte en points de VDOT (tables de Daniels), médiane de la séance : « +1,2 » = couru comme un coureur de 1,2 point de plus.
// Seulement les séances complètes (toutes les répétitions), sans gros dénivelé ; jamais le cardio (choix de judo).
// Le plan monte d'1 point quand au moins 3 séances sur 28 jours ont un écart médian d'au moins 1 point, et au plus une fois
// toutes les 3 semaines. Il ne baisse jamais à cause de séances lentes (fatigue, vent, terrain) : seules les pauses le font.
// Daniels conseille de monter d'1 point quand les allures deviennent faciles ; les seuils (3 séances, 28 jours, 1 point,
// 3 semaines) sont des règles de terrain de Tempo.
import { pacesOf, avecDerivees } from './engine.ts';

const DAY = 864e5;
export const FENETRE = 28, MIN_SEANCES = 3, SEUIL = 1, ECART_RELEVE = 21;
const CLES = ['T', 'I', 'R', 'K3', 'K5', 'K10', 'M'];

type Rep = { d: number; t: number; v: number };
export interface RunS { date: number; km: number; elev?: number; reps?: { reps: Rep[] } | null }
export interface SeanceJugee { date: number; titre: string; cle: string; prevu: number; fait: number; n: number; ecart: number }
export interface VdotSeances { n: number; ecart: number | null; vdot: number | null; seances: SeanceJugee[]; relever: boolean }

const med = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const allure = (vd: number, k: string): number => (pacesOf(vd) as any)[k];
/** VDOT dont l'allure `k` vaut `sec` par km (recherche par dichotomie : l'allure baisse quand le VDOT monte). */
export function vdotDeLAllure(k: string, sec: number): number {
  let lo = 15, hi = 95;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (allure(m, k) > sec) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/** Séance prévue un jour donné du plan enregistré (EP.debut = lundi de la 1re semaine). */
function prevuLe(EP: any, t: number): { s: any; wk: any } | null {
  if (!EP || !EP.weeks || !EP.debut) return null;
  const j = Math.floor((new Date(new Date(t).toDateString()).getTime() - EP.debut) / DAY + 0.5); if (j < 0) return null;
  const wk = EP.weeks[Math.floor(j / 7)]; const s = wk && wk.days && wk.days[j % 7];
  return s ? { s, wk } : null;
}

export function vdotSeances(runs: RunS[], EP: any, now = Date.now()): VdotSeances {
  const out: SeanceJugee[] = [];
  for (const r of runs || []) {
    if (!r || r.date > now || r.date < now - FENETRE * DAY || !r.reps || !r.reps.reps || !r.km) continue;
    if ((r.elev || 0) / r.km > 12) continue; // parcours vallonné : l'allure ne dit rien du niveau
    const P = prevuLe(EP, r.date); if (!P || !['q', 'v'].includes(P.s.f) || !P.s.spec || P.s.spec.test) continue;
    const paces = P.wk.paces || EP.paces; if (!paces) continue;
    // groupes de répétitions à une allure du plan (pas les côtes ni le fartlek), lus dans l'ordre : chaque groupe prend les
    // répétitions suivantes de sa longueur (± 25 %) ; il les faut toutes (séance complète)
    const gs = P.s.spec.seq.filter((g: any) => g.k === 'rep');
    if (!gs.length || gs.some((g: any) => !CLES.includes(g.p) || !(paces[g.p] > 0))) continue;
    const reps = r.reps.reps; let i = 0, complet = true; const ecarts: number[] = [], faits: number[] = [];
    for (const g of gs) {
      const ok = (x: Rep) => g.d ? Math.abs(x.d - g.d) <= g.d * 0.25 : g.t ? Math.abs(x.t - g.t) <= g.t * 0.25 : false;
      let pris = 0;
      while (i < reps.length && pris < g.n) { const x = reps[i++]; if (!ok(x) || !(x.v > 0)) continue; pris++; const sec = 1000 / x.v; faits.push(sec); ecarts.push(vdotDeLAllure(g.p, sec) - vdotDeLAllure(g.p, paces[g.p])); }
      if (pris < g.n) { complet = false; break; }
    }
    if (!complet || ecarts.length < 2) continue;
    const g = gs[0], prevu = paces[g.p], fait = med(faits), ecart = med(ecarts), R = ecarts;
    out.push({ date: r.date, titre: P.s.t || '', cle: g.p, prevu: Math.round(prevu), fait: Math.round(fait), n: R.length, ecart: Math.round(ecart * 10) / 10 });
  }
  out.sort((a, b) => b.date - a.date);
  const ecart = out.length ? Math.round(med(out.map((x) => x.ecart)) * 10) / 10 : null;
  const rs = EP && Array.isArray(EP.releves) ? EP.releves.filter((x: any) => !x.perf) : []; // relevés par une performance (core/vdotperf) : pas de délai
  const dernier = rs.length ? rs[rs.length - 1].at : 0;
  const relever = out.length >= MIN_SEANCES && ecart != null && ecart >= SEUIL && now - dernier >= ECART_RELEVE * DAY;
  return { n: out.length, ecart, vdot: ecart != null && EP && EP.vdot ? Math.round((EP.vdot + ecart) * 10) / 10 : null, seances: out, relever };
}

/** Plan relevé de `delta` points : allures des semaines à venir et niveau du plan (les semaines passées gardent les leurs). */
export function releverPlan(EP: any, delta: number, now = Date.now(), info: { n: number; ecart: number; perf?: string; date?: number } = { n: 0, ecart: 0 }): any {
  const j = Math.floor((now - EP.debut) / DAY), w0 = Math.max(0, Math.floor(j / 7));
  const monte = (P: any, vd: number) => {
    if (!P) return P;
    const A = pacesOf(vd), B = pacesOf(vd + delta), Q: any = { ...P };
    for (const k of ['M', 'T', 'I', 'R']) if (P[k] > 0) Q[k] = P[k] * (B as any)[k] / (A as any)[k];
    if (Array.isArray(P.E)) Q.E = [P.E[0] * B.E[0] / A.E[0], P.E[1] * B.E[1] / A.E[1]];
    if (P.REC > 0) Q.REC = P.REC * B.REC / A.REC;
    return avecDerivees(Q, vd + delta);
  };
  const de = EP.vdot;
  const avant = EP.weeks[Math.min(w0, EP.weeks.length - 1)] ? { paces: { ...EP.weeks[Math.min(w0, EP.weeks.length - 1)].paces } } : null;
  EP.weeks.forEach((wk: any, i: number) => { if (i >= w0 && wk.paces) { const v = wk.vdot || de; wk.paces = monte(wk.paces, v); wk.vdot = Math.round((v + delta) * 10) / 10; } });
  EP.paces = monte(EP.paces, de);
  EP.vdot = Math.round((de + delta) * 10) / 10;
  EP.src = { ...(EP.src || {}), vdot: info.perf ? `séance · ${info.perf}${info.date ? `, le ${new Date(info.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}` : ''}` : `séances · ${info.n} séances de qualité plus rapides que prévu (VDOT ${String(de).replace('.', ',')} → ${String(EP.vdot).replace('.', ',')})` };
  EP.releves = [...(EP.releves || []), { at: now, de, a: EP.vdot, n: info.n, ecart: info.ecart, ...(info.perf ? { perf: info.perf } : {}) }];
  // trace dans « Le plan s'est adapté » (Plan) : chaque phrase dans son élément, pour la traduction
  const fv = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');
  const ms = (x: number) => `${Math.floor(x / 60)}:${String(Math.round(x % 60)).padStart(2, '0')}`;
  const wk = EP.weeks[Math.min(w0, EP.weeks.length - 1)], av = avant ? avant.paces : null;
  const items = [`<span>Niveau du plan : VDOT ${fv(de)} → ${fv(EP.vdot)}.</span>`];
  if (av && wk && wk.paces) for (const [k, nom] of [['T', 'Seuil'], ['I', 'VMA']] as const) items.push(`<span>${nom} : ${ms(av[k])} → ${ms(wk.paces[k])}/km.</span>`);
  EP.log = EP.log || {}; const L = (EP.log[w0 + 1] = EP.log[w0 + 1] || []); // Plan range le journal par numéro de semaine (1 = première)
  if (info.perf) {
    L.push({ id: 900000 + EP.releves.length, title: `Niveau relevé : ${info.perf}`, items, changes: [], srcs: ['daniels'],
      notes: [`<span>Ta meilleure performance depuis la création du plan vaut un VDOT de ${fv(EP.vdot)}.</span> <span>Toutes les allures des semaines à venir en découlent (tables de Daniels).</span> <span>Une répétition de fractionné compte : courue sans être à fond, elle sous-estime plutôt ton niveau.</span>`] });
    return EP;
  }
  L.push({ id: 900000 + EP.releves.length, title: `Allures relevées : ${info.n} séances plus rapides que prévu`, items, changes: [], srcs: ['daniels'],
    notes: [`<span>Tes séances de qualité des 4 dernières semaines ont été courues ${fv(info.ecart)} point${info.ecart >= 2 ? 's' : ''} de VDOT plus vite que prévu (écart médian).</span> <span>Les allures des semaines à venir montent d’un point, comme le conseille Daniels quand elles deviennent faciles.</span> <span>Pas plus d’une fois toutes les 3 semaines, et jamais de baisse sur des séances lentes (règle de terrain).</span>`] });
  return EP;
}
