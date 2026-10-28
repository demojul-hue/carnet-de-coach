// Test de bout en bout : appli installable (dist/app) + serveur réel (wrangler dev) + fausses montres.
// Le plus simple : bash scripts/e2e/all.sh (lance tout). Sinon, à la main :
//   node scripts/e2e/mock-upstream.mjs 8790
//   cd worker && npx wrangler dev --port 8787   (variables : voir all.sh)
//   python3 -m http.server 8080 --bind 127.0.0.1 --directory dist/app
// puis : node scripts/e2e/run.mjs [dossier-captures]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const APP = process.env.APP_URL || 'http://127.0.0.1:8080/'; const W = process.env.WORKER_URL || 'http://127.0.0.1:8787';
const TOK = process.env.APP_TOKEN || 'test-token-tres-long-0123456789'; const MOCK = process.env.MOCK_URL || 'http://127.0.0.1:8790';
const SHOTS = process.argv[2];
let failed = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) failed++; };

// COROS : on joue le rôle du navigateur pour l'autorisation OAuth.
const r1 = await fetch(`${W}/coros/login?token=${TOK}`, { redirect: 'manual' }); const auth = r1.headers.get('location');
ok(r1.status === 302 && /code_challenge_method=S256/.test(auth), 'COROS : redirection OAuth avec PKCE');
const r2 = await fetch(auth, { redirect: 'manual' }); const cb = await fetch(r2.headers.get('location'));
ok((await cb.text()).includes('COROS est connecté'), 'COROS : retour d’autorisation accepté');

const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, locale: 'fr-FR' }); if (process.env.E2E_LANG) await ctx.addInitScript((l) => { try { localStorage.setItem('coach-lang', JSON.stringify(l)); } catch (e) {} }, process.env.E2E_LANG);
const p = await ctx.newPage();
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
await p.goto(APP);
await p.fill('#pName', 'Test'); await p.fill('#pAge', '30'); await p.fill('#pHeight', '178'); await p.fill('#pWeight', '64'); await p.fill('#pRest', '46'); await p.fill('#pMax', '195');
await p.fill('#sUrl', W); await p.fill('#sToken', TOK);
await p.click('#syncSave'); await p.waitForSelector('#report:not([hidden])', { timeout: 180000 });
await p.waitForFunction(() => window.__A && window.__A.wellness && window.__A.wellness.length > 20, null, { timeout: 60000 });
const s = await p.evaluate(() => { const r = window.__A.runs; return { n: r.length, src: [...new Set(r.map((x) => x.source))], streams: r.filter((x) => x.hasStream).length, pending: r.filter((x) => x.fitPending).length, well: window.__A.wellness.length, assess: !!window.__A.assessment } });
ok(s.n >= 40, `sorties importées : ${s.n} (${s.src.join(', ')})`);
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

await p.click('#lanes button[aria-controls="setup"], #editBtn').catch(() => {});
await p.click('#diagBtn').catch(() => {}); await p.waitForTimeout(1500);
const diag = await p.locator('#syncDiag').innerText().catch(() => ''); ok(/coros_tools/.test(diag) || diag.split('\n').length >= 3, 'diagnostic affiché');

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
