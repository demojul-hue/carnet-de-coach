// Fiabilité du cardio d'une sortie, lue seconde par seconde dans le fichier de la montre (demande de judo, 18 déc. 2026 :
// « filtrer lorsque les données cardiaques de la montre sont foireuses »). Module pur, testé dans app/test/cardiofiable.test.ts.
//
// Un capteur au poignet se trompe de façons connues ; chacune est cherchée, et une seule suffit pour écarter le cardio :
//  1. verrouillage sur la cadence : le capteur optique compte les pas au lieu des battements (FC ≈ nombre de pas par minute) ;
//  2. sauts brusques : 15 bpm ou plus en 2 s au plus, plus d'une fois toutes les 2 minutes ;
//  3. trous : plus de 10 % du temps en mouvement sans cardio ;
//  4. valeurs impossibles : au-dessus de la FC max + 3 pendant plus de 10 s.
// Avec une ceinture cardio (capteur externe ANT+ ou Bluetooth, ou intervalles RR dans le fichier), ces erreurs sont rares,
// mais les mêmes contrôles s'appliquent.
// Pour l'estimation du niveau (relation de Swain, core/niveaucombine.ts), seuls servent les blocs de 5 minutes réguliers après
// les 10 premières minutes : allure stable (variation < 7 % sur des tranches de 30 s), terrain plat (≤ 10 m de montée et
// ≤ 2 % de pente nette), cardio présent sur 90 % du bloc. Ces seuils sont des règles de terrain de Tempo.

export interface Flux { t: ArrayLike<number>; d: ArrayLike<number>; H: ArrayLike<number | null>; C?: ArrayLike<number | null>; AL?: ArrayLike<number | null> }
export interface Bloc { v: number; hr: number }
export interface QualiteCardio { ok: boolean; raisons: string[]; blocs: Bloc[] }

export const RAISONS: Record<string, string> = {
  absent: 'pas de cardio dans le fichier',
  court: 'sortie trop courte pour juger le cardio',
  cadence: 'cardio collé sur la cadence (capteur au poignet)',
  sauts: 'sauts brusques du cardio',
  trous: 'cardio absent par moments',
  max: 'cardio au-dessus de ta FC max',
};

export function qualiteCardio(f: Flux, hrMax: number | null): QualiteCardio {
  const n = f.t.length, raisons: string[] = [];
  let mov = 0, sansHr = 0, verrou = 0, avecCad = 0, sauts = 0, auDessus = 0;
  for (let i = 1; i < n; i++) {
    const dt = f.t[i] - f.t[i - 1]; if (!(dt > 0 && dt <= 10)) continue;
    const v = (f.d[i] - f.d[i - 1]) / dt; if (v < 1.5) continue; // à l'arrêt ou en marchant : pas jugé
    mov += dt; const h = f.H[i];
    if (h == null || h < 35) { sansHr += dt; continue; }
    const hp = f.H[i - 1]; if (hp != null && hp >= 35 && dt <= 2 && Math.abs(h - hp) >= 15) sauts++;
    if (hrMax && h > hrMax + 3) auDessus += dt;
    const c = f.C ? f.C[i] : null; // cadence en foulées par minute (FIT), les pas valent le double
    if (c && c >= 60 && c <= 130 && h >= 130) { avecCad += dt; if (Math.abs(h - 2 * c) <= 3) verrou += dt; }
  }
  if (mov < 900) return { ok: false, raisons: [mov - sansHr < 60 ? 'absent' : 'court'], blocs: [] };
  if (sansHr >= mov * 0.9) return { ok: false, raisons: ['absent'], blocs: [] };
  if (avecCad >= 120 && verrou > avecCad * 0.25) raisons.push('cadence');
  if (sauts > (mov / 60) / 2) raisons.push('sauts');
  if (sansHr > mov * 0.1) raisons.push('trous');
  if (auDessus > 10) raisons.push('max');
  if (raisons.length) return { ok: false, raisons, blocs: [] };
  return { ok: true, raisons, blocs: blocsReguliers(f) };
}

/** Blocs de 5 minutes réguliers et plats, après les 10 premières minutes (24 au plus). */
export function blocsReguliers(f: Flux): Bloc[] {
  const n = f.t.length, out: Bloc[] = []; if (n < 2) return out;
  const t0 = f.t[0], fin = f.t[n - 1] - t0; let i = 0;
  for (let a = 600; a + 300 <= fin && out.length < 24; a += 300) {
    while (i < n && f.t[i] - t0 < a) i++;
    let j = i, hrS = 0, hrT = 0, tot = 0, monte = 0, alt0: number | null = null, alt1: number | null = null, prevAlt: number | null = null;
    const tranches: number[] = []; let tr0 = i;
    for (; j < n && f.t[j] - t0 <= a + 300; j++) {
      if (j > i) {
        const dt = f.t[j] - f.t[j - 1]; if (dt > 0 && dt <= 10) { tot += dt; const h = f.H[j]; if (h != null && h >= 35) { hrS += h * dt; hrT += dt; } }
        if (f.t[j] - f.t[tr0] >= 30) { const dtt = f.t[j] - f.t[tr0]; tranches.push((f.d[j] - f.d[tr0]) / dtt); tr0 = j; }
      }
      const al = f.AL ? f.AL[j] : null;
      if (al != null) { if (alt0 == null) alt0 = al; alt1 = al; if (prevAlt != null && al - prevAlt >= 1) monte += al - prevAlt; prevAlt = al; }
    }
    const last = Math.min(j, n) - 1; if (last <= i) continue;
    const dur = f.t[last] - f.t[i], dist = f.d[last] - f.d[i]; if (dur < 280 || dist <= 0) continue;
    const v = dist / dur; if (v < 2) continue;
    if (hrT < tot * 0.9 || !hrT) continue;
    if (tranches.length < 6) continue;
    const m = tranches.reduce((s, x) => s + x, 0) / tranches.length, sd = Math.sqrt(tranches.reduce((s, x) => s + (x - m) ** 2, 0) / tranches.length);
    if (sd / m >= 0.07) continue;
    if (monte > 10 || (alt0 != null && alt1 != null && Math.abs(alt1 - alt0) / dist > 0.02)) continue;
    out.push({ v: Math.round(v * 100) / 100, hr: Math.round(hrS / hrT * 10) / 10 });
  }
  return out;
}
