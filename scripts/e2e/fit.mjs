// Encodeur FIT minimal (en-tête, définition « record », enregistrements, CRC) pour les tests.
const CRC_T = [0x0000, 0xCC01, 0xD801, 0x1400, 0xF001, 0x3C00, 0x2800, 0xE401, 0xA001, 0x6C00, 0x7800, 0xB401, 0x5000, 0x9C01, 0x8801, 0x4400];
export function fitCrc(bytes, crc = 0) {
  for (const b of bytes) { let t = CRC_T[crc & 0xF]; crc = (crc >> 4) & 0x0FFF; crc = crc ^ t ^ CRC_T[b & 0xF]; t = CRC_T[crc & 0xF]; crc = (crc >> 4) & 0x0FFF; crc = crc ^ t ^ CRC_T[(b >> 4) & 0xF]; }
  return crc;
}
/** samples : [{ t (s depuis 1989-12-31), dist (m), hr, speed (m/s), cad }] ; laps (facultatif) : [{ tt (s), d (m), hr }] ;
 *  session (facultatif) : { sport, debut (s depuis 1989-12-31), t (s), d (m), hr, asc (m) } */
export function encodeFit(samples, laps = null, session = null) {
  const fields = [[253, 4, 0x86], [5, 4, 0x86], [3, 1, 0x02], [6, 2, 0x84], [4, 1, 0x02]];
  const def = Buffer.alloc(6 + fields.length * 3); def[0] = 0x40; def[2] = 0; def.writeUInt16LE(20, 3); def[5] = fields.length;
  fields.forEach((f, i) => { def[6 + i * 3] = f[0]; def[7 + i * 3] = f[1]; def[8 + i * 3] = f[2]; });
  const recs = samples.map((s) => { const b = Buffer.alloc(13); b[0] = 0; b.writeUInt32LE(s.t, 1); b.writeUInt32LE(Math.round(s.dist * 100), 5); b[9] = s.hr ?? 0xFF; b.writeUInt16LE(Math.round((s.speed ?? 0) * 1000), 10); b[12] = s.cad ?? 0xFF; return b; });
  let lapBufs = [];
  if (laps && laps.length) {
    // message « lap » (19) : durée chronométrée (8, ms), distance (9, cm), cardio moyen (15)
    const lf = [[8, 4, 0x86], [9, 4, 0x86], [15, 1, 0x02]]; const ld = Buffer.alloc(6 + lf.length * 3); ld[0] = 0x41; ld.writeUInt16LE(19, 3); ld[5] = lf.length;
    lf.forEach((f, i) => { ld[6 + i * 3] = f[0]; ld[7 + i * 3] = f[1]; ld[8 + i * 3] = f[2]; });
    lapBufs = [ld, ...laps.map((l) => { const b = Buffer.alloc(10); b[0] = 1; b.writeUInt32LE(Math.round(l.tt * 1000), 1); b.writeUInt32LE(Math.round(l.d * 100), 5); b[9] = l.hr ?? 0xFF; return b; })];
  }
  let sesBufs = [];
  if (session) {
    // message « session » (18) : début (2), sport (5), durée (8, ms), distance (9, cm), cardio moyen (16), dénivelé (22)
    const sf = [[2, 4, 0x86], [5, 1, 0x00], [8, 4, 0x86], [9, 4, 0x86], [16, 1, 0x02], [22, 2, 0x84]]; const sd = Buffer.alloc(6 + sf.length * 3); sd[0] = 0x42; sd.writeUInt16LE(18, 3); sd[5] = sf.length;
    sf.forEach((f, i) => { sd[6 + i * 3] = f[0]; sd[7 + i * 3] = f[1]; sd[8 + i * 3] = f[2]; });
    const b = Buffer.alloc(17); b[0] = 2; b.writeUInt32LE(session.debut, 1); b[5] = session.sport; b.writeUInt32LE(Math.round(session.t * 1000), 6); b.writeUInt32LE(Math.round(session.d * 100), 10); b[14] = session.hr ?? 0xFF; b.writeUInt16LE(session.asc ?? 0xFFFF, 15);
    sesBufs = [sd, b];
  }
  const data = Buffer.concat([def, ...recs, ...lapBufs, ...sesBufs]);
  const h = Buffer.alloc(14); h[0] = 14; h[1] = 0x20; h.writeUInt16LE(2132, 2); h.writeUInt32LE(data.length, 4); h.write('.FIT', 8, 'ascii'); h.writeUInt16LE(fitCrc(h.subarray(0, 12)), 12);
  const body = Buffer.concat([h, data]); const crc = Buffer.alloc(2); crc.writeUInt16LE(fitCrc(body));
  return Buffer.concat([body, crc]);
}
/** Sortie simulée : échauffement, allure régulière avec dérive cardiaque, à partir d'une date de départ (ms). */
export function syntheticRun(startMs, km, paceS, seed = 1) {
  const FIT_EPOCH = Date.UTC(1989, 11, 31) / 1000; const n = Math.round(km * paceS); const out = []; let d = 0;
  for (let i = 0; i <= n; i++) {
    const v = 1000 / paceS * (i < 300 ? 0.85 + 0.15 * i / 300 : 1) * (1 + 0.03 * Math.sin((i + seed * 97) / 37));
    d += v; out.push({ t: Math.round(startMs / 1000 - FIT_EPOCH) + i, dist: d, hr: Math.round(118 + 32 * Math.min(1, i / 600) + 8 * i / n + 3 * Math.sin(i / 50)), speed: v, cad: 86 + (i % 3 === 0 ? 1 : 0) });
  }
  return out;
}
