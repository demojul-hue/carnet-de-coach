// Captures de toutes les pages pour un coureur simulé, à 360 px, en clair et en sombre.
// Usage : node scripts/audit/shots.mjs <dossier des .zip> <dossier de sortie> <profil> [sombre]
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [dir, out, id, mode] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const verite = JSON.parse(fs.readFileSync(`${dir}/verite.json`, 'utf8')); const P = verite[id].profil;
const DAY = 86400000; const iso = (t) => new Date(t).toISOString().slice(0, 10);
const OBJ = { debutante: [10000, 12, '1:05:00'], amateur10k: [21097.5, 14, '1:42:00'], marathonien: [42195, 16, '3:28:00'], elite: [42195, 16, '2:30:00'], reprise: [10000, 12, '47:00'], pieges: [10000, 10, '41:00'] }[id];
const SEC = { forme: 'jour', plan: 'plan', objectifs: 'plan', renfo: 'plan', evolution: 'progres', progresser: 'progres', projections: 'progres', stats: 'progres', labo: 'progres', details: 'progres', reference: 'progres', moi: 'moi' };
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, locale: 'fr-FR', colorScheme: mode === 'sombre' ? 'dark' : 'light' });
const page = await ctx.newPage(); await page.route(/fonts\.(googleapis|gstatic)\.com|open-meteo\.com/, (r) => r.abort());
await page.addInitScript(([g]) => { localStorage.setItem('coach-goals', JSON.stringify([g])); localStorage.setItem('coach-bilan-later', 'true'); }, [{ date: iso(Date.now() + OBJ[1] * 7 * DAY), dist: OBJ[0], name: 'Objectif', target: OBJ[2], prio: 'A' }]);
await page.goto('file://' + process.cwd() + '/dist/carnet-de-coach.html');
await page.fill('#pName', P.nom); await page.selectOption('#pSex', P.sex); await page.fill('#pAge', String(P.age)); await page.fill('#pHeight', String(P.height)); await page.fill('#pWeight', String(P.weight)); await page.fill('#pRest', String(P.hrRest));
await page.selectOption('#pMonths', '24'); await page.setInputFiles('#zipInput', `${dir}/${id}.zip`); await page.waitForTimeout(500); await page.click('#runBtn');
await page.waitForFunction(() => window.__A && window.__A.plan !== undefined, null, { timeout: 240000 }); await page.waitForTimeout(1500);
for (const tab of Object.keys(SEC)) {
  try { await page.click(`#tabbar [data-sec="${SEC[tab]}"]`); await page.waitForTimeout(200); const bt = page.locator(`#lanes button[aria-controls="${tab}"]`); if ((await bt.getAttribute('aria-selected')) !== 'true') await bt.click(); } catch (e) { console.log(tab, 'inaccessible', e.message.slice(0, 60)); continue; }
  await page.waitForTimeout(900); await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${out}/${id}-${mode || 'clair'}-${tab}.png`, fullPage: true });
}
await b.close(); console.log('ok', id, mode || 'clair');
