// Test de bout en bout : serveur réel (wrangler dev) qui sert aussi l'appli installable, contre de fausses montres.
// Le plus simple : bash scripts/e2e/all.sh (lance tout). Sinon, à la main :
//   node scripts/e2e/mock-upstream.mjs 8790
//   cd worker && npx wrangler dev --port 8787   (variables : voir all.sh)
// puis : node scripts/e2e/run.mjs [dossier-captures]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const APP = process.env.APP_URL || 'http://127.0.0.1:8787/'; const W = process.env.WORKER_URL || 'http://127.0.0.1:8787';
const MOCK = process.env.MOCK_URL || 'http://127.0.0.1:8790';
const SHOTS = process.argv[2];
let failed = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) failed++; };

const b = await chromium.launch();
const errs = [];
const newPhone = async () => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, locale: 'fr-FR' });
  if (process.env.E2E_LANG) await ctx.addInitScript((l) => { try { if (!localStorage.getItem('coach-lang')) localStorage.setItem('coach-lang', JSON.stringify(l)); } catch (e) {} }, process.env.E2E_LANG);
  const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  return page;
};
// Connexion COROS comme sur un vrai téléphone : bouton, page COROS (simulée), retour à l'appli.
const connectCoros = async (page) => {
  await page.click('#corosBtn');
  await page.waitForURL(/\/coros\/callback/, { timeout: 30000 });
  ok(/COROS est connecté/.test(await page.textContent('body')), 'COROS : autorisation acceptée, page de retour affichée');
  await page.click('text=Retour à l’appli');
};

// 1. téléphone neuf : aucun profil, aucun code
const p = await newPhone();
await p.goto(APP);
await p.waitForSelector('#connectActions:not([hidden])', { timeout: 15000 });
ok(await p.evaluate(() => document.querySelector('#setup').firstElementChild.id === 'watchPanel'), 'appli servie par le serveur : « Connecter ma COROS » en premier');
ok(!(await p.isVisible('#sToken')), 'aucun code d’accès demandé');
await connectCoros(p);
await p.waitForSelector('#report:not([hidden])', { timeout: 180000 });
await p.waitForFunction(() => window.__A && window.__A.wellness && window.__A.wellness.length > 20, null, { timeout: 60000 });
const prof = await p.evaluate(() => ['pAge', 'pHeight', 'pWeight', 'pRest'].map((id) => document.getElementById(id).value));
ok(prof.every(Boolean), `profil rempli depuis la montre : ${prof.join(' / ')}`);
const nCoros = await p.evaluate(() => window.__A.runs.length);
ok(nCoros > 20, `sorties COROS importées sans rien saisir : ${nCoros}`);

// 2. ajout de Garmin au même compte
await p.click('#editBtn'); await p.click('#garminBtn'); await p.fill('#gKey', 'test-garmin-key-0123'); await p.click('#garminSave');
await p.waitForFunction((n) => window.__A && window.__A.runs.length > n, nCoros, { timeout: 180000 });
await p.waitForTimeout(800);
const s = await p.evaluate(() => { const r = window.__A.runs; return { n: r.length, src: [...new Set(r.map((x) => x.source))], streams: r.filter((x) => x.hasStream).length, pending: r.filter((x) => x.fitPending).length, well: window.__A.wellness.length, assess: !!window.__A.assessment } });
ok(s.n >= 60 && s.src.length === 2, `Garmin ajoutée au même compte : ${s.n} sorties (${s.src.join(', ')})`);
ok(s.streams + s.pending === s.n && s.streams >= 30, `fichiers .fit décodés : ${s.streams}, en attente du quota COROS : ${s.pending}`);
ok(s.well > 20 && s.assess, `santé quotidienne : ${s.well} jours, bilan COROS ${s.assess ? 'reçu' : 'absent'}`);
const st = await p.textContent('#srcStatus'); ok(/Garmin/.test(st) && /COROS/.test(st), 'état des sources : ' + st.replace(/\s+/g, ' ').trim());

await p.click('#lanes button[aria-controls="forme"]'); await p.waitForTimeout(500);
ok(await p.isVisible('#forme .watch'), 'Forme : carte « ta montre » affichée');
if (SHOTS) await p.locator('#forme .watch').screenshot({ path: SHOTS + '/e2e_watch.png' });

await p.click('#lanes button[aria-controls="objectifs"]'); await p.waitForTimeout(400);
const goal = new Date(Date.now() + 70 * 86400e3).toISOString().slice(0, 10);
await p.fill('#gDate', goal); await p.selectOption('#gDist', { index: 2 }); await p.click('#gAdd'); await p.waitForTimeout(800);
await p.click('#lanes button[aria-controls="plan"]'); await p.waitForSelector('#pushBtn', { timeout: 10000 });
await p.click('#pushBtn'); await p.click('[data-push-preview]'); await p.waitForSelector('#pushBox [data-push-go], #pushBox .err, #pushBox .chip.bad', { timeout: 30000 });
const prev = await p.locator('#pushBox .push-out').innerText(); ok(await p.isVisible('[data-push-go]'), 'Plan : séances vérifiées sans rien créer');
if (SHOTS) await p.locator('#pushBox').screenshot({ path: SHOTS + '/e2e_push.png' });
await p.click('[data-push-go]'); await p.waitForSelector('#pushBox .chip.ok', { timeout: 30000 });
const created = await (await fetch(MOCK + '/_created')).json();
ok(created.length > 0 && created.every((c) => /^\d{8}$/.test(c.date) && c.course.sections.length), `COROS a reçu ${created.length} séance(s) au bon format`);
if (!created.length) console.log(prev);

await p.click('#editBtn').catch(() => {}); await p.evaluate(() => { document.querySelector('#advBox').open = true; });
await p.click('#diagBtn'); await p.waitForTimeout(1500);
const diag = await p.locator('#syncDiag').innerText().catch(() => ''); ok(/coros_tools/.test(diag) || diag.split('\n').length >= 3, 'diagnostic affiché');

// 3. une autre personne, sur un autre téléphone : son propre compte, rien de partagé
const q = await newPhone(); await q.goto(APP); await q.waitForSelector('#connectActions:not([hidden])');
await connectCoros(q); await q.waitForSelector('#report:not([hidden])', { timeout: 180000 }); await q.waitForTimeout(800);
const st2 = (await q.textContent('#srcStatus')).replace(/\s+/g, ' ');
ok(/COROS · connecté/.test(st2) && /Garmin · non configuré/.test(st2), 'deuxième personne : compte séparé, sans la clé Garmin de la première');
await q.context().close();

// Traductions : toutes les phrases affichées pendant le parcours doivent exister en anglais et en portugais.
const keys = new Set();
for (const tab of await p.$$eval('#lanes button[aria-controls]', (bs) => bs.map((x) => x.getAttribute('aria-controls')))) {
  await p.click(`#lanes button[aria-controls="${tab}"]`); await p.waitForTimeout(250);
  for (const k of await p.evaluate(() => window.__i18nScan())) keys.add(k);
}
const { readFileSync, writeFileSync } = await import('node:fs');
for (const lang of ['en', 'pt']) {
  const D = JSON.parse(readFileSync(new URL(`../../i18n/${lang}.json`, import.meta.url), 'utf8'));
  const neutral = (k) => /^https?:/.test(k) || !/\p{L}{3,}/u.test(k.replace(/\{\d+\}|\b(OK|ms|bpm|km|h)\b/g, ''));
  const done = new Set(Object.values(D)); // texte déjà produit dans la langue (noms de séances, titre)
  const miss = [...keys].filter((k) => D[k] == null && !neutral(k) && !done.has(k));
  ok(miss.length === 0, `traductions ${lang} : ${miss.length} phrase(s) manquante(s)` + (miss.length ? ' — ' + miss.slice(0, 5).join(' / ') : ''));
  if (miss.length && process.env.I18N_MISSING) writeFileSync(`${process.env.I18N_MISSING}.${lang}.json`, JSON.stringify(miss, null, 1));
}

ok(errs.length === 0, 'aucune erreur JavaScript' + (errs.length ? ' : ' + errs.join(' | ') : ''));
await b.close(); process.exit(failed ? 1 : 0);
