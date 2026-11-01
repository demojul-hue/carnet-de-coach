// Répétitions d'une séance de fractionné, retrouvées dans le fichier de la montre. Module pur, testé dans app/test/reps.test.ts.
//  1. D'après les tours (laps) quand la montre les a enregistrés : on sépare les tours rapides des tours lents en deux
//     groupes de vitesse ; il faut au moins 3 tours rapides, 25 % plus rapides que les lents, entre des tours lents.
//     Un découpage automatique au kilomètre (tous les tours à la même vitesse) ne donne donc pas de répétitions.
//  2. Sinon d'après la vitesse seconde par seconde (lissée sur 10 s ; pas sur un enregistrement espacé ni, voir fit.ts, sur un
//     parcours vallonné où les côtes et les descentes font varier la vitesse) : passages de plus de 20 s au-dessus du seuil qui
//     sépare les deux groupes de vitesse (les répétitions et les récupérations).
// Le cardio n'a pas le temps de monter sur des répétitions courtes : le coach juge alors les répétitions à l'allure.

export interface Rep { d: number; t: number; v: number; hr: number | null }
export interface Reps { reps: Rep[]; recs: number[]; source: 'tours' | 'vitesse' }
export interface Lap { t: number; d: number; hr?: number | null; /** début du tour, en secondes depuis le départ */ t0?: number }

/** Deux groupes de vitesse (k-moyennes à 1 dimension) : seuil entre les deux et moyennes. */
function deuxGroupes(v: number[], w?: number[]) {
  const s = [...v].sort((a, b) => a - b); let lo = s[Math.floor(s.length * 0.2)], hi = s[Math.floor(s.length * 0.9)];
  for (let it = 0; it < 20; it++) {
    const thr = (lo + hi) / 2; let a = 0, wa = 0, b = 0, wb = 0;
    v.forEach((x, i) => { const p = w ? w[i] : 1; if (x < thr) { a += x * p; wa += p; } else { b += x * p; wb += p; } });
    if (!wa || !wb) break; lo = a / wa; hi = b / wb;
  }
  return { thr: (lo + hi) / 2, lent: lo, vite: hi };
}

export function repsDeTours(laps: Lap[]): Reps | null {
  const L = laps.filter((l) => l.t > 5 && l.d > 10);
  if (L.length < 6) return null;
  const v = L.map((l) => l.d / l.t); const g = deuxGroupes(v, L.map((l) => l.t));
  if (g.vite < g.lent * 1.25) return null;
  const vite = L.map((l, i) => v[i] >= g.thr && l.t >= 15);
  const reps: Rep[] = [], recs: number[] = []; let rec = 0, vu = false;
  L.forEach((l, i) => { if (vite[i]) { if (vu && rec) recs.push(Math.round(rec)); reps.push({ d: Math.round(l.d), t: Math.round(l.t * 10) / 10, v: l.d / l.t, hr: l.hr ?? null }); rec = 0; vu = true; } else if (vu) rec += l.t; });
  return reps.length >= 3 ? { reps, recs, source: 'tours' } : null;
}

/** t en secondes depuis le départ, d en mètres cumulés, h en bpm (ou null). */
export function repsDuFlux(t: ArrayLike<number>, d: ArrayLike<number>, h: ArrayLike<number | null>): Reps | null {
  const n = t.length; if (n < 120) return null;
  // enregistrement espacé (« smart recording », un point toutes les 5 à 10 s) : trop peu précis pour découper des répétitions
  const pas: number[] = []; for (let i = 1; i < n; i += Math.max(1, Math.floor(n / 400))) pas.push(t[i] - t[i - 1]); pas.sort((a, b) => a - b); if (pas[pas.length >> 1] > 3) return null;
  // vitesse lissée sur 10 s, échantillonnée à chaque point
  const v = new Float64Array(n); let j = 0;
  for (let i = 0; i < n; i++) { while (j < i && t[i] - t[j] > 10) j++; const dt = t[i] - t[j]; v[i] = dt > 0 ? (d[i] - d[j]) / dt : 0; }
  const mv: number[] = [], w: number[] = [];
  for (let i = 1; i < n; i++) { const dt = t[i] - t[i - 1]; if (dt > 0 && dt <= 10 && v[i] > 1) { mv.push(v[i]); w.push(dt); } }
  if (mv.length < 100) return null;
  const g = deuxGroupes(mv, w); if (g.vite < g.lent * 1.3) return null;
  // passages au-dessus du seuil, trous de moins de 8 s fusionnés, 20 s au minimum
  const seg: [number, number][] = []; let s0 = -1, last = -1;
  for (let i = 0; i < n; i++) {
    if (v[i] >= g.thr) { if (s0 < 0) s0 = i; last = i; }
    else if (s0 >= 0 && t[i] - t[last] > 8) { seg.push([s0, last]); s0 = -1; }
  }
  if (s0 >= 0) seg.push([s0, last]);
  // la vitesse lissée retarde de quelques secondes : début du passage décalé de 5 s
  const reps: Rep[] = [], recs: number[] = []; let fin = -1;
  for (const [a0, b] of seg) {
    let a = a0; while (a < b && t[a] - t[a0] < 5) a++;
    const dur = t[b] - t[a]; if (dur < 20) continue; const dist = d[b] - d[a];
    let hr: number | null = null; for (let i = a; i <= b; i++) { const x = h[i]; if (x != null && (hr == null || x > hr)) hr = x; }
    if (fin >= 0) recs.push(Math.round(t[a] - fin));
    reps.push({ d: Math.round(dist), t: Math.round(dur), v: dist / dur, hr }); fin = t[b];
  }
  return reps.length >= 3 ? { reps, recs, source: 'vitesse' } : null;
}
