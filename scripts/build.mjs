#!/usr/bin/env node
// Construit les trois versions de l'appli à partir de app/ (modules TypeScript et Svelte, assemblés par Vite) :
//   dist/artifact.html          page unique, bibliothèques depuis cdnjs (aperçu Claude)
//   dist/app/                   appli installable (PWA), servie par le serveur Cloudflare
//   dist/carnet-de-coach.html   fichier autonome, bibliothèques intégrées, fonctionne hors ligne
// Usage : node scripts/build.mjs
import { readdirSync, readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => readFileSync(join(ROOT, p), 'utf8');
const DIST = join(ROOT, 'dist');

function replaceOnce(s, a, b, label) {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`build : « ${label || a.slice(0, 60)} » trouvé ${n} fois au lieu d’une`);
  return s.replace(a, () => b);
}

/** Assemble une entrée TypeScript en un seul script (IIFE), styles Svelte inclus. */
async function bundle(entry) {
  const res = await build({
    configFile: false, logLevel: 'warn', root: ROOT,
    plugins: [svelte({ compilerOptions: { css: 'injected' } })],
    build: {
      write: false, minify: false, target: 'es2020', emptyOutDir: false, copyPublicDir: false,
      lib: { entry: join(ROOT, entry), formats: ['iife'], name: 'CarnetDeCoach', fileName: () => 'app.js' },
    },
  });
  const chunk = (Array.isArray(res) ? res[0] : res).output.find((o) => o.type === 'chunk');
  // un script en ligne ne doit contenir ni « </script » ni « <!-- »
  return chunk.code.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
}

// 1. gabarit HTML + dictionnaires de traduction
let shell = rd('app/shell.html');
const i18n = { en: JSON.parse(rd('i18n/en.json')), pt: JSON.parse(rd('i18n/pt.json')) };
const dict = JSON.stringify(i18n).replace(/<\//g, '<\\/');
shell = replaceOnce(shell, '<script type="application/json" id="i18n-data">{}</script>', `<script type="application/json" id="i18n-data">${dict}</script>`, 'données i18n');

let version = 'dev';
try { version = execSync('git rev-parse --short HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { /* hors git */ }
const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');

const [coreJs, pwaJs] = [await bundle('app/src/main.ts'), await bundle('app/src/main-pwa.ts')];
const withApp = (html, js) => replaceOnce(html, '<script>\n<!--APP-->\n</script>', `<script>\n${js}\n</script>`, 'script de l’appli');

rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'app'), { recursive: true });

// 2. page d'aperçu (Claude)
writeFileSync(join(DIST, 'artifact.html'), withApp(shell, coreJs));

// 3. appli installable
let pwa = shell;
pwa = replaceOnce(pwa, '<title>Tempo</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n', '', 'en-tête d’aperçu');
pwa = rd('app/pwa/head.html') + pwa;
pwa = replaceOnce(pwa, '<meta charset="utf-8">', `<meta charset="utf-8">\n<meta name="carnet-version" content="${version}-${stamp}">`, 'version');
pwa = replaceOnce(pwa, '</style>', rd('app/pwa/extra.css') + '</style>\n</head>\n<body>', 'fin des styles');
pwa = replaceOnce(pwa, '<span id="bibDate">Analyse dans ton navigateur · rien n’est envoyé</span>',
  '<span id="bibDate">Tes données restent sur ton téléphone</span><span class="ios-hint" id="iosHint" hidden>Pour installer : Partager › Sur l’écran d’accueil</span>', 'bandeau');
pwa = replaceOnce(pwa, '<button class="btn ghost" id="editBtn" type="button" hidden>Modifier le profil ou changer de fichier</button>',
  '<div class="actions"><button class="btn" id="syncBtn" type="button" hidden>Synchroniser ma montre</button><button class="btn ghost" id="editBtn" type="button" hidden>Modifier le profil ou changer de fichier</button><button class="btn ghost" id="installBtn" type="button" hidden>Installer l’appli</button><span class="state" id="syncState"></span></div>', 'boutons');
pwa = replaceOnce(pwa, '      <p class="err" id="errTxt" hidden></p>\n    </div>\n  </section>', '      <p class="err" id="errTxt" hidden></p>\n    </div>\n' + rd('app/pwa/sync-panel.html') + '  </section>', 'panneau de synchro');
pwa = replaceOnce(pwa, '<summary>Options avancées</summary>', `<summary>Options avancées</summary>\n        <p class="small muted"><span>Version de l’appli :</span> <span class="mono" translate="no">${version}-${stamp}</span></p>`, 'version affichée');
pwa = replaceOnce(pwa, '<script src="https://cdnjs.cloudflare.com/ajax/libs/pako/2.1.0/pako.min.js"></script>', '<script src="vendor/pako.min.js"></script>');
pwa = replaceOnce(pwa, '<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>', '<script src="vendor/d3.min.js"></script>');
// onglets « Groupes » (compte, amis, défis) et « Parcours » (OpenStreetMap, GPX) : seulement dans l'appli installable, qui a un serveur
pwa = replaceOnce(pwa, '<button role="tab" id="t-sources" aria-controls="sources" aria-selected="false">',
  '<button role="tab" id="t-equipe" aria-controls="equipe" aria-selected="false"><span class="n">★</span>Groupes</button>\n    <button role="tab" id="t-parcours" aria-controls="parcours" aria-selected="false"><span class="n">16</span>Parcours</button>\n    <button role="tab" id="t-sources" aria-controls="sources" aria-selected="false">', 'onglet équipe');
pwa = replaceOnce(pwa, '<section class="tab srcs" id="sources"', '<section class="tab" id="equipe" role="tabpanel" aria-labelledby="t-equipe" hidden></section>\n    <section class="tab" id="parcours" role="tabpanel" aria-labelledby="t-parcours" hidden></section>\n    <section class="tab srcs" id="sources"', 'section équipe');
pwa = withApp(pwa, pwaJs);
pwa = pwa.trimEnd() + '\n</body>\n</html>\n';
writeFileSync(join(DIST, 'app', 'index.html'), pwa);
cpSync(join(ROOT, 'app/static'), join(DIST, 'app'), { recursive: true });
// moteur de carte 3D (MapLibre, chargé seulement par l'onglet Parcours) et liste des fichiers de la carte (polices, icônes)
cpSync(join(ROOT, 'node_modules/maplibre-gl/dist/maplibre-gl.js'), join(DIST, 'app/vendor/maplibre-gl.js'));
cpSync(join(ROOT, 'node_modules/maplibre-gl/dist/maplibre-gl.css'), join(DIST, 'app/vendor/maplibre-gl.css'));
{ const fichiers = []; const tour = (d, r) => { for (const f of readdirSync(d, { withFileTypes: true })) { if (f.isDirectory()) tour(join(d, f.name), `${r}${f.name}/`); else if (!/\.txt$/.test(f.name)) fichiers.push(`${r}${f.name}`); } }; tour(join(ROOT, 'app/static/carto'), 'carto/');
  writeFileSync(join(DIST, 'app/carto/index.json'), JSON.stringify(fichiers)); }
const sw = rd('app/static/sw.js').replace("const VERSION = 'carnet-dev';", `const VERSION = 'carnet-${version}-${stamp}';`);
writeFileSync(join(DIST, 'app', 'sw.js'), sw);

// 4. fichier autonome (bibliothèques intégrées, sans manifeste)
let single = pwa;
for (const lib of ['pako', 'd3']) single = replaceOnce(single, `<script src="vendor/${lib}.min.js"></script>`, '<script>' + rd(`app/static/vendor/${lib}.min.js`) + '</script>', lib);
single = single.split('\n').filter((l) => !/<link[^>]+(manifest|apple-touch-icon|rel="icon")/.test(l)).join('\n');
writeFileSync(join(DIST, 'carnet-de-coach.html'), single);

const kb = (p) => Math.round(readFileSync(join(DIST, p)).length / 1024) + ' Ko';
console.log(`build ${version} : artifact.html ${kb('artifact.html')} · app/index.html ${kb('app/index.html')} · carnet-de-coach.html ${kb('carnet-de-coach.html')}`);
if (!existsSync(join(DIST, 'app', 'manifest.webmanifest'))) throw new Error('manifeste manquant');
