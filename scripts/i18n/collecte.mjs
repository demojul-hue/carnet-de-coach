// Collecte des phrases affichées sans traduction : parcourt l'appli en anglais (onboarding COROS, objectif, plan,
// chaque écran, chaque bouton) contre les serveurs de test (bash scripts/e2e/serve.sh), puis écrit la liste.
// Usage : node scripts/i18n/collecte.mjs /tmp/manque.json
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const APP = process.env.APP_URL || 'http://localhost:8787/';
const OUT = process.argv[2] || '/tmp/manque.json';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => { localStorage.setItem('tempo-i18n-collecte', '1'); if (!localStorage.getItem('coach-lang')) localStorage.setItem('coach-lang', '"en"'); });
const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERR', e.stack));
await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
const ALL = new Set();
const NAN = new Set();
const prendre = async () => { try { (await p.evaluate(() => [...document.querySelectorAll('.screen.active *, .ob *, #sheet *')].filter((e) => e.childElementCount === 0 && /NaN|undefined/.test(e.textContent)).map((e) => (e.closest('section,[id]')?.id || '') + ' : ' + e.textContent.trim().slice(0, 80)))).forEach((x) => NAN.add(x)); (await p.evaluate(() => window.TempoLangue ? window.TempoLangue.manque() : [])).forEach((k) => ALL.add(k)); } catch { /* rechargement */ } };
const step = () => p.evaluate(() => document.querySelector('.ob-scr')?.dataset.step || null);
const act = async (a, v, w = 300) => { try { await p.click(`.ob [data-act="${a}"]${v ? `[data-v="${v}"]` : ''}`, { timeout: 4000 }); } catch (e) { console.log('(saute', a, v || '', 'à l’étape', await step(), ')'); } await p.waitForTimeout(w); await prendre(); };
process.on('exit', () => { try { writeFileSync(OUT, JSON.stringify([...ALL].sort(), null, 1)); } catch (e) { /* */ } });
const tout = async (sel) => { // clique chaque option d'une étape pour révéler les textes conditionnels
  const n = await p.evaluate((s) => document.querySelectorAll(s).length, sel);
  for (let i = 0; i < n; i++) { await p.evaluate(([s, i]) => document.querySelectorAll(s)[i]?.click(), [sel, i]); await p.waitForTimeout(120); await prendre(); }
};
if (process.env.E2E === 'simple') await p.addInitScript(() => localStorage.setItem('tempo-version', 'simple')); // E2E=simple : textes de la version simplifiée, sinon ceux de la version de base
await p.goto(APP); await p.waitForTimeout(2500); await prendre();
await act('lang', 'en'); await act('next');
await p.fill('#ob-prenom', 'Julien'); await act('next');
await act('brand', 'garmin'); await act('brand', 'coros'); await p.click('.ob [data-in="consent"]'); await act('next');
await p.waitForURL(/\/coros\/callback/, { timeout: 30000 }); await p.click('text=Retour à l’appli');
for (let i = 0; i < 300 && (await step()) !== 'strava'; i++) await p.waitForTimeout(500);
await prendre();
await act('strava', 'later'); await act('next');
for (let i = 0; i < 25; i++) {
  const s = await step(); if (!s || s === 'recap') break;
  if (s !== 'profil') await tout('.ob-body [data-act]:not([data-act="next"]):not([data-act="back"]):not([data-act="skip"]):not([data-act="goto"])');
  if (await p.evaluate(() => document.querySelector('#ob-next')?.getAttribute('aria-disabled') === 'true'))
    await p.evaluate(() => { for (const i of document.querySelectorAll('.ob-body input')) if (!i.value && i.type !== 'checkbox' && i.type !== 'file') { i.value = i.type === 'number' ? '60' : i.inputMode === 'numeric' ? '60' : 'x'; i.dispatchEvent(new Event('input', { bubbles: true })); } });
  if (await p.evaluate(() => document.querySelector('#ob-next')?.getAttribute('aria-disabled') === 'true'))
    await p.evaluate(() => { for (const g of document.querySelectorAll('.ob-body [role=radiogroup], .ob-body .ob-grid')) if (!g.querySelector('[aria-checked=true],[aria-pressed=true]')) g.querySelector('[data-act]')?.click(); });
  if (await p.evaluate(() => document.querySelector('#ob-next')?.getAttribute('aria-disabled') === 'true')) await act('skip'); else await act('next');
}
await prendre(); await act('finish', null, 200);
await p.waitForLoadState('load'); await p.waitForTimeout(8000); await prendre();
await p.evaluate(() => document.querySelector('[data-goal-open]').click()); await p.waitForTimeout(1000); await prendre();
await tout('.ob-body [data-act="gtype"]'); await act('gtype', 'course'); await act('next');
await tout('.ob-body [data-act="gdist"]'); await act('gdist', 'semi');
await p.fill('#ob-gdate', new Date(Date.now() + 84 * 864e5).toISOString().slice(0, 10)); await p.fill('#ob-gtarget', '1:45:00'); await p.waitForTimeout(400); await prendre(); await act('next');
await act('gsess', '4'); await act('gbi', 'oui'); await act('gbi', 'non'); for (const d of ['lu', 'me', 've', 'di']) await act('gday', d);
await act('gpiste', 'oui'); await act('gpiste', 'non'); await act('glong', 'di'); await act('gdur', '60'); await act('next');
await act('gcx', 'oui'); await act('gcx', 'non'); await act('next', null, 1500);
await p.waitForSelector('#ob-see', { state: 'visible', timeout: 30000 }); await p.waitForTimeout(12000); await prendre();
await p.evaluate(() => document.querySelector('#ob-see').click()); await p.waitForTimeout(1500); await p.waitForLoadState('load'); await p.waitForTimeout(6000); await prendre();
// chaque écran : chaque bouton, puis on referme ce qui s'ouvre
for (const t of ['jour', 'plan', 'muscu', 'nutrition', 'progres', 'moi', 'coach', 'feedback']) {
  await p.evaluate((t) => window.TempoNav.go(t), t); await p.waitForTimeout(3500); await prendre();
  if (process.env.SHOTS) for (let k = 0; k < 4; k++) { await p.screenshot({ path: `${process.env.SHOTS}/${t}-${k}.png` }); await p.evaluate(() => document.querySelector('.screen.active').scrollBy(0, 640)); await p.waitForTimeout(500); }
  await p.evaluate(() => document.querySelector('.screen.active').scrollTo(0, 0));
  for (let pass = 0; pass < 2; pass++) {
    const n = await p.evaluate(() => document.querySelectorAll('.screen.active button:not([data-tab]):not([data-langue]):not(.bg-sw):not([data-ob-goto]):not([data-goal-open]), .screen.active summary').length);
    for (let i = 0; i < Math.min(n, 160); i++) {
      await p.evaluate((i) => { const el = [...document.querySelectorAll('.screen.active button:not([data-tab]):not([data-langue]):not(.bg-sw):not([data-ob-goto]):not([data-goal-open]), .screen.active summary')][i]; if (el && el.offsetParent) el.click(); }, i);
      await p.waitForTimeout(150); await prendre();
      await p.evaluate(() => { const c = document.querySelector('#sheet:not([hidden]) #sheet-close'); if (c) c.click(); document.querySelectorAll('.nu-ov [data-r="close"], .mu-ov .x, .mu-ov [data-x], [data-c="x"]').forEach((x) => x.click()); });
      if ((await p.evaluate(() => document.querySelector('.screen.active')?.id)) !== 's-' + t) { await p.evaluate((t) => window.TempoNav.go(t), t); await p.waitForTimeout(2500); }
    }
  }
}
// pages de Progrès et de Nutrition, avec tous les blocs repliés ouverts
await p.evaluate(() => window.TempoNav.go('progres')); await p.waitForTimeout(1500);
for (const v of ['sorties', 'niveau', 'allures', 'evolution', 'bilan']) { await p.evaluate((v) => { window.TempoProgres?.page(v); document.querySelectorAll('.screen.active summary').forEach((x) => { x.parentElement.open = true; }); }, v); await p.waitForTimeout(600); await prendre(); }
await p.evaluate(() => window.TempoNav.go('nutrition')); await p.waitForTimeout(1500);
for (let i = 0; i < 3; i++) { await p.evaluate((i) => { document.querySelectorAll('.nu-tabs button')[i]?.click(); document.querySelectorAll('.screen.active summary').forEach((x) => { x.parentElement.open = true; }); }, i); await p.waitForTimeout(600); await prendre(); }
writeFileSync(OUT, JSON.stringify([...ALL].sort(), null, 1));
console.log(`${ALL.size} phrases sans traduction → ${OUT}`);
if (NAN.size) console.log('NaN / undefined affichés :\n' + [...NAN].join('\n'));
await b.close();
