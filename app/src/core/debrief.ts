// Débrief d'une sortie : en deux lignes, ce qui s'est bien passé, ce qui a dérivé, et ce que ça change au plan.
// Module pur, testé dans app/test/debrief.test.ts. Les seuils reprennent ceux du plan dynamique (adapt.ts) pour que le
// débrief annonce exactement ce que le plan fera : répétitions 2,5 % plus rapides ou 3 % plus lentes que la cible.
// Footing « trop rapide » : plus de 3 % plus vite que le haut de la zone facile (règle de terrain), ou FC moyenne au-dessus
// de 82 % de la FC max (limite haute usuelle de l'endurance facile, Seiler 2010).
import { repSpec, type Kind, type Paces, type PlanDay } from './adapt.ts';

export interface DebriefRun { date: number; km: number; mov: number; hrAvg?: number | null; mms?: Record<string, number> | null; rpe?: number | null }
export interface DebriefCtx { paces: Paces; hrMax?: number | null; dynamic?: boolean }
export interface Debrief { titre: string; bien: string[]; derive: string[]; /** point à améliorer (ou à garder) */ conseil: string; effet: string; ton: 'ok' | 'attention' | 'neutre' }

const fP = (s: number) => { const m = Math.floor(s / 60); const r = Math.round(s - m * 60); return r === 60 ? `${m + 1}:00` : `${m}:${String(r).padStart(2, '0')}`; };
const km1 = (x: number) => String(Math.round(x * 10) / 10).replace('.', ',');

export function debrief(run: DebriefRun, prevu: Pick<PlanDay, 'k' | 'title' | 'det' | 'km'> | null, ctx: DebriefCtx): Debrief {
  const bien: string[] = [], derive: string[] = [];
  let effet = 'Rien à changer : le plan continue comme prévu.';
  const pace = run.km > 0 ? run.mov / run.km : 0;
  const dyn = ctx.dynamic !== false;
  if (!prevu) {
    return { titre: 'Sortie hors plan', bien: [`${km1(run.km)} km à ${fP(pace)}/km.`], derive: [], conseil: 'Ajoute un objectif pour que chaque sortie ait un rôle dans ton plan.', effet: 'Comptée dans ta charge d’entraînement ; le plan n’est pas modifié.', ton: 'neutre' };
  }
  const k: Kind = prevu.k;
  if (k === 'X' || prevu.km <= 0) {
    derive.push(`Jour de repos prévu : tu as couru ${km1(run.km)} km quand même.`);
    effet = dyn && run.km >= 3 ? 'Le plan dynamique retire ces kilomètres des footings des 4 prochains jours.' : 'Si tu te sens lourd demain, fais la prochaine séance dure en footing.';
    return { titre: prevu.title, bien, derive, conseil: 'Le repos fait partie de l’entraînement : c’est là que le corps assimile le travail.', effet, ton: 'attention' };
  }
  // volume
  const ratio = run.km / prevu.km;
  if (ratio < 0.5) {
    derive.push(`${km1(run.km)} km sur ${km1(prevu.km)} prévus : moins de la moitié.`);
    effet = dyn ? 'Séance comptée comme manquée : le plan dynamique la replace dans la semaine si un jour le permet.' : 'Séance comptée comme manquée. En plan dynamique, elle serait replacée dans la semaine.';
  } else if (ratio < 0.9) derive.push(`${km1(run.km)} km sur ${km1(prevu.km)} prévus : un peu court.`);
  else if (prevu.k === 'Q' && run.km - prevu.km >= 0.8 && ratio > 1.08) { derive.push(`${km1(run.km)} km au lieu de ${km1(prevu.km)} : une répétition ou un retour au calme en plus.`); effet = dyn ? 'Le plan dynamique retire ce surplus des prochains footings.' : 'Garde les deux prochains jours vraiment faciles.'; }
  else if (ratio > 1.15 && run.km - prevu.km >= 2) { derive.push(`${km1(run.km)} km pour ${km1(prevu.km)} prévus : ${km1(run.km - prevu.km)} km de plus.`); effet = dyn ? 'Le plan dynamique retire ce surplus des footings des 4 prochains jours.' : 'Garde les deux prochains jours vraiment faciles.'; }
  else if (ratio > 1.15) bien.push(`${km1(run.km)} km pour ${km1(prevu.km)} prévus : un peu plus, sans conséquence.`);
  else bien.push(`Distance respectée : ${km1(run.km)} km sur ${km1(prevu.km)}.`);

  if (k === 'E' || k === 'L') {
    const [fast, slow] = ctx.paces.E;
    if (pace > 0 && pace < fast * 0.97) derive.push(`Trop rapide pour une sortie facile : ${fP(pace)}/km contre ${fP(fast)}–${fP(slow)}/km.`);
    else if (pace > 0) bien.push(`Allure facile respectée (${fP(pace)}/km).`);
    if (ctx.hrMax && run.hrAvg && run.hrAvg > ctx.hrMax * 0.82) derive.push(`Cardio moyen à ${Math.round((run.hrAvg / ctx.hrMax) * 100)} % de ta FC max : haut pour de l’endurance facile.`);
    if (derive.some((d) => /Trop rapide|Cardio/.test(d)) && ratio >= 0.5) effet = 'Ralentis la prochaine sortie facile : c’est elle qui te permet de réussir les séances dures.';
  } else if (k === 'Q') {
    const spec = repSpec(prevu as PlanDay);
    if (spec && run.mms) {
      const T = Object.keys(run.mms).map(Number).filter((s) => s <= spec.sec * 1.05).sort((a, b) => b - a)[0];
      const v = T ? run.mms[String(T)] : null;
      if (v) {
        const r = (1000 / v) / spec.pace; const tenu = `${fP(1000 / v)}/km tenus pour ${fP(spec.pace)}/km prévus`;
        if (r <= 0.975 && !((run.rpe ?? 0) >= 9)) { bien.push(`Répétitions plus rapides que la cible : ${tenu}.`); if (ratio >= 0.5) effet = dyn ? 'La prochaine séance du même type sera 1 % plus rapide.' : 'Tu es prêt pour des allures un peu plus rapides (plan dynamique).'; }
        else if (r >= 1.03) { derive.push(`Répétitions plus lentes que la cible : ${tenu}.`); if (ratio >= 0.5) effet = dyn ? 'La prochaine séance du même type aura une répétition de moins et des allures 1,5 % plus lentes.' : 'En plan dynamique, la prochaine séance du même type serait allégée.'; }
        else bien.push(`Répétitions dans l’allure : ${tenu}.`);
      }
    } else if (spec) bien.push('Séance faite. La montre n’a pas transmis le détail des répétitions.');
  }
  if ((run.rpe ?? 0) >= 9) { derive.push(`Notée très dure (${run.rpe}/10).`); if (k === 'Q' && dyn) effet = 'La prochaine séance du même type aura une répétition de moins et des allures 1,5 % plus lentes.'; }
  if (!bien.length && !derive.length) bien.push(`${km1(run.km)} km à ${fP(pace)}/km.`);
  const d = derive.join(' ');
  const conseil = /Trop rapide/.test(d) ? `Au prochain footing, reste entre ${fP(ctx.paces.E[0])} et ${fP(ctx.paces.E[1])}/km : regarde ta montre dès le premier kilomètre.`
    : /Cardio/.test(d) ? 'Ralentis jusqu’à pouvoir parler en phrases complètes : c’est le bon rythme pour l’endurance.'
    : /plus lentes/.test(d) ? 'Pars un peu moins vite sur la première répétition et vise des répétitions toutes égales.'
    : /répétition ou un retour au calme en plus|de plus\./.test(d) ? 'Tiens-toi à la séance prévue : le surplus ajoute de la fatigue que le plan n’avait pas prévue.'
    : /moins de la moitié|un peu court/.test(d) ? 'Si le temps manque, raccourcis l’échauffement et le retour au calme plutôt que le cœur de la séance.'
    : /très dure/.test(d) ? 'Dors et mange bien ces deux prochains jours ; si ça se répète, signale-le dans ton bilan.'
    : /plus rapides que la cible/.test(bien.join(' ')) ? 'Très bien : garde cette marge, sans chercher à aller encore plus vite.'
    : 'Séance réussie : continue comme ça.';
  return { titre: prevu.title, bien: bien.slice(0, 2), derive: derive.slice(0, 2), conseil, effet, ton: derive.length ? 'attention' : 'ok' };
}

/** Débrief d'une séance de vélo, de natation ou de randonnée : minutes faites comparées aux minutes prévues ce jour-là. */
export function debriefAutre(o: { sport: 'bike' | 'swim' | 'hike'; km: number; mov: number; hrAvg?: number | null }, prevu: { title: string; min: number } | null, hrMax?: number | null): Debrief {
  const min = Math.round(o.mov / 60); const nom = { bike: 'Vélo', swim: 'Natation', hike: 'Randonnée' }[o.sport];
  const dist = o.sport === 'swim' ? `${Math.round(o.km * 1000)} m` : `${km1(o.km)} km`;
  if (!prevu || !prevu.min) return { titre: nom, bien: [`${min} min, ${dist}.`], derive: [], conseil: o.sport === 'hike' ? 'Belle sortie : la randonnée compte comme de l’endurance douce.' : 'Séance hors plan : garde-la facile pour ne pas gêner les séances prévues.', effet: 'Comptée dans ta charge d’entraînement.', ton: 'neutre' };
  const r = min / prevu.min; const bien: string[] = [], derive: string[] = [];
  if (r < 0.5) derive.push(`${min} min sur ${prevu.min} prévues : moins de la moitié.`);
  else if (r > 1.2 && min - prevu.min >= 15) derive.push(`${min} min pour ${prevu.min} prévues : ${min - prevu.min} min de plus.`);
  else bien.push(`Durée respectée : ${min} min sur ${prevu.min}.`);
  if (hrMax && o.hrAvg && o.sport !== 'swim' && o.hrAvg > hrMax * 0.82 && /endurance|facile/i.test(prevu.title)) derive.push(`Cardio moyen à ${Math.round((o.hrAvg / hrMax) * 100)} % de ta FC max : haut pour de l’endurance.`);
  const d = derive.join(' ');
  return { titre: prevu.title, bien, derive, conseil: /de plus/.test(d) ? 'Tiens-toi à la durée prévue : le surplus ajoute de la fatigue que le plan n’avait pas prévue.' : /moitié/.test(d) ? 'Si le temps manque, garde au moins la partie principale de la séance.' : /Cardio/.test(d) ? 'Baisse l’intensité : en endurance, tu dois pouvoir parler.' : 'Séance réussie : continue comme ça.',
    effet: /de plus/.test(d) ? 'Le plan dynamique retire ce surplus des séances faciles des 4 prochains jours.' : /moitié/.test(d) ? 'Séance comptée comme manquée.' : 'Rien à changer : le plan continue comme prévu.', ton: derive.length ? 'attention' : 'ok' };
}
