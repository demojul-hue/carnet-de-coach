import test from 'node:test';
import assert from 'node:assert/strict';
import { workoutFit, crc16, nomFichier, type Etape } from '../src/core/fitwkt.ts';

// petit lecteur FIT générique : liste des messages { gm, champs: {n: valeur} }
function lire(b: Uint8Array) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); const hs = b[0]; const end = hs + dv.getUint32(4, true);
  const defs: Record<number, { gm: number; f: [number, number, number][] }> = {}; const msgs: { gm: number; v: Record<number, number | string> }[] = [];
  let p = hs;
  while (p < end) {
    const h = b[p++]; const local = h & 0x0F;
    if (h & 0x40) { p += 2; const gm = dv.getUint16(p, true); p += 2; const n = b[p++]; const f: [number, number, number][] = []; for (let i = 0; i < n; i++) { f.push([b[p], b[p + 1], b[p + 2]]); p += 3; } defs[local] = { gm, f }; }
    else { const d = defs[local]; const v: Record<number, number | string> = {}; for (const [num, size, t] of d.f) { v[num] = t === 0x07 ? new TextDecoder().decode(b.slice(p, p + size)).replace(/\0.*$/, '') : size === 1 ? b[p] : size === 2 ? dv.getUint16(p, true) : dv.getUint32(p, true); p += size; } msgs.push({ gm: d.gm, v }); }
  }
  return msgs;
}

test('FIT séance : en-tête, CRC et messages lisibles', () => {
  const steps: Etape[] = [
    { kind: 'warmup', label: 'Échauffement', distanceM: 2000, paceLow: 330, paceHigh: 360 },
    { kind: 'repeat', label: 'Seuil', reps: 4, steps: [{ kind: 'active', label: 'Seuil', durationS: 300, paceLow: 267, paceHigh: 273 }, { kind: 'recovery', label: 'Récupération', durationS: 60 }] },
    { kind: 'cooldown', label: 'Retour au calme', distanceM: 2000 },
  ];
  const f = workoutFit('Seuil 4 × 5 min', 'run', steps, Date.UTC(2026, 10, 1));
  assert.equal(String.fromCharCode(...f.slice(8, 12)), '.FIT');
  assert.equal(crc16(f, 0, 12), f[12] | (f[13] << 8), 'CRC de l’en-tête');
  assert.equal(crc16(f), 0, 'CRC du fichier (le calcul sur tout le fichier donne 0)');
  const m = lire(f);
  assert.equal(m[0].gm, 0); assert.equal(m[0].v[0], 5, 'fichier de type séance');
  assert.equal(m[1].gm, 26); assert.equal(m[1].v[8], 'Seuil 4 × 5 min'); assert.equal(m[1].v[6], 5); assert.equal(m[1].v[4], 1);
  const st = m.filter((x) => x.gm === 27);
  assert.equal(st.length, 5);
  assert.equal(st[0].v[1], 1); assert.equal(st[0].v[2], 200000, 'distance en cm'); assert.equal(st[0].v[7], 2, 'échauffement');
  assert.equal(st[1].v[2], 300000, 'durée en ms'); assert.equal(st[1].v[5], Math.round(1e6 / 273)); assert.equal(st[1].v[6], Math.round(1e6 / 267));
  assert.equal(st[3].v[1], 6, 'répéter'); assert.equal(st[3].v[2], 1, 'depuis l’étape 1'); assert.equal(st[3].v[4], 4, '4 fois');
});

test('FIT séance : nom de fichier sûr', () => {
  assert.equal(nomFichier('2026-11-03', 'Séance VO2max : 5 × 1000 m'), '2026-11-03-Seance-VO2max-5-1000-m.fit');
});

test('Archive zip : en-têtes et CRC', async () => {
  const { zipStore, crc32 } = await import('../src/core/fitwkt.ts');
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xCBF43926);
  const z = zipStore([{ name: 'a.txt', data: new TextEncoder().encode('bonjour') }]);
  assert.deepEqual([...z.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04]); assert.equal(new TextDecoder().decode(z.slice(30 + 5, 30 + 5 + 7)), 'bonjour');
});
