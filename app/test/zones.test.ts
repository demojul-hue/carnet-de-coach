import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PMTiles, FileSource, type Source } from 'pmtiles';
import { idsDe, plagesZone, fusionne, SourceLocale, autour, nbTuiles, tuile } from '../src/core/zones.ts';
import { voiesDe } from '../src/core/tuiles.ts';
import { graphe, itineraire } from '../src/core/routage.ts';

// l'échantillon de Sart-Tilman joue la carte du monde ; on compte les octets lus « sur le réseau »
const buf = fs.readFileSync(new URL('./fixtures/sart-tilman.pmtiles', import.meta.url));
const lus: [number, number][] = [];
const reseau: Source = { getKey: () => 'planete', getBytes: async (o, l) => { lus.push([o, l]); return { data: buf.buffer.slice(buf.byteOffset + o, buf.byteOffset + Math.min(o + l, buf.length)) }; } };

test('Géométrie : tuiles d’une zone, rectangle autour d’un point', () => {
  const b = autour(5.58, 50.578, 1); assert.ok(Math.abs((b[3] - b[1]) * 111.2 - 2) < 0.02);
  assert.deepEqual(tuile(0, 0, 1), [1, 1]); assert.equal(nbTuiles([5.57, 50.57, 5.59, 50.585], 0), 1);
  const ids = idsDe([5.57, 50.57, 5.59, 50.585], 15); assert.equal(ids.length, nbTuiles([5.57, 50.57, 5.59, 50.585], 15)); assert.ok(ids.every((x, i) => !i || x > ids[i - 1]));
  assert.deepEqual(fusionne([{ off: 100, len: 10 }, { off: 0, len: 50 }, { off: 60, len: 10 }, { off: 1e6, len: 5 }], 20), [{ off: 0, len: 70 }, { off: 100, len: 10 }, { off: 1e6, len: 5 }]);
});

test('Zone copiée : la carte et le routage lisent la zone comme l’archive complète, rien hors zone', async () => {
  const pm = new PMTiles(reseau); const h = await pm.getHeader();
  const zone: [number, number, number, number] = [5.565, 50.57, 5.595, 50.587];
  const p = await plagesZone(h, (o, l) => pm.cache.getDirectory(pm.source, o, l, h), idsDe(zone, h.maxZoom));
  assert.ok(p.n > 20 && p.tuiles.length >= p.n, `${p.n} tuiles, ${p.reps.length} répertoires`);
  const blocs = fusionne([{ off: 0, len: Math.min(16384, buf.length) }, ...p.reps, ...p.tuiles]);
  const total = blocs.reduce((s, b) => s + b.len, 0); assert.ok(total < buf.length, `${total} octets copiés sur ${buf.length}`);
  const copie = blocs.map((b) => { const d = buf.subarray(b.off, b.off + b.len); return { off: b.off, len: b.len, lire: async (a: number, z: number) => d.buffer.slice(d.byteOffset + a, d.byteOffset + z) }; });
  const local = new PMTiles(new SourceLocale('zone', copie));
  const ref = new PMTiles(new FileSource(new File([buf], 'x.pmtiles')));
  const [va, vb] = await Promise.all([voiesDe(local, zone), voiesDe(ref, zone)]);
  assert.equal(va.length, vb.length);
  const g = graphe(va, 'run'); assert.ok(itineraire(g, [5.57, 50.574], [5.59, 50.582]));
  // une tuile hors de la zone n'existe pas dans la copie (pas de plantage)
  assert.equal(await local.getZxy(15, ...tuile(5.556, 50.591, 15)).catch(() => 'absente'), 'absente');
});
