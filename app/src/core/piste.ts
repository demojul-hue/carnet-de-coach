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

/* ------------------------------------------------------------------ demi-fond : 800 m, 1500 m, 3000 m
   Ces courses se jouent au-dessus de la VO2max : une part importante de l'énergie vient de la filière anaérobie, et la
   vitesse maximale compte (réserve de vitesse anaérobie, Sandford 2019). Les séances spécifiques se font à l'allure de
   course ou un peu plus vite, en répétitions courtes avec beaucoup de récupération, et le volume reste modéré
   (Billat 2001 ; pratique des entraîneurs de demi-fond). Les allures viennent du temps visé, bornées par le niveau. */
const clampPace = (p: number, fast: number, slow: number) => Math.min(slow, Math.max(fast, p));
const series = (n: number, d: number, pace: number, rec: string) => `${n} × ${d} m à ${fP(pace)}/km (${d === 400 ? '1 tour' : d < 400 ? fP(pace * d / 1000) + ' la répétition' : tours(d) + ', ' + tour(pace) + ' au tour'}), récup. ${rec}`;

/** 800 m : allure de course en séries courtes, puis tolérance lactique (300 m) en fin de préparation. */
export function allure800(c: PisteCtx): SeancePiste {
  const pace = clampPace(c.goalPace, c.pc.R * 0.82, c.pc.R * 0.97);
  if (c.prog < 0.5) {
    const n = c.red < 1 ? 2 : 3;
    return { k: 'Q', title: 'Allure 800 m sur piste', piste: true, z: 'Z5+', km: c.wu + 2 * n * 0.4,
      det: `${debut(c)}2 séries de ${series(n, 200, pace, '200 m de marche, 6 min entre les séries')}` };
  }
  const n = c.red < 1 ? 2 : 3;
  return { k: 'Q', title: 'Tolérance lactique sur piste', piste: true, z: 'Z5+', km: c.wu + n * 0.6,
    det: `${debut(c)}${series(n, 300, pace, '6 à 8 min de marche et trot')}` };
}
/** 1500 m : 400 m à l'allure de course, puis 600-400-300 plus vite en fin de préparation. */
export function allure1500(c: PisteCtx): SeancePiste {
  const pace = clampPace(c.goalPace, c.pc.R * 0.92, c.pc.I * 0.98);
  if (c.prog < 0.6) {
    const n = Math.round((c.prog < 0.3 ? 5 : 6) * (c.red < 1 ? 0.7 : 1));
    return { k: 'Q', title: 'Allure 1500 m sur piste', piste: true, z: 'Z5+', km: c.wu + n * 0.8,
      det: `${debut(c)}${series(n, 400, pace, '400 m de trot (2 à 3 min)')}` };
  }
  return { k: 'Q', title: 'Allure 1500 m sur piste', piste: true, z: 'Z5+', km: c.wu + 2.6,
    det: `${debut(c)}600-400-300 m à ${fP(pace)}/km puis plus vite (${fP(pace * 0.6)}, ${fP(pace * 0.4 * 0.98)}, ${fP(pace * 0.3 * 0.96)}), récup. 4 min de marche et trot` };
}
/** 3000 m : 800 m puis 1000 m à l'allure de course. */
export function allure3000(c: PisteCtx): SeancePiste {
  const pace = clampPace(c.goalPace, c.pc.R * 0.97, c.pc.I);
  const d = c.prog < 0.5 ? 800 : 1000;
  const n = Math.max(3, Math.round(((d === 800 ? 5 : 4) * (c.red < 1 ? 0.7 : 1))));
  return { k: 'Q', title: 'Allure 3000 m sur piste', piste: true, z: 'Z5', km: c.wu + n * (d / 1000 + 0.4),
    det: `${debut(c)}${series(n, d, pace, '400 m de trot')}` };
}
/** Vitesse pure : 150 m très vite, récupération complète (vitesse maximale, réserve anaérobie). */
export function sprint(c: PisteCtx): SeancePiste {
  const n = c.red < 1 ? 5 : 8;
  return { k: 'Q', title: 'Vitesse pure sur piste', piste: true, z: 'Z5+', km: c.wu + n * 0.3,
    det: `${debut(c)}${n} × 150 m très vite mais relâché (environ ${fP(c.pc.R * 0.85 * 0.15)}), récup. complète en marchant (2 à 3 min)` };
}

/* ------------------------------------------------------------------ sans piste
   Même séance, même allure, sur route ou chemin plat : les répétitions longues (600 m et plus) restent en mètres,
   mesurées par la montre (tour automatique ou étape de séance) ; les courtes (400 m et moins) passent au temps, parce
   que le GPS se trompe de plusieurs dizaines de mètres sur si court ; les récupérations en tours passent en minutes. */
export interface SeanceRoute { k: 'Q'; title: string; det: string; km: number; z: string; route: true }
const pas = (p: string) => { const m = /^(\d+):(\d{2})$/.exec(p); return m ? +m[1] * 60 + +m[2] : null; };
export function sansPiste(s: SeancePiste): SeanceRoute {
  let det = s.det
    .replace(/ \((?:\d+(?:,\d+)? tours?|1 tour)(?:, [\d:]+ au tour)?\)/g, '')
    .replace(/ \([\d:]+ la répétition\)/g, '')
    .replace(/ \([\d:]+ au tour\)/g, '')
    .replace(/(\d+) × (\d+) m à ([\d:]+)\/km/g, (all, n, d, p) => {
      const sec = pas(p); if (!sec || +d > 400) return `${all} (au GPS, sur un tronçon plat)`;
      return `${n} × ${Math.round((+d / 1000) * sec)} s à ${p}/km (≈ ${d} m, au temps)`;
    })
    .replace(/(\d+) × (\d+) m très vite/g, (_, n, d) => `${n} × ${Math.round(+d / 7)} s très vite`)
    .replace(/récup\. 400 m de trot(?! \()/g, 'récup. 2 min de trot').replace(/récup\. 200 m de trot/g, 'récup. 1 min de trot')
    .replace(/récup\. 200 m de marche/g, 'récup. 1 min 30 de marche').replace(/récup\. 400 m de trot \(2 à 3 min\)/g, 'récup. 2 à 3 min de trot')
    .replace(/200 m de trot entre/g, '1 min de trot entre')
    .replace(/pyramide 400-800-1200-800-400 m/g, 'pyramide 400-800-1200-800-400 m au GPS')
    .replace(/sur piste/g, 'sur route');
  if (/^600-400-300 m/.test(det.replace(/^.*?, /, ''))) det = det.replace('600-400-300 m', '600-400-300 m au GPS');
  return { k: 'Q', title: s.title.replace(' sur piste', ' sur route'), det, km: s.km, z: s.z, route: true };
}
