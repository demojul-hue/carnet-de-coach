// Disponibilité du jour : « es-tu prêt à courir aujourd'hui ? », de 0 à 100.
// Base : la fraîcheur (TSB de Banister). On retire des points quand la charge monte vite, que la variabilité
// cardiaque est basse ou que le cœur au repos est nettement plus haut que d'habitude.
// Sommeil court plusieurs nuits (−15) et stress de la montre au-dessus de l'habitude (−10) comptent aussi.
// Les seuils (−30 → 15, +10 → 100, retraits de 10 / 25 / 20 / 10 / 15 / 10, verdicts à 70 et 40) sont des estimations de Tempo,
// pas des valeurs publiées : ils servent de signal, jamais de certitude.

export interface DispoIn { tsb?: number | null; acwr?: number | null; hrv?: 'low' | 'ok' | 'high' | null; rhrDelta?: number | null;
  /** sommeil et stress comparés à ton habitude (core/coach-recup.ts : nuits courtes sur 3 des 5 dernières, stress au-dessus
   *  de l'habitude 3 jours de suite) ; version 3 du niveau, choix de judo du 20 déc. 2026 */
  sommeil?: 'persistant' | 'isole' | 'normal' | null; stress?: 'persistant' | 'normal' | null }
export type Verdict = 'pret' | 'doucement' | 'repos' | 'inconnu';
export interface Dispo { score: number | null; verdict: Verdict; used: Array<'tsb' | 'acwr' | 'hrv' | 'rhr' | 'sommeil' | 'stress'>; missing: Array<'hrv' | 'rhr' | 'sommeil' | 'stress'>; src: string[] }

export const VERDICT_TXT: Record<Verdict, { titre: string; phrase: string }> = {
  pret: { titre: 'Prêt à courir', phrase: 'Tu es frais : une séance normale te va bien aujourd’hui.' },
  doucement: { titre: 'Va doucement', phrase: 'Un peu de fatigue : privilégie une séance facile.' },
  repos: { titre: 'Repos conseillé', phrase: 'Ton corps accumule de la fatigue : repose-toi ou marche.' },
  inconnu: { titre: 'Pas assez de données', phrase: 'Il faut quelques semaines de sorties pour estimer ta fraîcheur.' },
};

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function dispo(x: DispoIn): Dispo {
  const used: Dispo['used'] = [], missing: Dispo['missing'] = [], src = ['banister1991'];
  if (!fin(x.tsb)) return { score: null, verdict: 'inconnu', used, missing: ['hrv', 'rhr'], src };
  used.push('tsb');
  const t = Math.max(-30, Math.min(10, x.tsb));
  let score = Math.round(15 + (t + 30) * (85 / 40));
  if (fin(x.acwr)) {
    used.push('acwr'); src.push('gabbett2016', 'impellizzeri2020');
    if (x.acwr > 1.5) score -= 25; else if (x.acwr > 1.3) score -= 10;
  }
  if (x.hrv) { used.push('hrv'); src.push('plews2013'); if (x.hrv === 'low') score -= 20; } else missing.push('hrv');
  if (fin(x.rhrDelta)) { used.push('rhr'); if (x.rhrDelta >= 5) score -= 10; } else missing.push('rhr');
  if (x.sommeil) { used.push('sommeil'); if (x.sommeil === 'persistant') score -= 15; } else missing.push('sommeil');
  if (x.stress) { used.push('stress'); if (x.stress === 'persistant') score -= 10; } else missing.push('stress');
  if (used.includes('hrv') || used.includes('rhr')) src.push('buchheit2014');
  if (used.includes('sommeil') || used.includes('stress')) src.push('meeusen2013');
  score = Math.max(0, Math.min(100, score));
  return { score, verdict: score >= 70 ? 'pret' : score >= 40 ? 'doucement' : 'repos', used, missing, src };
}

/** Sortie déjà faite aujourd'hui (jour local [debut, debut + 24 h[) : km et minutes cumulés, ou null. */
export interface Faite { km: number; min: number; n: number }
export function sortieDuJour(runs: Array<{ date: number; km?: number; mov?: number; dur?: number }>, debut: number): Faite | null {
  const R = (runs || []).filter((r) => r && r.date >= debut && r.date < debut + 864e5);
  if (!R.length) return null;
  const km = R.reduce((a, r) => a + (r.km || 0), 0), sec = R.reduce((a, r) => a + (r.mov || r.dur || 0), 0);
  return { km, min: Math.round(sec / 60), n: R.length };
}

/** Après la sortie du jour, le verdict ne dit plus « prêt à courir » : il parle de récupération, selon la fraîcheur après la séance. */
export function texteApres(v: Verdict): { titre: string; phrase: string } {
  return v === 'repos' ? { titre: 'Séance faite', phrase: 'Grosse fatigue après ta sortie : demain, repos ou très facile.' }
    : v === 'doucement' ? { titre: 'Séance faite', phrase: 'Ta sortie a laissé de la fatigue : récupère bien, mange et dors.' }
    : { titre: 'Séance faite', phrase: 'Sortie du jour comptée. Récupère : la suite se joue demain.' };
}

/** Ce que la fraîcheur ne voit pas : elle monte quand on ne court plus, et ignore une douleur ou un avis médical attendu. */
export interface Contexte {
  /** avis médical attendu (core/sante.ts) */ medical?: boolean;
  /** raison d'une séance adaptée aujourd'hui dans Plan (« Douleur au genou à 7/10 : … »), et si la course est retirée */
  raison?: string | null; sansCourse?: boolean;
  /** reprise ou arrêt en cours (core/reprise.ts › etatReprise sur les jours de course) */
  reprise?: { mode: string; pause: number; semaine: number; semaines: number; enCours: boolean } | null;
}
export interface Plafond { score: number; verdict: Verdict; titre: string; phrase: string }
/** Plafonds de la disponibilité (30, 60 et 65) : règle de terrain de Tempo, pas une valeur publiée. L'arrêt de 14 jours et la
 *  durée de la reprise viennent de core/reprise.ts (Mujika 2000 : la forme baisse nettement dès 2 à 4 semaines d'arrêt). */
export function plafonner(score: number, c: Contexte): Plafond | null {
  if (c.medical) return { score: Math.min(score, 30), verdict: 'repos', titre: 'Avis médical d’abord', phrase: 'Tes réponses santé demandent l’avis d’un médecin avant de courir.' };
  const r = c.raison || '';
  if (/^(Douleur|Blessure|Malade|Rhume)/.test(r)) {
    const quoi = /^Douleur/.test(r) ? 'une douleur' : /^Blessure/.test(r) ? 'une blessure' : /^Malade/.test(r) ? 'des symptômes de maladie' : 'un rhume';
    return c.sansCourse ? { score: Math.min(score, 30), verdict: 'repos', titre: 'Pas de course', phrase: `Tu as signalé ${quoi} : pas de course aujourd’hui.` }
      : { score: Math.min(score, 60), verdict: 'doucement', titre: 'Va doucement', phrase: `Tu as signalé ${quoi} : reste en facile et arrête si ça s’aggrave.` };
  }
  const R = c.reprise;
  if (R && R.mode === 'reprise') {
    const n = Math.round(R.pause);
    return { score: Math.min(score, 65), verdict: score < 40 ? 'repos' : 'doucement', titre: 'Reprends en douceur',
      phrase: R.enCours ? `Aucune course enregistrée depuis ${n} jours : tu es reposé, mais tes muscles et tes tendons ont perdu l’habitude. Commence court et facile.`
        : `Reprise après ${n} jours sans course, semaine ${R.semaine + 1} sur ${R.semaines} : court et facile.` };
  }
  return null;
}
