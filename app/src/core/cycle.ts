// Suivi du cycle menstruel. Module pur, testé dans app/test/cycle.test.ts. Les données restent sur le téléphone.
//
//  - Durée du cycle : médiane des 6 derniers cycles notés (sinon la durée donnée dans le bilan, sinon 28 jours).
//  - Phases estimées d'après le calendrier : règles (durée notée, 5 jours par défaut), folliculaire, ovulation vers 14 jours
//    avant les règles suivantes (± 1 jour), lutéale. Sans mesure hormonale, ce sont des estimations (Elliott-Sale 2021).
//  - Effet sur la performance : minime en moyenne et très individuel (McNulty 2020) : pas de plan générique par phase.
//    Le plan n'est allégé que les jours signalés difficiles (bilan) et les jours de symptômes forts notés ici.
//  - Repères de santé (pas un diagnostic) : cycle habituel de 24 à 38 jours, écart de 7 à 9 jours au plus entre deux cycles
//    (FIGO, Munro 2018) ; plus de 90 jours sans règles hors contraception et grossesse : signal possible de manque d'énergie
//    (REDs, Mountjoy 2023), à voir avec un médecin.
const DAY = 86400e3;
export type Phase = 'regles' | 'folliculaire' | 'ovulation' | 'luteale';
export interface Symptome { /** AAAA-MM-JJ */ date: string; /** 1 léger, 2 moyen, 3 fort */ niveau: 1 | 2 | 3; types: string[] }
export interface CycleLog { /** premiers jours des règles, AAAA-MM-JJ */ debuts: string[]; /** durée des règles notée (jours) */ duree?: number; symptomes: Symptome[]; contraception?: boolean }
export interface Alerte { id: 'absence' | 'court' | 'long' | 'irregulier'; texte: string; src: string[] }
export interface Etat { n: number; longueur: number; source: 'notes' | 'bilan' | 'defaut'; dernier: string | null; jour: number | null; phase: Phase | null; prochaines: string[]; ovulation: string | null; ecart: number | null; /** jours de retard sur les règles prévues */ retard: number; alertes: Alerte[] }

const t = (d: string) => Date.parse(d + 'T00:00:00Z');
const iso = (x: number) => new Date(x).toISOString().slice(0, 10);
const jour0 = (x: number) => Math.floor(x / DAY) * DAY;
const med = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** Dates valables, uniques, triées ; on ignore deux débuts à moins de 15 jours (saisie en double). */
export function nettoyer(debuts: string[]): string[] {
  const l = [...new Set(debuts.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(t(d))))].sort();
  const out: string[] = []; for (const d of l) if (!out.length || (t(d) - t(out[out.length - 1])) / DAY >= 15) out.push(d);
  return out;
}
export function phaseDe(jour: number, longueur: number, duree = 5): Phase {
  const ov = longueur - 14;
  if (jour <= duree) return 'regles';
  if (jour >= ov - 1 && jour <= ov + 1) return 'ovulation';
  return jour < ov - 1 ? 'folliculaire' : 'luteale';
}
export function analyseCycle(log: CycleLog, today: number, bilanLen?: number | null): Etat {
  const d = nettoyer(log.debuts); const t0 = jour0(today);
  const ecarts = d.slice(1).map((x, i) => Math.round((t(x) - t(d[i])) / DAY)).slice(-6);
  const longueur = ecarts.length ? Math.round(med(ecarts)) : bilanLen && bilanLen >= 20 && bilanLen <= 45 ? bilanLen : 28;
  const source: Etat['source'] = ecarts.length ? 'notes' : bilanLen ? 'bilan' : 'defaut';
  const ecart = ecarts.length >= 2 ? Math.max(...ecarts) - Math.min(...ecarts) : null;
  const alertes: Alerte[] = [];
  const dernier = d.length ? d[d.length - 1] : null;
  if (dernier && !log.contraception && (t0 - t(dernier)) / DAY > 90) alertes.push({ id: 'absence', texte: 'Plus de 90 jours sans règles : hors grossesse et contraception, c’est un signal possible de manque d’énergie. Parles-en à un médecin ; en attendant, le plan n’augmente pas.', src: ['mountjoy2023'] });
  if (ecarts.length >= 2 && longueur < 24) alertes.push({ id: 'court', texte: `Cycles de ${longueur} jours en moyenne : plus courts que les repères habituels (24 à 38 jours). À signaler à ton médecin.`, src: ['munro2018'] });
  if (ecarts.length >= 2 && longueur > 38) alertes.push({ id: 'long', texte: `Cycles de ${longueur} jours en moyenne : plus longs que les repères habituels (24 à 38 jours). À signaler à ton médecin.`, src: ['munro2018'] });
  if (ecart != null && ecart > 9) alertes.push({ id: 'irregulier', texte: `Tes cycles varient de ${ecart} jours : au-delà de 7 à 9 jours d’écart, parles-en à ton médecin.`, src: ['munro2018'] });
  if (!dernier) return { n: 0, longueur, source, dernier: null, jour: null, phase: null, prochaines: [], ovulation: null, ecart, retard: 0, alertes };
  const jour = Math.floor((t0 - t(dernier)) / DAY) + 1;
  const retard = Math.max(0, jour - longueur);
  // règles en retard : prochaines dates comptées depuis aujourd'hui (on ne devine pas plus)
  const base = retard ? t0 : t(dernier) + longueur * DAY;
  const prochaines = [0, 1, 2].map((k) => iso(base + k * longueur * DAY));
  const ovulation = log.contraception || retard ? null : iso(t(prochaines[0]) - 14 * DAY);
  const phase = log.contraception || retard ? null : phaseDe(jour, longueur, log.duree ?? 5);
  return { n: d.length, longueur, source, dernier, jour, phase, prochaines, ovulation, ecart, retard, alertes };
}
/** Jours prévus difficiles (préférence du bilan : 2 jours avant les règles, 1er, 2e, 3e jour), sur les 70 prochains jours. */
export function joursDifficiles(e: Etat, prefs: string[], today: number): string[] {
  if (!e.dernier || !prefs.length) return [];
  const out = new Set<string>(); const t0 = jour0(today);
  const debuts = [t(e.dernier), ...e.prochaines.map(t)];
  for (const s of debuts) for (const h of prefs) for (const o of h === 'pre' ? [-2, -1] : [+h - 1]) { const x = s + o * DAY; if (x >= t0 - DAY && x < t0 + 70 * DAY) out.add(iso(x)); }
  return [...out].sort();
}
/** Jours de symptômes forts notés (aujourd'hui ou hier) : la séance dure du jour est remplacée par un footing. */
export const symptomesForts = (log: CycleLog, today: number) => log.symptomes.filter((s) => s.niveau >= 3 && (jour0(today) - t(s.date)) / DAY <= 1 && (jour0(today) - t(s.date)) / DAY >= 0).map((s) => s.date);

export const PHASE_TXT: Record<Phase, { nom: string; conseil: string }> = {
  regles: { nom: 'Règles', conseil: 'Écoute tes sensations : si les douleurs ou la fatigue sont fortes, fais la séance en facile ou note tes symptômes.' },
  folliculaire: { nom: 'Phase folliculaire', conseil: 'Beaucoup de femmes se sentent bien à ce moment du cycle, mais l’effet moyen sur la performance est minime.' },
  ovulation: { nom: 'Ovulation (estimée)', conseil: 'Rien à changer à l’entraînement : l’effet du cycle sur la performance est minime et varie d’une femme à l’autre.' },
  luteale: { nom: 'Phase lutéale', conseil: 'La température du corps est un peu plus haute : par temps chaud, bois davantage et ralentis plus tôt.' },
};
export const SRC_PHASE: Record<Phase, string[]> = {
  regles: ['mcnulty2020'], folliculaire: ['mcnulty2020'], ovulation: ['mcnulty2020', 'elliottsale2021'], luteale: ['jansedejonge2003'],
};
