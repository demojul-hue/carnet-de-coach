#!/usr/bin/env node
// Construit l'appli Tempo V2 (PWA servie par le serveur Cloudflare) dans dist/app :
//   - les écrans : fichiers de app/web (prototype V2 validé, plein écran) ;
//   - donnees.js : pont vers les vraies données (app/src/main-v2.ts, assemblé par Vite) ;
//   - app/static : manifeste, icônes, bibliothèques, service worker (versionné).
// Usage : node scripts/build.mjs
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist'), APP = join(DIST, 'app');
const rd = (p) => readFileSync(join(ROOT, p), 'utf8');

async function bundle(entry, name = 'TempoDonnees', plugins = []) {
  const res = await build({
    configFile: false, logLevel: 'warn', root: ROOT, plugins,
    build: { write: false, minify: false, target: 'es2020', emptyOutDir: false, copyPublicDir: false,
      lib: { entry: join(ROOT, entry), formats: ['iife'], name, fileName: () => 'out.js' } },
  });
  return (Array.isArray(res) ? res[0] : res).output.find((o) => o.type === 'chunk').code;
}

let version = 'dev';
try { version = execSync('git rev-parse --short HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { /* hors git */ }
const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');

const donnees = await bundle('app/src/main-v2.ts');
rmSync(DIST, { recursive: true, force: true });
mkdirSync(APP, { recursive: true });
cpSync(join(ROOT, 'app/web'), APP, { recursive: true });
cpSync(join(ROOT, 'app/static'), APP, { recursive: true });
writeFileSync(join(APP, 'donnees.js'), donnees);
// moteur de plan : une seule source, app/src/core/engine.ts (testée), servie aux écrans comme window.TempoEngine
writeFileSync(join(APP, 'engine.js'), await bundle('app/src/core/engine.ts', 'TempoEngine'));
// renforcement et mobilité : core/strength.ts (testé), servi comme window.TempoRenfoCore (avant : copie figée dans app/web)
writeFileSync(join(APP, 'renfo-core.js'), await bundle('app/src/core/strength.ts', 'TempoRenfoCore'));
// dictionnaires de traduction (clé = phrase française masquée), lus par app/src/v2/langue.ts
const I18N = { en: JSON.parse(rd('i18n/en.json')), pt: JSON.parse(rd('i18n/pt.json')) };
writeFileSync(join(APP, 'i18n.js'), 'window.TEMPO_I18N=' + JSON.stringify(I18N).replace(/<\//g, '<\\/') + ';');
let html = rd('app/web/index.html').replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta name="tempo-version" content="${version}-${stamp}">`);
writeFileSync(join(APP, 'index.html'), html);
// ancienne interface (bouton de Moi, le temps de la bêta) : page classique.html à la racine, fichiers dans classique/.
// app/classique ne garde que les écrans qui ont changé ; le reste, le moteur et les données sont ceux de la bêta.
const CLA = join(ROOT, 'app/classique');
cpSync(CLA, join(APP, 'classique'), { recursive: true });
rmSync(join(APP, 'classique/index.html'));
const ancien = { name: 'ecrans-classique', enforce: 'pre', resolveId: (id) => (id === './ecrans' ? join(ROOT, 'app/src/v2/ecrans-classique.ts') : null) };
writeFileSync(join(APP, 'classique/donnees.js'), await bundle('app/src/main-v2.ts', 'TempoDonnees', [ancien]));
const dansClassique = (f) => f === 'donnees.js' || existsSync(join(CLA, f));
writeFileSync(join(APP, 'classique.html'), rd('app/classique/index.html')
  .replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta name="tempo-version" content="${version}-${stamp}-classique">`)
  .replace(/((?:href|src)=")([\w./-]+\.(?:css|js))"/g, (m, a, f) => dansClassique(f) ? `${a}classique/${f}"` : m)
  .replace(/var L = \[[^\]]*\]/, (L) => L.replace(/"([\w.-]+\.js)"/g, (m, f) => dansClassique(f) ? `"classique/${f}"` : m)));
// service worker : tous les fichiers de l'appli en cache (hors connexion), nouvelle version à chaque build
const files = readdirSync(APP, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name !== 'sw.js')
  .map((f) => './' + join(f.parentPath ?? f.path, f.name).slice(APP.length + 1).replace(/\\/g, '/')).filter((f) => f !== './index.html' && !f.startsWith('./classique')).sort(); // l'ancienne interface se met en cache à l'usage
const sw = rd('app/static/sw.js').replace("const VERSION = 'carnet-dev';", `const VERSION = 'tempo-${version}-${stamp}';`)
  .replace(/const SHELL = \[[\s\S]*?\];/, `const SHELL = ${JSON.stringify(['./', './index.html', ...files], null, 2)};`);
writeFileSync(join(APP, 'sw.js'), sw);
if (!existsSync(join(APP, 'manifest.webmanifest'))) throw new Error('manifeste manquant');
console.log(`build ${version} : dist/app (${files.length + 1} fichiers, donnees.js ${Math.round(donnees.length / 1024)} Ko)`);
