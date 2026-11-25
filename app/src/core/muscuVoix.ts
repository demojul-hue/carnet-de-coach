// Ce que dit la voix pendant une séance de musculation guidée. Module pur (testé) : chaque phrase est une phrase française
// courte, traduite morceau par morceau (i18n), que l'interface lit avec la synthèse vocale du téléphone.
import type { Exo } from './exosMuscu.ts';
import type { Prescrit } from './muscu.ts';

export type Niveau = 'complet' | 'essentiel';
/** Charge lue à voix haute : « 62,5 », sans zéro inutile. */
export const kg = (w: number) => (Math.round(w * 100) / 100).toString().replace('.', ',');
const charge = (e: Exo, w: number) => e.pdc ? (w > 0 ? [`Avec ${kg(w)} kilos de lest`] : []) : [`À ${kg(w)} kilos${e.parMain ? ' par main' : ''}`];

export function intro(nom: string, nEx: number, min: number, sem: number, rir: number, decharge: boolean): string[] {
  return [nom, `${nEx} exercices, environ ${min} minutes`,
    decharge ? 'Semaine de décharge : charges légères, on laisse le corps récupérer' : `Semaine ${sem + 1} sur 5 : garde environ ${rir} répétitions en réserve`,
    'Commence par 5 minutes de cardio léger pour te chauffer'];
}
export function exercice(i: number, n: number, p: Prescrit, niv: Niveau): string[] {
  const [lo, hi] = p.reps;
  const out = [i === 0 ? 'Premier exercice' : i === n - 1 ? 'Dernier exercice' : `Exercice ${i + 1} sur ${n}`, p.exo.nom,
    lo === hi ? `${p.series} séries de ${lo} répétitions` : `${p.series} séries de ${lo} à ${hi} répétitions`];
  if (niv === 'complet') out.push(p.exo.cue);
  return out;
}
export function serie(k: number, n: number, reps: number, w: number | null, e: Exo, ech = false): string[] {
  if (ech) return ['Échauffement', `${reps} répétitions`, ...charge(e, w ?? 0)];
  const tete = k === n - 1 && n > 1 ? 'Dernière série' : `Série ${k + 1} sur ${n}`;
  if (w == null) return [tete, 'Choisis une charge que tu pourrais soulever environ 12 fois', `Fais-en ${reps}`, 'puis dis-moi comment c’était'];
  return [tete, `${reps} répétitions`, ...charge(e, w), 'C’est parti quand tu es prêt'];
}
export function reposTxt(sec: number): string {
  if (sec < 120 && sec % 60) return `Repos : ${sec} secondes`;
  const m = Math.floor(sec / 60), s = sec % 60; return s ? `Repos : ${m} minutes ${s}` : m === 1 ? 'Repos : 1 minute' : `Repos : ${m} minutes`;
}
export const BRAVO = ['Belle série', 'Propre', 'Bien contrôlé', 'Solide', 'C’est noté'];
export function apres(note: 'monte' | 'garde' | 'baisse' | 'calcul', w: number, e: Exo, i: number): string[] {
  if (note === 'monte') return ['Tu avais de la marge', e.pdc ? `On ajoute du lest : ${kg(w)} kilos` : `On monte à ${kg(w)} kilos`];
  if (note === 'baisse') return ['C’était dur', `On descend à ${kg(w)} kilos`];
  if (note === 'calcul') return [`Charge de travail : ${kg(w)} kilos${e.parMain ? ' par main' : ''}`];
  return [BRAVO[i % BRAVO.length]];
}
export const record = (e1: number) => [`Nouveau record : 1RM estimé à ${kg(Math.round(e1 * 2) / 2)} kilos`];
export const ALERTES = { 30: 'Plus que 30 secondes', 10: '10 secondes, mets-toi en place' } as const;
export function fin(series: number, tonnes: number, recs: number, min: number): string[] {
  const out = ['Séance terminée', `${series} séries en ${min} minutes`];
  if (tonnes >= 1) out.push(`${kg(Math.round(tonnes * 10) / 10)} tonnes soulevées`);
  if (recs) out.push(recs === 1 ? '1 record battu' : `${recs} records battus`);
  out.push('Bravo. Mange des protéines dans les deux heures et dors bien');
  return out;
}
