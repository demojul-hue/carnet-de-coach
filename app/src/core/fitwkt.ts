// Fichier de séance structurée au format FIT (« workout »), pour les montres qui l'acceptent sans passer par un service :
// sur une Garmin, copier le fichier dans le dossier GARMIN/NewFiles de la montre branchée en USB ; la séance apparaît
// dans Entraînement › Entraînements. Module pur, testé dans app/test/fitwkt.test.ts.
// Format : protocole FIT 2.0 (profil public de Garmin) — messages file_id (0), workout (26) et workout_step (27).

export interface Etape { kind: 'warmup' | 'active' | 'recovery' | 'cooldown' | 'repeat'; label: string; durationS?: number; distanceM?: number; paceLow?: number; paceHigh?: number; reps?: number; steps?: Etape[] }
export type SportFit = 'run' | 'bike' | 'swim';

const CRC = [0x0000, 0xCC01, 0xD801, 0x1400, 0xF001, 0x3C00, 0x2800, 0xE401, 0xA001, 0x6C00, 0x7800, 0xB401, 0x5000, 0x9C01, 0x8801, 0x4400];
export function crc16(b: Uint8Array, from = 0, to = b.length) {
  let c = 0;
  for (let i = from; i < to; i++) { const x = b[i]; let t = CRC[c & 0xF]; c = (c >> 4) & 0x0FFF; c = c ^ t ^ CRC[x & 0xF]; t = CRC[c & 0xF]; c = (c >> 4) & 0x0FFF; c = c ^ t ^ CRC[(x >> 4) & 0xF]; }
  return c;
}
// types de base FIT : [code, taille]
const T = { enum: [0x00, 1], u8: [0x02, 1], u16: [0x84, 2], u32: [0x86, 4], u32z: [0x8C, 4] } as const;
type Champ = { n: number; t: keyof typeof T | 'str'; v: number | string; len?: number };

class W {
  out: number[] = [];
  u8(x: number) { this.out.push(x & 0xFF); }
  u16(x: number) { this.u8(x); this.u8(x >> 8); }
  u32(x: number) { this.u16(x & 0xFFFF); this.u16((x >>> 16) & 0xFFFF); }
  msg(local: number, gm: number, champs: Champ[]) {
    // définition puis donnée (une définition par message : simple et toujours valable)
    this.u8(0x40 | local); this.u8(0); this.u8(0); this.u16(gm); this.u8(champs.length);
    for (const c of champs) { if (c.t === 'str') { this.u8(c.n); this.u8(c.len!); this.u8(0x07); } else { this.u8(c.n); this.u8(T[c.t][1]); this.u8(T[c.t][0]); } }
    this.u8(local);
    for (const c of champs) {
      if (c.t === 'str') { const b = new TextEncoder().encode(String(c.v)).slice(0, c.len! - 1); for (let i = 0; i < c.len!; i++) this.u8(i < b.length ? b[i] : 0); }
      else if (T[c.t][1] === 1) this.u8(+c.v); else if (T[c.t][1] === 2) this.u16(+c.v); else this.u32(+c.v);
    }
  }
}
const SPORT: Record<SportFit, number> = { run: 1, bike: 2, swim: 5 };
const INT: Record<string, number> = { active: 0, recovery: 4, warmup: 2, cooldown: 3 };
const strLen = (s: string) => Math.min(48, Math.max(8, new TextEncoder().encode(s).length + 1));

/** Étapes à plat au format FIT (les répétitions deviennent « répéter depuis l'étape n »). */
export function aplatir(steps: Etape[]): Etape[] & { repeatFrom?: number }[] {
  const out: (Etape & { repeatFrom?: number })[] = [];
  for (const s of steps) {
    if (s.kind === 'repeat' && s.steps?.length) { const from = out.length; for (const c of s.steps) out.push(c); out.push({ kind: 'repeat', label: s.label, reps: s.reps || 1, repeatFrom: from }); }
    else if (s.kind !== 'repeat') out.push(s);
  }
  return out;
}

/** Séance FIT : nom (≤ 47 octets), sport et étapes. Allures en s/km. */
export function workoutFit(nom: string, sport: SportFit, steps: Etape[], quand = Date.now()): Uint8Array {
  const w = new W(); const plat = aplatir(steps) as (Etape & { repeatFrom?: number })[];
  const ts = Math.max(0, Math.round(quand / 1000) - 631065600);
  w.msg(0, 0, [{ n: 0, t: 'enum', v: 5 }, { n: 1, t: 'u16', v: 255 }, { n: 2, t: 'u16', v: 0 }, { n: 3, t: 'u32z', v: (ts % 0xFFFFFFF) + 1 }, { n: 4, t: 'u32', v: ts }]);
  const nm = nom.slice(0, 40);
  w.msg(1, 26, [{ n: 4, t: 'enum', v: SPORT[sport] }, { n: 6, t: 'u16', v: plat.length }, { n: 8, t: 'str', v: nm, len: strLen(nm) }]);
  plat.forEach((s, i) => {
    const lab = (s.label || '').slice(0, 30);
    const c: Champ[] = [{ n: 254, t: 'u16', v: i }, { n: 0, t: 'str', v: lab, len: strLen(lab) }];
    if (s.kind === 'repeat') { c.push({ n: 1, t: 'enum', v: 6 }, { n: 2, t: 'u32', v: s.repeatFrom ?? 0 }, { n: 3, t: 'enum', v: 2 }, { n: 4, t: 'u32', v: s.reps || 1 }); }
    else {
      if (s.durationS) c.push({ n: 1, t: 'enum', v: 0 }, { n: 2, t: 'u32', v: Math.round(s.durationS * 1000) });
      else if (s.distanceM) c.push({ n: 1, t: 'enum', v: 1 }, { n: 2, t: 'u32', v: Math.round(s.distanceM * 100) });
      else c.push({ n: 1, t: 'enum', v: 5 }, { n: 2, t: 'u32', v: 0 });
      // cible d'allure : vitesse en mm/s, de la plus lente à la plus rapide
      if (sport === 'run' && s.paceLow && s.paceHigh) { const lent = Math.max(s.paceLow, s.paceHigh), vite = Math.min(s.paceLow, s.paceHigh); c.push({ n: 3, t: 'enum', v: 0 }, { n: 4, t: 'u32', v: 0 }, { n: 5, t: 'u32', v: Math.round(1e6 / lent) }, { n: 6, t: 'u32', v: Math.round(1e6 / vite) }); }
      else c.push({ n: 3, t: 'enum', v: 2 });
      c.push({ n: 7, t: 'enum', v: INT[s.kind] ?? 0 });
    }
    w.msg(2, 27, c);
  });
  const data = w.out; const hdr = new Uint8Array(14);
  const dv = new DataView(hdr.buffer); hdr[0] = 14; hdr[1] = 0x20; dv.setUint16(2, 2132, true); dv.setUint32(4, data.length, true); hdr.set([0x2E, 0x46, 0x49, 0x54], 8);
  dv.setUint16(12, crc16(hdr, 0, 12), true);
  const f = new Uint8Array(14 + data.length + 2); f.set(hdr); f.set(data, 14);
  const c = crc16(f, 0, 14 + data.length); f[f.length - 2] = c & 0xFF; f[f.length - 1] = c >> 8;
  return f;
}

/** Nom de fichier sûr : date et titre. */
export const nomFichier = (date: string, titre: string) => `${date}-${titre.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'seance'}.fit`;

/* Archive .zip sans compression (méthode « stockée ») : plusieurs séances en un seul fichier à télécharger. */
let T32: Uint32Array | null = null;
export function crc32(b: Uint8Array) {
  if (!T32) { T32 = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T32[n] = c >>> 0; } }
  let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = T32[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0;
}
export function zipStore(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const parts: Uint8Array[] = []; const central: Uint8Array[] = []; let off = 0;
  const le = (n: number, size: number) => { const a = new Uint8Array(size); for (let i = 0; i < size; i++) a[i] = (n >>> (8 * i)) & 0xFF; return a; };
  const cat = (...xs: Uint8Array[]) => { const o = new Uint8Array(xs.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of xs) { o.set(x, p); p += x.length; } return o; };
  for (const f of files) {
    const nm = new TextEncoder().encode(f.name); const c = crc32(f.data);
    const head = cat(le(0x04034b50, 4), le(20, 2), le(0x0800, 2), le(0, 2), le(0, 2), le(0x21, 2), le(c, 4), le(f.data.length, 4), le(f.data.length, 4), le(nm.length, 2), le(0, 2), nm);
    central.push(cat(le(0x02014b50, 4), le(20, 2), le(20, 2), le(0x0800, 2), le(0, 2), le(0, 2), le(0x21, 2), le(c, 4), le(f.data.length, 4), le(f.data.length, 4), le(nm.length, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(off, 4), nm));
    parts.push(head, f.data); off += head.length + f.data.length;
  }
  const cd = cat(...central);
  return cat(...parts, cd, le(0x06054b50, 4), le(0, 2), le(0, 2), le(files.length, 2), le(files.length, 2), le(cd.length, 4), le(off, 4), le(0, 2));
}
