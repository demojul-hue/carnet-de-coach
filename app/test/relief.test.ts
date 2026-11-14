import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeTerrarium, altitude, profil, denivele, ombrage, pixel, metresParPixel, Z_RELIEF } from '../src/core/relief.ts';

// colline synthétique : 1000 m au centre (50,58 N ; 5,58 E), pente douce ; tuile Terrarium encodée comme le serveur la sert
const C = pixel(5.58, 50.58, Z_RELIEF);
const haut = (X: number, Y: number) => 200 + 800 * Math.exp(-((X - C[0]) ** 2 + (Y - C[1]) ** 2) / (2 * 60 ** 2));
function tuileT(x: number, y: number) {
  const rgba = new Uint8Array(256 * 256 * 4);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const v = haut(x * 256 + i + 0.5, y * 256 + j + 0.5) + 32768; const k = (j * 256 + i) * 4; rgba[k] = Math.floor(v / 256); rgba[k + 1] = Math.floor(v) % 256; rgba[k + 2] = Math.round((v % 1) * 256) % 256; rgba[k + 3] = 255; }
  return decodeTerrarium(rgba);
}
const cache = new Map<string, Float32Array>();
const lire = (z: number, x: number, y: number) => { const k = `${z}/${x}/${y}`; if (!cache.has(k)) cache.set(k, tuileT(x, y)); return cache.get(k)!; };

test('Altitude : décodage Terrarium et interpolation', async () => {
  const a = await altitude(lire, 5.58, 50.58); assert.ok(a! > 990 && a! < 1001, String(a));
  assert.equal(await altitude(() => null, 5.58, 50.58), null);
});

test('Profil : montée puis descente, D+ ≈ D− ≈ 800 m ; bruit ignoré', async () => {
  const p = await profil(lire, [[5.50, 50.58], [5.66, 50.58]]);
  assert.ok(p); assert.ok(Math.abs(p!.dplus - 795) < 25 && Math.abs(p!.dmoins - 795) < 25, `D+ ${p!.dplus} D− ${p!.dmoins}`);
  assert.ok(p!.d[p!.d.length - 1] > 11000 && p!.d[p!.d.length - 1] < 11500);
  assert.deepEqual(denivele([100, 101, 100, 102, 101, 100]), { plus: 0, moins: 0 });
  assert.deepEqual(denivele([100, 110, 105, 120, null, 100]), { plus: 25, moins: 25 });
});

test('Ombrage : versant nord-ouest éclairé, sud-est à l’ombre, plat neutre', () => {
  const w = 3, h = 3; const pente = (f: (x: number, y: number) => number) => ombrage(Array.from({ length: 9 }, (_, i) => f(i % 3, Math.floor(i / 3))), w, h, 30)[4];
  const plat = pente(() => 100); const versOuest = pente((x) => 100 + x * 20); const versEst = pente((x) => 100 - x * 20);
  assert.ok(versOuest > plat && plat > versEst, `${versOuest} ${plat} ${versEst}`);
  assert.ok(Math.abs(metresParPixel(12, 0) - 38.2) < 0.1);
});

test('dénivelé d’un profil de relief : le bruit d’un versant raide et le creux d’un pont ne comptent pas', async () => {
  const { profilDe, denivele } = await import('../src/core/relief.ts');
  // sentier à flanc de versant, à peu près à plat (3600 m), un point tous les 30 m sur 6 km ;
  // le modèle de relief ajoute ± 20 m (marches de pixels sur une pente raide) et un pont fait plonger le profil de 60 m
  let g = 7; const bruit = () => { g = (g * 16807) % 2147483647; return (g / 2147483647 - 0.5) * 40; };
  const d: number[] = [], h: number[] = [];
  for (let i = 0; i <= 200; i++) { d.push(i * 30); h.push(3600 + bruit() - (i === 30 ? 60 : 0)); }
  const brut = denivele(h); assert.ok(brut.plus > 400, `brut : ${brut.plus}`); // ce que l'appli affichait
  const p = profilDe(d, h); assert.ok(p.dplus < 0.25 * brut.plus && p.dmoins < 0.25 * brut.moins, `lissé : +${p.dplus} −${p.dmoins}`);
  assert.ok(p.min > 3570, 'le creux du pont disparaît');
  // une vraie montée de 1000 m sur 5 km, même bruit : gardée à 5 % près
  const d2: number[] = [], h2: number[] = []; for (let i = 0; i <= 166; i++) { d2.push(i * 30); h2.push(3000 + (i * 30) / 5 + bruit() * 0.5); }
  const m = profilDe(d2, h2); assert.ok(Math.abs(m.dplus - 1000) < 50 && m.dmoins < 30, `montée : +${m.dplus} −${m.dmoins}`);
});
