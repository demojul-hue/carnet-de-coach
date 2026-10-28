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

// fin de la synchro (fichiers détaillés en arrière-plan) avant de parcourir les onglets
await p.waitForFunction(() => { const b = document.querySelector('#syncBtn'); return b && !b.disabled; }, null, { timeout: 180000 }); await p.waitForTimeout(800);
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

// plan dynamique : bascule, carte des ajustements, retour au plan statique
await p.click('#lanes button[aria-controls="plan"]');
ok(await p.isVisible('#plan [data-pmode="static"][aria-pressed="true"]'), 'plan statique par défaut');
await p.click('#plan [data-pmode="dynamic"]'); await p.waitForSelector('#plan .adjlog', { timeout: 10000 });
const adj = await p.evaluate(() => ({ items: document.querySelectorAll('#plan .adjlog li').length, tiles: document.querySelectorAll('#plan .tile.adj').length, txt: document.querySelector('#plan .adjlog').innerText.slice(0, 200) }));
ok(true, `plan dynamique : ${adj.items} ajustement(s) expliqué(s), ${adj.tiles} séance(s) marquée(s) ↻ cette semaine`);
if (adj.tiles) { await p.click('#plan .tile.adj'); ok(await p.isVisible('#plan .adjbox'), 'séance ajustée : raison et séance prévue au départ affichées'); }
if (SHOTS) await p.locator('#plan').screenshot({ path: SHOTS + '/e2e_dynamic.png', animations: 'disabled' });
await p.click('#plan [data-pmode="static"]'); await p.waitForTimeout(300);
ok(!(await p.isVisible('#plan .adjlog')) && (await p.locator('#plan .tile.adj').count()) === 0, 'retour au plan statique : aucun ajustement');
await p.click('#plan [data-pmode="dynamic"]'); await p.waitForSelector('#plan .adjlog');

// renforcement : séances de la semaine, bibliothèque, variante selon le matériel
await p.click('#lanes button[aria-controls="renfo"]'); await p.waitForSelector('#renfo .rf-lib .rf-card');
const rf = await p.evaluate(() => ({ cards: document.querySelectorAll('#renfo .rf-card').length, sessions: document.querySelectorAll('#renfo .rf-session').length, first: document.querySelector('#renfo .rf-session .rf-ex span')?.textContent }));
ok(rf.cards === 20 && rf.sessions >= 1, `renforcement : ${rf.sessions} séance(s) cette semaine, ${rf.cards} exercices illustrés`);
await p.click('#renfo .rf-prefs button:has-text("Sans matériel")'); await p.waitForTimeout(200);
const first0 = await p.textContent('#renfo .rf-session .rf-ex span');
ok(first0 !== rf.first && /poids du corps|Montée|Fente/.test(first0), `sans matériel : « ${rf.first} » devient « ${first0} »`);
await p.click('#renfo .rf-prefs button:has-text("Haltères")');
await p.click('#renfo .seg[aria-label="Catégorie"] button:has-text("Pliométrie")'); await p.waitForTimeout(150);
ok((await p.locator('#renfo .rf-card').count()) === 4, 'filtre pliométrie : 4 exercices');
await p.click('#renfo .seg[aria-label="Catégorie"] button:has-text("Tout")');
if (SHOTS) await p.locator('#renfo').screenshot({ path: SHOTS + '/e2e_renfo.png', animations: 'disabled' });
await p.click('#lanes button[aria-controls="plan"]'); const rfTile = p.locator('#plan .tile:has(.tl-rf)').first();
if (await rfTile.count()) { await rfTile.click(); ok(await p.isVisible('#plan .renfo-day'), 'plan : séance de renforcement détaillée le jour prévu'); }

await p.click('#editBtn').catch(() => {}); await p.evaluate(() => { document.querySelector('#advBox').open = true; });
await p.click('#diagBtn'); await p.waitForTimeout(1500);
const diag = await p.locator('#syncDiag').innerText().catch(() => ''); ok(/coros_tools/.test(diag) || diag.split('\n').length >= 3, 'diagnostic affiché');

// 3. concours d'équipe : Julien crée une équipe, Sarah la rejoint par le lien d'invitation
await p.click('#lanes button[aria-controls="equipe"]');
await p.waitForSelector('#tName', { timeout: 30000 });
await p.fill('#tName', 'Julien'); await p.click('#tNameSave'); await p.waitForSelector('#tNameSave:has-text("Enregistrer")', { timeout: 15000 });
const png = await p.screenshot({ clip: { x: 0, y: 0, width: 300, height: 300 } });
await p.setInputFiles('#tPhoto', { name: 'moi.png', mimeType: 'image/png', buffer: png });
await p.waitForSelector('.tprofile img.ava', { timeout: 15000 });
ok(true, 'profil : nom et photo enregistrés');
await p.fill('#tNew', 'Les Liégeois'); await p.click('#tCreate');
await p.waitForSelector('.tboardcard', { timeout: 30000 });
const code = (await p.textContent('.tteams + .actions .mono')).trim();
ok(/^[A-Za-z0-9_-]{8,24}$/.test(code), 'équipe créée, code d’invitation : ' + code);

const q = await newPhone(); await q.goto(APP + '?team=' + encodeURIComponent(code)); await q.waitForSelector('#connectActions:not([hidden])');
await connectCoros(q); await q.waitForSelector('#report:not([hidden])', { timeout: 180000 });
await q.waitForSelector('.tinvite', { timeout: 30000 });
ok(/Les Liégeois/.test(await q.textContent('.tinvite')), 'invitation reçue par le lien, onglet ouvert tout seul');
await q.fill('#tName', 'Sarah'); await q.click('#tNameSave'); await q.waitForSelector('.tinvite [data-tjoin]:not([disabled])', { timeout: 15000 });
await q.click('.tinvite [data-tjoin]'); await q.waitForSelector('.tboardcard', { timeout: 30000 });
const st2 = (await q.textContent('#srcStatus')).replace(/\s+/g, ' ');
ok(/COROS · connecté/.test(st2) && /Garmin · non configuré/.test(st2), 'Sarah : compte séparé, sans la clé Garmin de Julien');
// scores calculés par le serveur à l'ouverture de l'onglet : on attend que les deux soient classés
const podiumOf = async (page) => page.evaluate(() => [...document.querySelectorAll('.podium .pod')].map((x) => [x.className.match(/p\d/)[0], x.querySelector('b').textContent, x.querySelector('.pod-pct').textContent.trim()]));
let pod = [];
for (let i = 0; i < 30; i++) {
  await p.click('#lanes button[aria-controls="forme"]'); await p.click('#lanes button[aria-controls="equipe"]'); await p.waitForTimeout(1500);
  pod = await podiumOf(p); if (pod.filter(([, n]) => n !== '—').length >= 2) break;
}
const first = pod.find(([c]) => c === 'p1') || [], second = pod.find(([c]) => c === 'p2') || [];
ok(first[1] === 'Julien' && second[1] === 'Sarah', `podium : 1er ${first[1]} ${first[2]}, 2e ${second[1]} ${second[2]}`);
ok(await p.isVisible('.p1 img.pod-ava'), 'photo de Julien sur la première marche');
await q.waitForTimeout(6000);
const redraws = await q.evaluate(() => new Promise((ok) => { let n = 0; const o = new MutationObserver((m) => { n += m.length; }); o.observe(document.querySelector('#equipe'), { childList: true, subtree: true }); setTimeout(() => { o.disconnect(); ok(n); }, 3000); }));
ok(redraws === 0, `onglet stable une fois chargé (${redraws} modification(s) en 3 s)`);
if (SHOTS) { await p.locator('.tboardcard').screenshot({ path: SHOTS + '/e2e_podium.png', animations: 'disabled' }); await q.setViewportSize({ width: 390, height: 844 }); await q.waitForTimeout(800); await q.locator('.tboardcard').screenshot({ path: SHOTS + '/e2e_podium_mobile.png', animations: 'disabled' }); }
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
