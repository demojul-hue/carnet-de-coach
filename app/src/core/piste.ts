// Séances de piste : des répétitions en mètres et en tours de 400 m, avec le temps au tour et la récupération en tours,
// pour aller les faire sur une piste sans calculer. Les allures viennent de l'indice de niveau (Daniels) ; la distance des
// répétitions (800, 1000 ou 1200 m pour la VO2max, 200 ou 400 m pour la vitesse) suit la préparation.
// Module pur, testé ; le texte garde « n × d m à m:ss/km » pour que le plan dynamique le relise (core/adapt.ts).
// (core/util lit le document à son chargement : ce module pur garde son propre formateur d'allure)
const fP = (s: number) => { const m = Math.floor(s / 60); const r = Math.round(s - m * 60); return r === 60 ? `${m + 1}:00` : `${m}:${String(r).padStart(2, '0')}`; };

export interface PisteCtx {
  /** échauffement et retour au calme, en km */ wu: number;
  /** allures en s/km : seuil, VO2max, vitesse */ pc: { T: number; I: number; R: number };
  /** kilomètres de la semaine */ Wk: number;
  /** avancée dans le bloc spécifique, de 0 à 1 */ prog: number;
  /** 1, ou 0,6 en semaine allégée */ red: number;
  /** allure de la course visée, s/km */ goalPace: number;
  /** numéro de la semaine, pour varier les séances */ k: number;
}
export interface SeancePiste { k: 'Q'; title: string; det: string; km: number; z: string; piste: true }

const fm = (x: number) => String(Math.round(x * 10) / 10).replace('.', ',');
export const tours = (m: number) => (m === 400 ? '1 tour' : `${fm(m / 400)} tours`);
const tour = (pace: number) => fP(pace * 0.4);
const debut = (c: PisteCtx) => `${fm(c.wu)} km d’éch./retour au calme, `;

export function vo2(c: PisteCtx): SeancePiste {
  const rd = c.prog < 0.34 ? 800 : c.prog < 0.67 ? 1000 : 1200;
  const work = Math.max(3, Math.min(c.Wk * 0.08, 8)) * c.red;
  const reps = Math.max(3, Math.round((work * 1000) / rd));
  return { k: 'Q', title: 'VO2max sur piste', piste: true, z: 'Z5', km: c.wu + reps * (rd / 1000 + 0.4),
    det: `${debut(c)}${reps} × ${rd} m à ${fP(c.pc.I)}/km (${tours(rd)}, ${tour(c.pc.I)} au tour), récup. 400 m de trot` };
}

export function pyramide(c: PisteCtx): SeancePiste {
  return { k: 'Q', title: 'Pyramide VO2max sur piste', piste: true, z: 'Z5', km: c.wu + 3.6 + 0.8,
    det: `${debut(c)}pyramide 400-800-1200-800-400 m à ${fP(c.pc.I)}/km (${tour(c.pc.I)} au tour), récup. 200 m de trot entre les fractions` };
}

export function vitesse(c: PisteCtx): SeancePiste {
  const work = Math.max(1.6, Math.min(c.Wk * 0.05, 5)) * c.red;
  if (c.k % 2 === 0) {
    const reps = Math.min(16, Math.max(8, Math.round(work / 0.2)));
    return { k: 'Q', title: 'Vitesse sur piste', piste: true, z: 'Z5+', km: c.wu + reps * 0.4,
      det: `${debut(c)}${reps} × 200 m à ${fP(c.pc.R)}/km (${fP(c.pc.R * 0.2)} la répétition), récup. 200 m de marche` };
  }
  const reps = Math.min(10, Math.max(6, Math.round(work / 0.4)));
  return { k: 'Q', title: 'Vitesse sur piste', piste: true, z: 'Z5+', km: c.wu + reps * 0.8,
    det: `${debut(c)}${reps} × 400 m à ${fP(c.pc.R)}/km (1 tour, ${tour(c.pc.R)} au tour), récup. 400 m de trot` };
}

/** `m` : durée visée d'une répétition, en minutes (la séance au seuil sur route est écrite en minutes). */
export function seuil(c: PisteCtx, m: number): SeancePiste {
  const rm = Math.round((m || 6) + c.prog * 4);
  const rd = rm >= 9 ? 2000 : 1000;
  const work = Math.max(3, Math.min(c.Wk * 0.1, 15)) * c.red;
  const reps = Math.max(2, Math.round((work * 1000) / rd));
  return { k: 'Q', title: 'Seuil sur piste', piste: true, z: 'Z4', km: c.wu + reps * (rd / 1000 + 0.2),
    det: `${debut(c)}${reps} × ${rd} m à ${fP(c.pc.T)}/km (${tours(rd)}, ${tour(c.pc.T)} au tour), récup. 1 min de trot` };
}

export function allure5(c: PisteCtx): SeancePiste {
  const pace = Math.max(c.goalPace, c.pc.I * 0.99);
  const reps = Math.max(3, Math.round(Math.min(c.Wk * 0.08, 5) * c.red));
  return { k: 'Q', title: 'Allure 5 km sur piste', piste: true, z: 'Z5', km: c.wu + reps * 1.4,
    det: `${debut(c)}${reps} × 1000 m à ${fP(pace)}/km (2,5 tours, ${tour(pace)} au tour), récup. 2 min de trot` };
}

export function allure10(c: PisteCtx): SeancePiste {
  const pace = Math.max(c.goalPace, c.pc.I * 1.02);
  const reps = Math.max(3, Math.round((Math.min(c.Wk * 0.1, 6) * c.red) / 2));
  return { k: 'Q', title: 'Allure 10 km sur piste', piste: true, z: 'Z4–Z5', km: c.wu + reps * 2.3,
    det: `${debut(c)}${reps} × 2000 m à ${fP(pace)}/km (5 tours, ${tour(pace)} au tour), récup. 90 s de trot` };
}
