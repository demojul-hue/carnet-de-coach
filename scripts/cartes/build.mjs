// Cartes hors ligne : découpe des régions (regions.json) dans la dernière carte du monde de Protomaps (données OpenStreetMap,
// licence ODbL, attribution obligatoire), puis morceaux de 24 Mio servis comme fichiers de l'appli (limite Cloudflare : 25 Mio
// par fichier). Lancé par .github/workflows/worker.yml avant le déploiement ; jamais dans les tests (téléchargement).
// Usage : node scripts/cartes/build.mjs <dossier de sortie> [id de région…]
//   → <sortie>/index.json (régions, tailles, empreintes, date des données) et <sortie>/<id>/<n>.bin
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const OUT = process.argv[2] || 'dist/app/cartes'; const SEULES = process.argv.slice(3);
const REGIONS = JSON.parse(fs.readFileSync(new URL('./regions.json', import.meta.url), 'utf8')).filter((r) => !SEULES.length || SEULES.includes(r.id));
const PART = 24 * 1024 * 1024; const UA = 'Tempo-cartes (https://github.com/demojul-hue/carnet-de-coach)';

async function derniere() {
  for (let i = 0; i < 14; i++) {
    const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10).replace(/-/g, '');
    const u = `https://build.protomaps.com/${d}.pmtiles`;
    const r = await fetch(u, { method: 'HEAD', headers: { 'User-Agent': UA } }).catch(() => null);
    if (r && r.ok) return { u, d };
  }
  throw new Error('aucune carte Protomaps des 14 derniers jours');
}
async function cli() {
  const bin = path.resolve('.pmtiles-cli/pmtiles'); if (fs.existsSync(bin)) return bin;
  const rel = await (await fetch('https://api.github.com/repos/protomaps/go-pmtiles/releases/latest', { headers: { 'User-Agent': UA } })).json();
  const a = rel.assets.find((x) => /Linux_x86_64\.tar\.gz$/.test(x.name)); if (!a) throw new Error('outil pmtiles introuvable');
  fs.mkdirSync('.pmtiles-cli', { recursive: true });
  execFileSync('bash', ['-c', `curl -fsSL "${a.browser_download_url}" | tar -xz -C .pmtiles-cli pmtiles`], { stdio: 'inherit' }); console.log('outil', rel.tag_name); return bin;
}

const { u, d } = await derniere(); const bin = await cli(); console.log('carte source', u);
fs.mkdirSync(OUT, { recursive: true }); const index = { donnees: d, source: 'Protomaps basemap v4 · © OpenStreetMap (ODbL)', regions: [] };
for (const R of REGIONS) {
  const f = path.join(OUT, `${R.id}.pmtiles`);
  execFileSync(bin, ['extract', u, f, `--bbox=${R.bbox.join(',')}`, `--maxzoom=${R.maxzoom}`, '--download-threads=8'], { stdio: 'inherit' });
  const buf = fs.readFileSync(f); fs.rmSync(f); const dir = path.join(OUT, R.id); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
  const parts = [];
  for (let o = 0, n = 0; o < buf.length; o += PART, n++) { const p = buf.subarray(o, o + PART); fs.writeFileSync(path.join(dir, `${n}.bin`), p); parts.push({ n, taille: p.length, sha256: createHash('sha256').update(p).digest('hex') }); }
  index.regions.push({ ...R, taille: buf.length, sha256: createHash('sha256').update(buf).digest('hex'), parts });
  console.log(`${R.id} : ${(buf.length / 1e6).toFixed(1)} Mo, ${parts.length} morceau(x)`);
}
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index));
