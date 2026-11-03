// Range un fichier PMTiles local comme une région téléchargeable (même format que build.mjs) : sert au parcours e2e,
// avec l'échantillon app/test/fixtures/sart-tilman.pmtiles.
// Usage : node scripts/cartes/local.mjs <fichier.pmtiles> <dossier cartes> <id> <nom> <minLon,minLat,maxLon,maxLat> [taille des morceaux]
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const [src, out, id, nom, bbox, part = String(24 * 1024 * 1024)] = process.argv.slice(2);
const buf = fs.readFileSync(src); const dir = path.join(out, id); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const parts = []; const P = +part;
for (let o = 0, n = 0; o < buf.length; o += P, n++) { const p = buf.subarray(o, o + P); fs.writeFileSync(path.join(dir, `${n}.bin`), p); parts.push({ n, taille: p.length, sha256: createHash('sha256').update(p).digest('hex') }); }
const f = path.join(out, 'index.json'); const index = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { donnees: '20261101', source: 'Protomaps basemap v4 · © OpenStreetMap (ODbL)', regions: [] };
index.regions = index.regions.filter((r) => r.id !== id).concat({ id, nom, bbox: bbox.split(',').map(Number), maxzoom: 15, taille: buf.length, sha256: createHash('sha256').update(buf).digest('hex'), parts });
fs.writeFileSync(f, JSON.stringify(index)); console.log(`${id} : ${parts.length} morceau(x)`);
