import test from 'node:test';
import assert from 'node:assert/strict';
import Pbf from 'pbf';
import { distance, azimut, destination, angle, horizon, vise, soleil, courseSoleil, tuilesRelief, tuilesSommets, sommetsDe, dedoublonne, echantillonneur, zoomPour, type LL, type Altitude } from '../src/core/panorama.ts';
import { pixel } from '../src/core/relief.ts';

const O: LL = [6.0, 46.0];
const proche = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} ≠ ${b} ± ${e}`);

test('géodésie : destination, distance et azimut se répondent', () => {
  for (const [az, d] of [[0, 1000], [90, 5000], [225, 42000], [359, 120000]]) {
    const p = destination(O, az, d); proche(distance(O, p), d, d * 1e-6 + 0.01, 'distance'); proche(azimut(O, p), az % 360, 0.01, 'azimut');
  }
});

test('angle : la Terre courbe cache le pied des montagnes lointaines (réfraction comprise)', () => {
  proche(angle(0, 1000, 10000), 5.68, 0.05);
  // un point au niveau de la mer à 50 km : sous l'horizontale de 50²/(2R)·(1−k) ≈ 171 m
  proche(angle(0, 0, 50000), -Math.atan2(171, 50000) * 180 / Math.PI, 0.01);
});

// colline gaussienne de 600 m à 5 km à l'est, plaine à 0 m ailleurs
const colline: LL = destination(O, 90, 5000);
const H: Altitude = (lon, lat) => 600 * Math.exp(-(distance([lon, lat], colline) ** 2) / (2 * 800 ** 2));

test('horizon : la colline monte à l’est, rien à l’ouest, plans de crêtes cohérents', () => {
  const hz = horizon(H, O, 1.7, 20000, 1);
  assert.equal(hz.n, 360);
  proche(hz.angles[90], angle(1.7, 600, 5000), 0.3, 'est');
  assert.ok(hz.angles[270] < 0.01, 'ouest');
  proche(hz.dist[90], 5000, 200);
  // premier plan (1,5 km) : la colline n'y est pas encore ; dernier plan = horizon complet
  assert.ok(hz.plans[0][90] < hz.angles[90] - 2);
  assert.equal(hz.plans[hz.plans.length - 1][90], hz.angles[90]);
});

test('sommets : celui derrière la colline est caché, celui devant est visible', () => {
  const devant = destination(O, 90, 2500), derriere = destination(O, 90, 12000), cote = destination(O, 0, 8000);
  const v = vise(H, O, 1.7, [{ nom: 'Devant', lon: devant[0], lat: devant[1], ele: null }, { nom: 'Derrière', lon: derriere[0], lat: derriere[1], ele: 700 }, { nom: 'Nord', lon: cote[0], lat: cote[1], ele: 300 }, { nom: 'Trop loin', lon: 9, lat: 46, ele: 4000 }], 20000);
  const p = Object.fromEntries(v.map((x) => [x.nom, x]));
  assert.equal(p['Trop loin'], undefined);
  assert.equal(p['Derrière'].visible, false);
  assert.equal(p['Nord'].visible, true);
  assert.equal(p['Devant'].visible, true);
  proche(p['Nord'].az, 0, 0.01); proche(p['Derrière'].d, 12000, 1);
  assert.equal(v[0].nom, 'Derrière'); // le plus haut d'abord
});

test('soleil : hauteur à midi aux solstices et aux équinoxes, lever à l’est', () => {
  proche(soleil(Date.UTC(2026, 5, 21, 12), 0, 0).el, 66.6, 0.6, 'équateur, solstice d’été');
  proche(soleil(Date.UTC(2026, 2, 20, 12), 0, 0).el, 88.3, 0.6, 'équateur, équinoxe (équation du temps : soleil pas tout à fait au méridien)');
  const paris = soleil(Date.UTC(2026, 11, 21, 11, 50), 48.85, 2.35); proche(paris.el, 17.7, 1, 'Paris, solstice d’hiver'); proche(paris.az, 180, 3);
  const c = courseSoleil(Date.UTC(2026, 2, 20), 46, 6); assert.ok(c.length > 30);
  proche(c[0].az, 90, 6, 'lever'); assert.ok(c.every((x) => x.el > -3));
});

test('tuiles : nombre raisonnable de tuiles d’altitude et de sommets', () => {
  const r = tuilesRelief(O, 60000); assert.ok(r.length > 10 && r.length < 80, String(r.length));
  assert.ok(r.some(([z]) => z === 12) && r.some(([z]) => z === 9));
  const s = tuilesSommets(O, 60000); assert.ok(s.length > 10 && s.length <= 160, String(s.length));
  assert.equal(zoomPour(1000), 12); assert.equal(zoomPour(10000), 10); assert.equal(zoomPour(80000), 9);
});

test('échantillonneur : lit une grille, se rabat sur un zoom plus grossier', () => {
  const [px, py] = pixel(O[0], O[1], 10); const k = `10/${Math.floor(px / 256)}/${Math.floor(py / 256)}`;
  const g = new Float32Array(256 * 256).fill(812);
  const h = echantillonneur(new Map([[k, g]]));
  assert.equal(h(O[0], O[1], 100), 812); // zoom 12 absent → zoom 10
  assert.equal(h(O[0], O[1], 50000), null); // zoom 9 absent, rien de plus grossier
});

/** Tuile vectorielle minimale (couche pois, un point) encodée à la main. */
function tuilePois(props: Record<string, string | number>, x: number, y: number): Uint8Array {
  const p = new Pbf(); const keys = Object.keys(props); const vals = Object.values(props);
  p.writeMessage(3, (_: unknown, q: Pbf) => {
    q.writeVarintField(15, 2); q.writeStringField(1, 'pois');
    q.writeMessage(2, (__: unknown, f: Pbf) => {
      f.writePackedVarint(2, keys.flatMap((_k, i) => [i, i])); f.writeVarintField(3, 1);
      const zz = (n: number) => (n << 1) ^ (n >> 31); f.writePackedVarint(4, [9, zz(x), zz(y)]);
    }, null);
    for (const k of keys) q.writeStringField(3, k);
    for (const v of vals) q.writeMessage(4, (___: unknown, w: Pbf) => { if (typeof v === 'string') w.writeStringField(1, v); else w.writeDoubleField(3, v); }, null);
    q.writeVarintField(5, 4096);
  }, null);
  return p.finish();
}
test('sommets lus dans une tuile Protomaps (nom, position, altitude)', () => {
  const t = tuilePois({ kind: 'peak', name: 'Dent Blanche', elevation: 4357 }, 2048, 2048);
  const s = sommetsDe(t, 10, 529, 360); assert.equal(s.length, 1);
  assert.equal(s[0].nom, 'Dent Blanche'); assert.equal(s[0].ele, 4357);
  const n = 1024; proche(s[0].lon, ((529.5 / n) * 360) - 180, 1e-6);
  assert.deepEqual(sommetsDe(tuilePois({ kind: 'cafe', name: 'Chez Jo' }, 10, 10), 10, 0, 0), []);
  assert.deepEqual(sommetsDe(new Uint8Array([1, 2, 3]), 1, 0, 0), []);
  assert.equal(dedoublonne([s[0], { ...s[0] }]).length, 1);
});

test('sommet arrondi : son épaule ne le cache pas', () => {
  const dome: LL = destination(O, 180, 2400);
  const Hd: Altitude = (lon, lat) => 150 + 300 * Math.exp(-(distance([lon, lat], dome) ** 2) / (2 * 1500 ** 2));
  const v = vise(Hd, O, 235, [{ nom: 'Dôme', lon: dome[0], lat: dome[1], ele: null }, { nom: 'Derrière', ...Object.fromEntries([['lon', destination(O, 180, 6600)[0]], ['lat', destination(O, 180, 6600)[1]]]), ele: 420 } as never], 20000);
  assert.equal(v.find((x) => x.nom === 'Dôme')?.visible, true);
  assert.equal(v.find((x) => x.nom === 'Derrière')?.visible, false);
});

test('orientation : où vise la caméra du téléphone', async () => {
  const { visee, hauteurVisee, lisseCap, vise1 } = await import('../src/core/panorama.ts');
  const v0 = visee(0, 90, 0); proche(v0.cap, 0, 1e-9); proche(v0.haut, 0, 1e-9); // debout, écran vers soi, haut du téléphone au nord
  proche(visee(90, 90, 0).cap, 270, 1e-9); // alpha tourne dans le sens inverse des aiguilles : on vise l'ouest
  proche(visee(300, 90, 0).cap, 60, 1e-9);
  proche(visee(0, 120, 0).haut, 30, 1e-9); // incliné vers le haut
  proche(visee(0, 60, 0).haut, -30, 1e-9);
  proche(visee(0, 90, 15).cap, 345, 1e-9); // debout, gamma tourne autour de l'axe vertical du téléphone : on vise 15° plus à gauche
  proche(hauteurVisee(120, 0), 30, 1e-9);
  proche(lisseCap(350, 10, 0.5), 0, 1e-9); proche(lisseCap(null, 42), 42, 0);
  const pk = (nom: string, az: number, visible = true) => ({ nom, az, visible, lon: 0, lat: 0, ele: 0, d: 1000, ang: 1, h: 1000 });
  assert.equal(vise1([pk('A', 10), pk('B', 355), pk('C', 2, false)], 0, 6)?.nom, 'B');
  assert.equal(vise1([pk('A', 10)], 0, 6), null);
  assert.equal(vise1([pk('C', 2, false)], 0, 6, true)?.nom, 'C');
});

test('orientation par quaternion (Android) : même visée que par les angles', async () => {
  const { visee, viseeQuat } = await import('../src/core/panorama.ts');
  // quaternion Z-X-Y (alpha, beta, gamma) comme dans la spec W3C
  const q = (a: number, b: number, g: number): [number, number, number, number] => {
    const r = Math.PI / 360; const ca = Math.cos(a * r), sa = Math.sin(a * r), cb = Math.cos(b * r), sb = Math.sin(b * r), cg = Math.cos(g * r), sg = Math.sin(g * r);
    // qz(a) * qx(b) * qy(g)
    const m = (p: number[], s: number[]) => [p[3] * s[0] + p[0] * s[3] + p[1] * s[2] - p[2] * s[1], p[3] * s[1] - p[0] * s[2] + p[1] * s[3] + p[2] * s[0], p[3] * s[2] + p[0] * s[1] - p[1] * s[0] + p[2] * s[3], p[3] * s[3] - p[0] * s[0] - p[1] * s[1] - p[2] * s[2]];
    return m(m([0, 0, sa, ca], [sb, 0, 0, cb]), [0, sg, 0, cg]) as [number, number, number, number];
  };
  for (const [a, b, g] of [[0, 90, 0], [90, 90, 0], [300, 100, 10], [45, 70, -20]]) {
    const v1 = visee(a, b, g), v2 = viseeQuat(q(a, b, g));
    proche(((v2.cap - v1.cap + 540) % 360) - 180, 0, 1e-6, `cap ${a},${b},${g}`); proche(v2.haut, v1.haut, 1e-6, `haut ${a},${b},${g}`);
  }
});

test('échelle verticale : les très hauts sommets proches tiennent dans l’écran', async () => {
  const { echelleVerticale } = await import('../src/core/panorama.ts');
  const plat = echelleVerticale(-0.5, 2, 9, 600); proche(plat.pxv, 9 * 1.7, 1e-9); // relief bas : exagération 1,7
  const himalaya = echelleVerticale(-3, 35, 9, 600); // face nord à 35° au-dessus de soi
  assert.ok(himalaya.pxv < 9 * 1.7 && himalaya.base - 35 * himalaya.pxv >= 46 - 1e-9 && himalaya.base + 3 * himalaya.pxv <= 600 - 14 + 1e-9);
});
