// Moteur adaptatif : transformations d'une séance du plan (format de core/engine.ts : f, t, km, sec, spec.seq) et
// validateur indépendant (module I « Independent Plan Validator »).
// Les transformations ne font que retirer : jamais une séance de plus, jamais un km de plus, jamais une séance facile
// qui devient dure. Le validateur le vérifie à nouveau, sans faire confiance aux règles qui ont proposé le changement.
import type { JourPlan, SemainePlan } from './coach-realise.ts';
import { estDure } from './coach-realise.ts';

export type Allures = { E: [number, number]; M?: number; T?: number; I?: number; R?: number; REC?: number; K3?: number; K5?: number; K10?: number };
const K = (x: number) => Math.round(x * 2) / 2;
const allure = (P: Allures | undefined, p?: string): number => {
  const E = P ? (P.E[0] + P.E[1]) / 2 : 360;
  if (!P || !p || p === 'E') return E;
  if (p === 'hill' || p === 'fart') return (P.I || P.T || E * 0.85);
  const v = (P as Record<string, unknown>)[p]; return typeof v === 'number' ? v : E;
};
const copie = (d: JourPlan): JourPlan => JSON.parse(JSON.stringify(d));

/** Footing facile de `km` km, à la place de la séance `d` (la FC conseillée est reprise d'un footing de la semaine). */
export function enFooting(d: JourPlan, km: number, P?: Allures, hr?: string): JourPlan {
  const k = Math.max(4, K(Math.min(km, d.km || km)));
  return { t: 'Footing facile', f: 'e', spec: { seq: [{ k: 'run', km: k, p: 'E' }], zone: 'Z1–Z2', hr: hr || '' }, km: k, sec: Math.round(k * allure(P, 'E')), renfo: !!d.renfo };
}

/** Footing (ou sortie longue facile) réduit d'un facteur f (0–1), jamais sous 4 km. */
export function reduire(d: JourPlan, f: number, P?: Allures): JourPlan {
  const n = copie(d); const cible = Math.max(Math.min(4, d.km), K(d.km * f));
  if (cible >= d.km) return n;
  const seq = n.spec?.seq as any[] | undefined;
  const runs = seq ? seq.filter((g) => (g.k === 'run' || g.k === 'wu' || g.k === 'cd') && g.km) : [];
  const enlever = d.km - cible; const base = runs.reduce((s, g) => s + g.km, 0);
  if (runs.length && base > enlever) { runs.forEach((g) => { g.km = Math.round((g.km - enlever * (g.km / base)) * 10) / 10; }); }
  else if (seq) n.spec.seq = [{ k: 'run', km: cible, p: 'E' }];
  n.km = cible; n.sec = d.sec ? Math.round(d.sec * (cible / d.km)) : Math.round(cible * allure(P, 'E'));
  return n;
}

/** Sortie longue ramenée à `km` (en gardant ses parties à allure si elles tiennent), ou tout en facile si `facile`. */
export function raccourcirLongue(d: JourPlan, km: number, P?: Allures, facile = false): JourPlan {
  const cible = K(km);
  if (cible >= d.km) return copie(d);
  if (facile) return { ...copie(d), t: 'Sortie longue, tout facile', spec: { ...(d.spec || {}), seq: [{ k: 'run', km: cible, p: 'E' }] }, km: cible, sec: Math.round(cible * allure(P, 'E')) };
  const n = reduire(d, cible / d.km, P); n.km = cible; return n;
}

/** Une répétition de moins (2 au moins) ; sinon répétitions 20 % plus courtes. */
export function uneRepDeMoins(d: JourPlan, P?: Allures): JourPlan {
  const n = copie(d); const seq = n.spec?.seq as any[] | undefined; const rep = seq?.find((g) => g.k === 'rep');
  if (!rep) return reduire(d, 0.85, P);
  const pace = allure(P, rep.p);
  const unite = (rep.d ? rep.d / 1000 : rep.t ? rep.t / pace : 0) + (rep.rec?.d ? rep.rec.d / 1000 : rep.rec?.t ? rep.rec.t / allure(P, 'REC') : 0);
  if (rep.n > 2) { rep.n -= 1; n.t = String(n.t || '').replace(/(\d+) ×/, `${rep.n} ×`); n.km = Math.max(1, Math.round((d.km - unite) * 10) / 10); }
  else if (rep.d) { rep.d = Math.round((rep.d * 0.8) / 100) * 100; n.km = Math.max(1, Math.round((d.km - rep.n * (rep.d / 4000)) * 10) / 10); }
  else if (rep.t) { rep.t = Math.max(60, Math.round((rep.t * 0.8) / 60) * 60); n.km = Math.max(1, Math.round((d.km - rep.n * (rep.t / 4 / pace)) * 10) / 10); }
  n.sec = d.sec ? Math.round(d.sec * (n.km / d.km)) : undefined;
  return n;
}

export interface Ctx { /** premier jour modifiable (index 0–6) */ ouvert: number; /** séances échangées entre deux jours (réorganisation) */ echanges?: [number, number][]; /** réduction de volume au-delà de 20 % permise (jamais en automatique) */ fort?: boolean; /** affûtage : le nombre de séances de qualité doit rester */ affutage?: boolean; qualiteAffutage?: boolean }

/** Validateur indépendant : liste des règles enfreintes par `apres` par rapport à `avant` (vide = changement accepté). */
export function valider(avant: SemainePlan, apres: SemainePlan, ctx: Ctx): string[] {
  const v: string[] = [];
  if (apres.days.length !== avant.days.length) return ['nombre de jours changé'];
  const tot = (s: SemainePlan) => s.days.reduce((a, d) => a + (d.f === 'race' ? 0 : +d.km || 0), 0);
  // référence jour par jour : la semaine d'avant, séances échangées comprises
  const ref = avant.days.slice(); for (const [i, j] of ctx.echanges || []) { if (i < ctx.ouvert || j < ctx.ouvert) v.push('échange avec un jour passé'); [ref[i], ref[j]] = [ref[j], ref[i]]; }
  ref.forEach((a, i) => {
    const b = apres.days[i];
    if (i < ctx.ouvert && JSON.stringify(avant.days[i]) !== JSON.stringify(b)) v.push(`jour passé modifié (${i})`);
    if (a.f === 'race' && (b.f !== 'race' || b.km !== a.km)) v.push('course modifiée');
    if (b.f === 'race' && a.f !== 'race') v.push('course ajoutée');
    if ((+b.km || 0) > (+a.km || 0) + 0.05) v.push(`séance allongée (${i})`);
    if (estDure(b) && !estDure(a)) v.push(`séance facile devenue dure (${i})`);
    if (avant.days[i].f === 'r' && b.f !== 'r') v.push(`course ajoutée un jour de repos (${i})`);
  });
  const durs = (s: SemainePlan) => s.days.filter(estDure).length;
  const paires = (s: SemainePlan) => s.days.reduce((n, d, i) => n + (i > 0 && estDure(d) && estDure(s.days[i - 1]) ? 1 : 0), 0);
  if (durs(apres) > durs(avant)) v.push('séance dure ajoutée');
  if (paires(apres) > paires(avant)) v.push('deux jours durs d’affilée créés');
  const ta = tot(avant), tb = tot(apres);
  if (tb > ta + 0.05) v.push('volume de la semaine augmenté');
  if (!ctx.fort && ta > 0 && tb < ta * 0.8 - 0.05) v.push(`volume réduit de plus de 20 % (${Math.round((1 - tb / ta) * 100)} %)`);
  const qual = (s: SemainePlan) => s.days.filter((d) => d.f === 'q' || d.f === 'v').length;
  if (ctx.affutage && !ctx.qualiteAffutage && qual(apres) < qual(avant)) v.push('séance de qualité retirée pendant l’affûtage');
  return v;
}
