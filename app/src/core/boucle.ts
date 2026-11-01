// Boucles sur mesure : points de passage d'une boucle d'environ N km autour d'un départ, que le calculateur d'itinéraire
// (BRouter, sur les données OpenStreetMap) relie par les chemins réels. Module pur, testé dans app/test/boucle.test.ts.
// Forme : triangle équilatéral départ → A → B → départ, orienté selon `cap` ; les chemins réels allongent le trajet
// d'environ 30 % (facteur corrigé ensuite d'après la longueur obtenue). Estimation de Tempo, pas une règle publiée.
// Durée estimée : à pied, allure facile + 1 min pour 10 m de montée (règle de Naismith adaptée) ; randonnée 4,5 km/h
// + 1 h pour 600 m de montée ; vélo 20 km/h + 1 min pour 10 m de montée (règles de terrain).

const R = 6371; const rad = Math.PI / 180;
export function destination(lat: number, lon: number, cap: number, km: number): [number, number] {
  const d = km / R, b = cap * rad, p1 = lat * rad, l1 = lon * rad;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [Math.round((p2 / rad) * 1e5) / 1e5, Math.round((((l2 / rad + 540) % 360) - 180) * 1e5) / 1e5];
}
export function distanceKm(a: [number, number], b: [number, number]) {
  const dp = (b[0] - a[0]) * rad, dl = (b[1] - a[1]) * rad;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
/** Points de passage [lat, lon] : départ, A, B, départ. `facteur` = longueur réelle ÷ longueur à vol d'oiseau. */
export function pointsBoucle(lat: number, lon: number, km: number, cap: number, facteur = 1.3): [number, number][] {
  const cote = Math.max(0.3, km / (3 * facteur));
  return [[lat, lon], destination(lat, lon, cap, cote), destination(lat, lon, cap + 60, cote), [lat, lon]];
}
/** Cap de la n-ième proposition : on tourne de 137,5° à chaque fois (angle d'or) pour varier les directions. */
export const capDe = (n: number) => Math.round((n * 137.508) % 360);

/** Durée estimée (minutes) d'un parcours. paceE : allure facile en s/km pour la course. */
export function dureeEstimee(km: number, dplus: number | null, sport: 'run' | 'hike' | 'bike', paceE = 360): number {
  const d = Math.max(0, dplus || 0);
  if (sport === 'bike') return Math.round((km / 20) * 60 + d / 10);
  if (sport === 'hike') return Math.round((km / 4.5) * 60 + (d / 600) * 60);
  return Math.round((km * paceE) / 60 + d / 10);
}
export const fDuree = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`);

/** Fichier GPX d'une trace [lat, lon, alt?][]. */
export function gpxDe(nom: string, pts: number[][]): string {
  const esc = (s: string) => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Tempo" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>${esc(nom)}</name><copyright author="OpenStreetMap contributors"><license>https://opendatacommons.org/licenses/odbl/</license></copyright></metadata>\n<trk><name>${esc(nom)}</name><trkseg>\n${pts.map((p) => `<trkpt lat="${p[0].toFixed(6)}" lon="${p[1].toFixed(6)}">${p[2] != null ? `<ele>${Math.round(p[2])}</ele>` : ''}</trkpt>`).join('\n')}\n</trkseg></trk>\n</gpx>\n`;
}
