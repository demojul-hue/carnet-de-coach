// Moteur adaptatif, module E : « Recovery Intelligence ».
// Lit les tendances de récupération par rapport aux valeurs habituelles de la personne, jamais par rapport à une norme.
// Il n'y a PAS de score de récupération : un chiffre unique donnerait une précision que ces mesures n'ont pas.
// Le module rend un état (normal, vigilance, défavorable, inconnu), les signaux qui le justifient, et sa confiance.
//
// Indicateurs (détail et limites : docs/MOTEUR-ADAPTATIF.md) :
//  - VFC nocturne : moyenne glissante sur 7 jours du logarithme (Plews 2013 ; décisions sur la tendance, pas sur une nuit).
//    Référence : la zone normale de la montre (Garmin, COROS) si elle est fournie, sinon la moyenne ± 0,5 écart-type des
//    jours 8 à 60 (plus petit changement utile, Plews 2013). Au moins 3 mesures sur 7 jours, sinon « inconnu ».
//  - FC de repos : jour « haut » si ≥ référence + max(5 bpm, 2 écarts-types) (Buchheit 2014 : signal utile seulement en tendance).
//  - Sommeil : nuit courte si < 6 h ou < habitude − 1 h 30 (Fullagar 2015, Halson 2014). Le score du constructeur n'est pas
//    une mesure médicale : il est affiché, jamais utilisé pour décider.
//  - Stress (Garmin) et Body Battery : compléments seulement. Ils ne créent jamais un état à eux seuls.
//  - Charge récente élevée (module D) : compte comme un signal de contexte.
// Persistance : un signal compte s'il dure (≥ 3 jours pour la VFC, ≥ 3 jours hauts sur 4 pour la FC de repos, ≥ 3 nuits
// courtes sur 5). Une mesure isolée est notée, sans effet. Ces durées sont des règles de terrain, à calibrer.
// Fusion : « défavorable » = au moins 2 signaux persistants qui convergent, dont la VFC ou la FC de repos (Meeusen 2013 :
// aucun marqueur isolé ne suffit). « Vigilance » = un seul signal persistant. Sans VFC, FC de repos ni sommeil : « inconnu ».
import { DAY, iso, type JourSante } from './coach-donnees.ts';

export type IdSignal = 'hrv' | 'rhr' | 'sommeil' | 'stress' | 'bb' | 'charge';
export type EtatSignal = 'normal' | 'isole' | 'persistant' | 'favorable' | 'inconnu';
export interface Signal { id: IdSignal; etat: EtatSignal; jours: number; texte: string; reference: string; complement?: boolean }
export type EtatRecup = 'normal' | 'vigilance' | 'defavorable' | 'inconnu';
export interface Recuperation {
  etat: EtatRecup; signaux: Signal[]; convergents: IdSignal[];
  confiance: 'haute' | 'moyenne' | 'faible' | 'nulle'; disponibles: IdSignal[]; manquants: IdSignal[];
  /** nombre de jours depuis lesquels le signal le plus ancien dure */
  depuis: number; texte: string; src: string[];
}

const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
const sd = (a: number[]) => { const m = mean(a); return Math.sqrt(mean(a.map((v) => (v - m) ** 2))); };
const median = (a: number[]) => { const b = [...a].sort((x, y) => x - y), n = b.length; return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2; };
const r0 = (v: number) => Math.round(v);
const fr1 = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

/** Les 60 derniers jours, du plus ancien à aujourd'hui (index 59 = aujourd'hui). */
function fenetre(S: JourSante[], now: number): (JourSante | null)[] {
  const by = new Map(S.map((d) => [d.date, d])); const out: (JourSante | null)[] = [];
  for (let k = 59; k >= 0; k--) out.push(by.get(iso(now - k * DAY)) || null);
  return out;
}

export function signalVFC(S: JourSante[], now: number): Signal {
  const F = fenetre(S, now); const v = F.map((d) => (d && d.hrv != null ? Math.log(d.hrv) : null));
  const roll = (j: number) => { const w = v.slice(Math.max(0, j - 6), j + 1).filter((x): x is number => x != null); return w.length >= 3 ? mean(w) : null; };
  const last7 = v.slice(53).filter((x) => x != null).length;
  const derniere = (() => { for (let j = 59; j >= 0; j--) if (v[j] != null) return 59 - j; return 99; })();
  if (last7 < 3 || derniere > 3) return { id: 'hrv', etat: 'inconnu', jours: 0, texte: last7 ? 'VFC : trop peu de nuits mesurées ces 7 derniers jours.' : 'VFC : pas de mesure récente.', reference: '' };
  // référence : zone de la montre si fournie sur la plupart des nuits récentes, sinon référence personnelle
  const zones = F.slice(46).filter((d) => d && d.hrv != null && d.hrvLow != null && d.hrvHigh != null) as JourSante[];
  const avecZone = zones.length >= Math.max(3, 0.5 * F.slice(46).filter((d) => d && d.hrv != null).length);
  let bas: (x: number) => boolean, haut: (x: number) => boolean, reference: string, seuilNuit: number;
  if (avecZone) {
    const z = zones[zones.length - 1]; const lo = Math.log(z.hrvLow!), hi = Math.log(z.hrvHigh!);
    bas = (x) => x < lo; haut = (x) => x > hi; seuilNuit = lo; reference = `zone habituelle de ta montre (${r0(z.hrvLow!)}–${r0(z.hrvHigh!)} ms)`;
  } else {
    const base = v.slice(0, 53).filter((x): x is number => x != null);
    if (base.length < 14) return { id: 'hrv', etat: 'inconnu', jours: 0, texte: 'VFC : il faut environ 3 semaines de nuits mesurées pour connaître ton habitude.', reference: '' };
    const m = mean(base), s = sd(base), swc = 0.5 * s;
    bas = (x) => x < m - swc; haut = (x) => x > m + swc; seuilNuit = m - s;
    reference = `ton habitude (${r0(Math.exp(m - swc))}–${r0(Math.exp(m + swc))} ms, moyenne sur 7 jours)`;
  }
  let jours = 0; for (let j = 59; j >= 50; j--) { const r = roll(j); if (r != null && bas(r)) jours++; else break; }
  const now7 = roll(59)!; const vNuit = v[59 - derniere]!;
  if (jours >= 3) return { id: 'hrv', etat: 'persistant', jours, texte: `VFC sous ${reference.startsWith('zone') ? 'la zone habituelle de ta montre' : 'ton habitude'} depuis ${jours} jours (moyenne sur 7 jours : ${r0(Math.exp(now7))} ms).`, reference };
  if (jours > 0 || vNuit < seuilNuit) return { id: 'hrv', etat: 'isole', jours, texte: `VFC basse sur une nuit ou deux (${r0(Math.exp(vNuit))} ms) : une nuit isolée ne change pas le plan.`, reference };
  if (haut(now7)) return { id: 'hrv', etat: 'favorable', jours: 0, texte: `VFC au-dessus de ${reference.startsWith('zone') ? 'ta zone habituelle' : 'ton habitude'}.`, reference };
  return { id: 'hrv', etat: 'normal', jours: 0, texte: 'VFC dans ta zone habituelle.', reference };
}

export function signalFCRepos(S: JourSante[], now: number): Signal {
  const F = fenetre(S, now);
  const base = F.slice(0, 53).map((d) => d?.rhr).filter((x): x is number => x != null);
  const rec = F.slice(53).map((d) => d?.rhr ?? null);
  const mesures = rec.filter((x): x is number => x != null);
  if (base.length < 10 || mesures.length < 3) return { id: 'rhr', etat: 'inconnu', jours: 0, texte: base.length < 10 ? 'FC de repos : il faut environ 2 semaines de mesures pour connaître ton habitude.' : 'FC de repos : trop peu de mesures ces 7 derniers jours.', reference: '' };
  const b = median(base), seuil = b + Math.max(5, 2 * sd(base));
  const reference = `ton habitude (${r0(b)} bpm)`;
  const quatre = mesures.slice(-4), hauts = quatre.filter((x) => x >= seuil).length;
  let jours = 0; for (let j = rec.length - 1; j >= 0; j--) { const x = rec[j]; if (x == null) continue; if (x >= seuil) jours++; else break; }
  if (hauts >= 3) return { id: 'rhr', etat: 'persistant', jours: Math.max(jours, hauts), texte: `FC de repos au-dessus de ${reference} ${hauts} jours sur les 4 derniers (${r0(mean(quatre))} bpm en moyenne).`, reference };
  if (hauts >= 1) return { id: 'rhr', etat: 'isole', jours, texte: `FC de repos haute un jour (${r0(Math.max(...quatre))} bpm pour ${r0(b)} d’habitude) : sans effet seule.`, reference };
  return { id: 'rhr', etat: 'normal', jours: 0, texte: 'FC de repos proche de ton habitude.', reference };
}

export function signalSommeil(S: JourSante[], now: number): Signal {
  const F = fenetre(S, now);
  const base = F.slice(0, 53).map((d) => d?.sommeil).filter((x): x is number => x != null);
  const rec = F.slice(53).map((d) => d?.sommeil).filter((x): x is number => x != null);
  if (rec.length < 3) return { id: 'sommeil', etat: 'inconnu', jours: 0, texte: 'Sommeil : trop peu de nuits mesurées ces 7 derniers jours.', reference: '' };
  const hab = base.length >= 10 ? median(base) : null;
  const court = (h: number) => h < 6 || (hab != null && h < hab - 1.5);
  const cinq = rec.slice(-5), n = cinq.filter(court).length;
  const reference = hab != null ? `ton habitude (${fr1(hab)} h)` : '6 h';
  if (n >= 3) return { id: 'sommeil', etat: 'persistant', jours: n, texte: `${n} nuits courtes sur les ${cinq.length} dernières (${fr1(mean(cinq))} h en moyenne).`, reference };
  if (n >= 1) return { id: 'sommeil', etat: 'isole', jours: n, texte: 'Une nuit courte récemment : sans effet seule.', reference };
  return { id: 'sommeil', etat: 'normal', jours: 0, texte: 'Sommeil habituel.', reference };
}

/** Stress ou Body Battery : 3 derniers jours tous au-delà de l'habitude ± 1,5 écart-type. Complément seulement. */
function signalComplement(S: JourSante[], now: number, id: 'stress' | 'bb'): Signal {
  const F = fenetre(S, now); const val = (d: JourSante | null) => (d ? (id === 'stress' ? d.stress : d.bb) : null);
  const base = F.slice(0, 53).map(val).filter((x): x is number => x != null);
  const rec = F.slice(57).map(val).filter((x): x is number => x != null);
  const nom = id === 'stress' ? 'Stress' : 'Body Battery';
  if (base.length < 10 || rec.length < 3) return { id, etat: 'inconnu', jours: 0, texte: `${nom} : pas assez de mesures.`, reference: '', complement: true };
  const m = median(base), s = sd(base);
  const hors = rec.every((x) => (id === 'stress' ? x > m + 1.5 * s : x < m - 1.5 * s));
  return hors ? { id, etat: 'persistant', jours: 3, texte: id === 'stress' ? `Stress de la montre plus haut que d’habitude depuis 3 jours (information complémentaire).` : `Body Battery plus basse que d’habitude depuis 3 jours (information complémentaire).`, reference: `ton habitude (${r0(m)})`, complement: true }
    : { id, etat: 'normal', jours: 0, texte: `${nom} habituel.`, reference: `ton habitude (${r0(m)})`, complement: true };
}

/**
 * État de récupération. `charge` : la charge réelle des 7 derniers jours est nettement au-dessus de l'habitude (module D),
 * avec sa phrase. Sans aucune donnée de santé, l'état est « inconnu » et le moteur décide sur les séances seules.
 */
export function recuperation(S: JourSante[], now: number, charge?: { haute: boolean; texte: string } | null): Recuperation {
  const sig: Signal[] = [signalVFC(S, now), signalFCRepos(S, now), signalSommeil(S, now), signalComplement(S, now, 'stress'), signalComplement(S, now, 'bb')];
  if (charge) sig.push({ id: 'charge', etat: charge.haute ? 'persistant' : 'normal', jours: charge.haute ? 7 : 0, texte: charge.texte, reference: 'tes 4 semaines précédentes' });
  const coeur = sig.filter((s) => s.id === 'hrv' || s.id === 'rhr' || s.id === 'sommeil');
  const disponibles = sig.filter((s) => s.etat !== 'inconnu').map((s) => s.id), manquants = sig.filter((s) => s.etat === 'inconnu').map((s) => s.id);
  const nCoeur = coeur.filter((s) => s.etat !== 'inconnu').length;
  const confiance = nCoeur >= 3 ? 'haute' : nCoeur === 2 ? 'moyenne' : nCoeur === 1 ? 'faible' : 'nulle';
  const src = ['plews2013', 'buchheit2014', 'meeusen2013'];
  if (nCoeur === 0) return { etat: 'inconnu', signaux: sig, convergents: [], confiance, disponibles, manquants, depuis: 0, texte: 'Pas de VFC, de FC de repos ni de sommeil récents : le plan suit tes séances seules.', src };
  const persist = sig.filter((s) => s.etat === 'persistant' && !s.complement);
  const convergents = persist.map((s) => s.id);
  const physio = convergents.includes('hrv') || convergents.includes('rhr');
  const complements = sig.filter((s) => s.complement && s.etat === 'persistant');
  const isoles = sig.filter((s) => s.etat === 'isole' && (s.id === 'hrv' || s.id === 'rhr'));
  const depuis = Math.max(0, ...persist.map((s) => s.jours));
  let etat: EtatRecup = 'normal';
  if (convergents.length >= 2 && physio) etat = 'defavorable';
  else if (convergents.length >= 1 || (isoles.length && complements.length)) etat = 'vigilance';
  const texte = etat === 'defavorable' ? `Plusieurs signaux vont dans le même sens depuis ${depuis} jours. ${persist.map((s) => s.texte).join(' ')}`
    : etat === 'vigilance' ? `Un signal à surveiller. ${(persist[0] || isoles[0]).texte} Seul, il ne suffit pas à changer le plan.`
    : 'Tes indicateurs de récupération restent proches de tes valeurs habituelles.';
  if (sig.some((s) => s.id === 'sommeil' && s.etat !== 'inconnu')) src.push('fullagar2015', 'halson2014');
  return { etat, signaux: sig, convergents, confiance, disponibles, manquants, depuis, texte, src };
}
