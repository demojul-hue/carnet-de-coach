#!/usr/bin/env node
// Construit les trois versions de l'appli à partir de app/src :
//   dist/artifact.html          page unique, bibliothèques depuis cdnjs (aperçu Claude)
//   dist/app/                   appli installable (PWA) avec synchronisation montre → GitHub Pages
//   dist/carnet-de-coach.html   fichier autonome, bibliothèques intégrées, fonctionne hors ligne
// Usage : node scripts/build.mjs
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => readFileSync(join(ROOT, p), 'utf8');
const DIST = join(ROOT, 'dist');

function replaceOnce(s, a, b, label) {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`build : « ${label || a.slice(0, 60)} » trouvé ${n} fois au lieu d’une`);
  return s.replace(a, () => b);
}

// 1. source + dictionnaires de traduction
let src = rd('app/src/index.html');
const i18n = { en: JSON.parse(rd('i18n/en.json')), pt: JSON.parse(rd('i18n/pt.json')) };
const dict = JSON.stringify(i18n).replace(/<\//g, '<\\/');
src = replaceOnce(src, '<script type="application/json" id="i18n-data">{}</script>', `<script type="application/json" id="i18n-data">${dict}</script>`, 'données i18n');

let version = 'dev';
try { version = execSync('git rev-parse --short HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { /* hors git */ }
const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');

rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'app'), { recursive: true });

// 2. page d'aperçu (Claude)
writeFileSync(join(DIST, 'artifact.html'), src);

// 3. appli installable
let pwa = src;
pwa = replaceOnce(pwa, '<title>Carnet de coach</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n', '', 'en-tête d’aperçu');
pwa = rd('app/pwa/head.html') + pwa;
pwa = replaceOnce(pwa, '</style>', rd('app/pwa/extra.css') + '</style>\n</head>\n<body>', 'fin des styles');
pwa = replaceOnce(pwa, '<span id="bibDate">Analyse dans ton navigateur · rien n’est envoyé</span>',
  '<span id="bibDate">Tes données restent sur ton téléphone</span><span class="ios-hint" id="iosHint" hidden>Pour installer : Partager › Sur l’écran d’accueil</span>', 'bandeau');
pwa = replaceOnce(pwa, '<button class="btn ghost" id="editBtn" type="button" hidden>Modifier le profil ou changer de fichier</button>',
  '<div class="actions"><button class="btn" id="syncBtn" type="button" hidden>Synchroniser ma montre</button><button class="btn ghost" id="editBtn" type="button" hidden>Modifier le profil ou changer de fichier</button><button class="btn ghost" id="installBtn" type="button" hidden>Installer l’appli</button><span class="state" id="syncState"></span></div>', 'boutons');
pwa = replaceOnce(pwa, '      <p class="err" id="errTxt" hidden></p>\n    </div>\n  </section>', '      <p class="err" id="errTxt" hidden></p>\n    </div>\n' + rd('app/pwa/sync-panel.html') + '  </section>', 'panneau de synchro');
pwa = replaceOnce(pwa, '<script src="https://cdnjs.cloudflare.com/ajax/libs/pako/2.1.0/pako.min.js"></script>', '<script src="vendor/pako.min.js"></script>');
pwa = replaceOnce(pwa, '<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>', '<script src="vendor/d3.min.js"></script>');
pwa = replaceOnce(pwa, '    if(ZIPFILE){DATA=await importZip(ZIPFILE,p.months);ZIPFILE=null}\n',
  '    if(ZIPFILE){const prev=DATA;DATA=await importZip(ZIPFILE,p.months);ZIPFILE=null;if(prev&&prev.runs){DATA.runs=mergeRuns(DATA.runs,prev.runs.filter(r=>r.src===\'montre\'));DATA.lastDate=DATA.runs[DATA.runs.length-1].date;DATA.wellness=prev.wellness;DATA.assessment=prev.assessment}await saveData()}\n', 'import zip');
pwa = replaceOnce(pwa, '  return {runs,lastDate,streamed:ok,cutoff};\n}\n', '  return {runs,lastDate,streamed:ok,cutoff};\n}\n' + rd('app/src/pwa-sync.js'), 'module de synchro');
// onglet « Most Improved Runner » (équipes) : seulement dans l'appli installable, qui a un serveur
pwa = replaceOnce(pwa, '<button role="tab" id="t-sources" aria-controls="sources" aria-selected="false">',
  '<button role="tab" id="t-equipe" aria-controls="equipe" aria-selected="false"><span class="n">★</span>Most Improved</button>\n    <button role="tab" id="t-sources" aria-controls="sources" aria-selected="false">', 'onglet équipe');
pwa = replaceOnce(pwa, '<section class="tab srcs" id="sources"', '<section class="tab" id="equipe" role="tabpanel" aria-labelledby="t-equipe" hidden></section>\n    <section class="tab srcs" id="sources"', 'section équipe');
pwa = replaceOnce(pwa, rd('app/src/pwa-sync.js'), rd('app/src/pwa-sync.js') + rd('app/src/pwa-team.js'), 'module équipes');
pwa = replaceOnce(pwa, "$('#setup').hidden=true;$('#editBtn').hidden=false;", "$('#setup').hidden=true;$('#editBtn').hidden=false;try{updateSyncUi()}catch(e){}", 'rendu');
pwa = pwa.trimEnd() + '\n</body>\n</html>\n';
writeFileSync(join(DIST, 'app', 'index.html'), pwa);
cpSync(join(ROOT, 'app/static'), join(DIST, 'app'), { recursive: true });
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
