// Test de bout en bout : serveur réel (wrangler dev) qui sert aussi l'appli installable, contre de fausses montres.
// Le plus simple : bash scripts/e2e/all.sh (lance tout). Sinon, à la main :
//   node scripts/e2e/mock-upstream.mjs 8790
//   cd worker && npx wrangler dev --port 8787   (variables : voir all.sh)
// puis : node scripts/e2e/run.mjs [dossier-captures]
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
// localhost et pas 127.0.0.1 : une passkey ne peut pas être liée à une adresse IP
const APP = process.env.APP_URL || 'http://localhost:8787/'; const W = process.env.WORKER_URL || 'http://127.0.0.1:8787';
const MOCK = process.env.MOCK_URL || 'http://127.0.0.1:8790';
const SHOTS = process.argv[2];
// sur GitHub, chaque contrôle en échec devient une annotation lisible sans télécharger les journaux
let failed = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) { failed++; if (process.env.GITHUB_ACTIONS) console.log(`::error title=e2e::${String(m).replace(/\r?\n/g, ' ').slice(0, 400)}`); } };
let progMontre = null; // objectif de progression créé en mode débutant, réutilisé avec une montre

const b = await chromium.launch();
const errs = [];
const newPhone = async () => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, locale: 'fr-FR' });
  if (process.env.E2E_LANG) await ctx.addInitScript((l) => { try { if (!localStorage.getItem('coach-lang')) localStorage.setItem('coach-lang', JSON.stringify(l)); } catch (e) {} }, process.env.E2E_LANG);
  const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(e.message));
  // passkeys : authentificateur virtuel de Chromium (Face ID ou empreinte simulés, toujours acceptés)
  const cdp = await ctx.newCDPSession(page); await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  // fausse météo Open-Meteo : 9 °C le matin, 27 °C l'après-midi pour les jours à venir, vent 18 km/h
  await page.route(/open-meteo\.com/, (r) => {
    const u = new URL(r.request().url()); const DAYMS = 86400e3; const t0 = Math.floor(Date.now() / DAYMS) * DAYMS;
    const a = u.searchParams.get('start_date') ? Date.parse(u.searchParams.get('start_date')) : t0 - +u.searchParams.get('past_days') * DAYMS;
    const b = u.searchParams.get('end_date') ? Date.parse(u.searchParams.get('end_date')) + DAYMS : t0 + +u.searchParams.get('forecast_days') * DAYMS;
    const time = [], T = [], RH = [], WS = [], WD = [], PR = [];
    for (let t = a; t < b; t += 3600e3) { const h = new Date(t).getUTCHours(); const fut = t >= t0; time.push(new Date(t).toISOString().slice(0, 16)); T.push(fut ? (h >= 12 && h <= 19 ? 27 : 16) : 9 + 6 * Math.sin((h - 9) / 24 * 2 * Math.PI)); RH.push(60); WS.push(18); WD.push(240); PR.push(0); }
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ hourly: { time, temperature_2m: T, relative_humidity_2m: RH, wind_speed_10m: WS, wind_direction_10m: WD, precipitation: PR } }) });
  });
  return page;
};
// navigation comme sur le téléphone : rubrique dans la barre du bas, puis page dans les onglets du haut
const SEC = { sport: 'progres', forme: 'jour', plan: 'plan', objectifs: 'plan', renfo: 'plan', evolution: 'progres', progresser: 'progres', projections: 'progres', stats: 'progres', labo: 'progres', details: 'progres', reference: 'progres', equipe: 'moi', nutrition: 'nutrition', muscu: 'muscu', moi: 'moi', methode: 'moi', sources: 'moi' };
const go = async (page, id) => {
  if (await page.isVisible(`#lanes button[aria-controls="${id}"][aria-selected="true"]`) || (await page.evaluate((id) => document.querySelector(`#lanes button[aria-controls="${id}"]`)?.getAttribute('aria-selected') === 'true' && !document.getElementById(id).hidden, id))) return;
  await page.click(`#tabbar [data-sec="${SEC[id]}"]`);
  const b = page.locator(`#lanes button[aria-controls="${id}"]`);
  if ((await b.getAttribute('aria-selected')) !== 'true') {
    if (!(await b.isVisible()) && await page.isVisible('#lanesPlus')) await page.click('#lanesPlus');
    // page discrète (style « Piste ») : sans pastille, ouverte comme par un lien
    if (await b.isVisible()) await b.click(); else await page.evaluate((id) => window.__ouvrir(id), id);
  }
  // Progrès épuré : le détail d'origine est replié sous les cartes ; les contrôles qui le visent le déplient
  await page.evaluate((id) => { const s = document.getElementById(id); if (s?.classList.contains('pi-simple')) s.querySelector('.fo-toutes, .al-toutes')?.click(); }, id);
  // Aujourd'hui épuré : indicateurs, dernières séances et météo sont repliés derrière « Plus de détails »
  if (id === 'forme') await page.evaluate(() => { const d = document.querySelector('#forme .ac-plusd'); if (d && !d.open) d.querySelector('summary').click(); });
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
// accueil : compte, code de secours, puis bilan de l'athlète (une section par page)
await p.waitForSelector('#onbUser', { timeout: 30000 });
await p.fill('#onbUser', 'julien'); await p.click('#onbCreate');
await p.waitForSelector('.trecovery .rcode', { timeout: 20000 });
const recJulien = (await p.textContent('.trecovery .rcode')).trim(); await p.click('#recDone');
await p.waitForSelector('.bsheet', { timeout: 10000 });
ok(/^[A-Z0-9]{4}(-[A-Z0-9]{4}){4}$/.test(recJulien), 'accueil : compte créé, code de secours créé sur le téléphone : ' + recJulien.slice(0, 4) + '…');
const answer = async (page, label, value) => page.locator('.bq', { hasText: label }).locator('button.bchip', { hasText: value }).first().click();
let pages = 0; const seen = [];
for (let i = 0; i < 15; i++) {
  const title = (await p.textContent('.bform h2')).trim(); pages++; seen.push(title);
  if (title === 'Feu vert médical') { for (const q of await p.locator('.bq').all()) { const no = q.locator('button.bchip', { hasText: 'Non' }); if (await no.count()) await no.first().click(); } }
  if (title === 'Blessures') { await p.click('.bq button:has-text("Ajouter une blessure")'); await p.selectOption('.brow select', 'achille'); await answer(p, 'Douleur', '0'); }
  if (title === 'Emploi du temps et vie quotidienne') { for (const d of ['Mar', 'Jeu', 'Sam', 'Dim']) await answer(p, 'Jours où tu peux courir', d); await answer(p, 'Jour préféré', 'Dim'); }
  if (title === 'Sommeil') await p.locator('.bq', { hasText: 'Heures de sommeil' }).locator('input').fill('7.5');
  const last = (await p.textContent('#bNext')).trim() === 'Terminer'; await p.click('#bNext'); if (last) break;
}
await p.waitForSelector('.bchanges', { timeout: 10000 });
const changes = await p.textContent('.bchanges');
ok(pages >= 8 && new Set(seen).size === seen.length && /5 %/.test(changes) && /Achille/i.test(changes) && /dimanche/.test(changes), `bilan : ${pages} pages, effets annoncés (progression 5 %, prévention Achille, sortie longue le dimanche)`);
if (SHOTS) await p.screenshot({ path: SHOTS + '/e2e_bilan_resume.png' });
await p.click('#bClose'); await p.waitForFunction(() => !document.querySelector('.bsheet'));
const enc = await p.evaluate(async () => { const r = await fetch('/me/health', { headers: { Authorization: 'Bearer ' + JSON.parse(localStorage.getItem('coach-sync')).token } }); return r.ok ? r.text() : ''; });
ok(enc.length > 100 && !/achille|julien|Feu vert/i.test(enc), 'bilan gardé sur le serveur, chiffré (illisible pour lui)');
const prof = await p.evaluate(() => ['pAge', 'pHeight', 'pWeight', 'pRest'].map((id) => document.getElementById(id).value));
ok(prof.every(Boolean), `profil rempli depuis la montre : ${prof.join(' / ')}`);
const nCoros = await p.evaluate(() => window.__A.runs.length);
ok(nCoros > 20, `sorties COROS importées sans rien saisir : ${nCoros}`);

// 2. ajout de Garmin au même compte
await go(p, 'moi'); await p.click('#garminBtn'); await p.fill('#gKey', 'test-garmin-key-0123'); await p.click('#garminSave');
await p.waitForFunction((n) => window.__A && window.__A.runs.length > n, nCoros, { timeout: 180000 });
await p.waitForTimeout(800);
const s = await p.evaluate(() => { const r = window.__A.runs; return { n: r.length, src: [...new Set(r.map((x) => x.source))], streams: r.filter((x) => x.hasStream).length, pending: r.filter((x) => x.fitPending).length, well: window.__A.wellness.length, assess: !!window.__A.assessment } });
ok(s.n >= 60 && s.src.length === 2, `Garmin ajoutée au même compte : ${s.n} sorties (${s.src.join(', ')})`);
ok(s.streams + s.pending === s.n && s.streams >= 30, `fichiers .fit décodés : ${s.streams}, en attente du quota COROS : ${s.pending}`);
ok(s.well > 20 && s.assess, `santé quotidienne : ${s.well} jours, bilan COROS ${s.assess ? 'reçu' : 'absent'}`);
const st = await p.textContent('#srcStatus'); ok(/Garmin/.test(st) && /COROS/.test(st), 'état des sources : ' + st.replace(/\s+/g, ' ').trim());

// fin de la synchro (fichiers détaillés en arrière-plan) avant de parcourir les onglets
await p.waitForFunction(() => { const b = document.querySelector('#syncBtn'); return b && !b.disabled; }, null, { timeout: 180000 }); await p.waitForTimeout(800);
await go(p, 'details'); await p.waitForTimeout(500);
ok(await p.isVisible('#details .watch'), 'Détails : carte « ta montre » affichée');
if (SHOTS) await p.locator('#details .watch').screenshot({ path: SHOTS + '/e2e_watch.png' });
await go(p, 'forme'); await p.waitForTimeout(500);

await go(p, 'objectifs'); await p.waitForTimeout(400);
const goal = new Date(Date.now() + 70 * 86400e3).toISOString().slice(0, 10);
await p.click('#goalOpen'); await p.click('#goalCourse'); await p.fill('#gDate', goal); await p.selectOption('#gDist', '21097.5'); await p.fill('#gTarget', '1.12.00'); await p.click('#gAdd'); await p.waitForTimeout(800);
ok((await p.evaluate(() => JSON.parse(localStorage.getItem('coach-goals')).at(-1).target)) === '1:12:00', 'temps visé tapé au pavé numérique (1.12.00) compris comme 1:12:00');
// Objectifs : chaque objectif a sa carte avec « Modifier » et « Supprimer » (un second appui confirme)
{
  await go(p, 'objectifs'); await p.waitForTimeout(300);
  const n0 = await p.evaluate(() => JSON.parse(localStorage.getItem('coach-goals')).length);
  const c = await p.evaluate(() => ({ n: document.querySelectorAll('#objectifs .obj-item').length, h: Math.min(...[...document.querySelectorAll('#objectifs .obj-item [data-del], #objectifs .obj-item [data-edit]')].map((b) => b.getBoundingClientRect().height)) }));
  ok(c.n === n0 && c.h >= 44, `Objectifs : ${c.n} carte(s) d’objectif avec Modifier et Supprimer (${Math.round(c.h)} px)`);
  const d2 = new Date(Date.now() + 30 * 86400e3).toISOString().slice(0, 10);
  await p.click('#goalOpen'); await p.click('#goalCourse'); await p.fill('#gDate', d2); await p.selectOption('#gDist', '5000'); await p.selectOption('#gPrio', 'C'); await p.click('#gAdd'); await p.waitForTimeout(800);
  const n1 = await p.evaluate(() => JSON.parse(localStorage.getItem('coach-goals')).length);
  const i = await p.evaluate((d) => JSON.parse(localStorage.getItem('coach-goals')).findIndex((g) => g.date === d), d2);
  await p.click(`#objectifs [data-del="${i}"]`); await p.waitForTimeout(150);
  const arme = await p.evaluate((i) => document.querySelector(`#objectifs [data-del="${i}"]`)?.textContent, i);
  const n2 = await p.evaluate(() => JSON.parse(localStorage.getItem('coach-goals')).length);
  await p.click(`#objectifs [data-del="${i}"]`); await p.waitForTimeout(800);
  const n3 = await p.evaluate(() => JSON.parse(localStorage.getItem('coach-goals')).length);
  ok(n1 === n0 + 1 && /Confirmer|Confirm/.test(arme || '') && n2 === n1 && n3 === n0, `Objectifs : ajout puis suppression en deux appuis (${n0} → ${n1} → ${n3})`);
}
await go(p, 'plan'); await p.waitForSelector('#pushBtn', { timeout: 10000 });
// la page Plan : en-tête, semaine par semaine en cartes, rien d'autre (plus d'explications)
ok(!(await p.isVisible('#plan .lib')) && !(await p.isVisible('#plan .tabhead p')) && (await p.isVisible('#plan .phead .ph-kv')) && (await p.locator('#wkView .wstrip .ws-d').count()) === 7, 'Plan : en-tête (semaines, km, estimé) et bandeau de 7 jours, sans explications');
ok(await p.evaluate(() => [...document.querySelectorAll('#wkView .tile:not(.t-X)')].every((t) => /\bf-(facile|longue|seuil|vo2|course)\b/.test(t.className) && getComputedStyle(t, '::before').width === '4px')), 'Plan : chaque carte porte la couleur de sa famille de séance');
{ const vc = await p.evaluate(() => ({ ok: !!document.querySelector('#plan #volCard'), txt: document.querySelector('#plan #volCard .vol-l b')?.textContent || '', v: window.__A.plan.volume })); ok(vc.ok && /\d+ → \d+/.test(vc.txt) && vc.v && vc.v.vise > 0, `Plan : carte Volume (${vc.txt.trim()}, visé ${vc.v && vc.v.vise} km)`); }
// renfo intégré au plan : une ligne « + Renfo » sur les cartes du jour, retirée si on le décoche
{
  const rf = () => p.evaluate(() => document.querySelectorAll('#wkView .tl-renfo').length);
  const avec = await rf();
  await p.click('#rfPlan'); await p.waitForTimeout(400); const sans = await rf();
  await p.click('#rfPlan'); await p.waitForTimeout(400); const re = await rf();
  ok(avec > 0 && sans === 0 && re === avec && await p.isChecked('#rfPlan'), `Plan : renfo intégré aux cartes (${avec} cette semaine), retiré puis remis par l’interrupteur`);
}
const longOnSunday = await p.evaluate(() => window.__A.plan.W.filter((w) => w.phase !== 'course' && w.phase !== 'récup').every((w) => w.days.every((d, i) => d.k !== 'L' || i === 6) && w.days.every((d, i) => d.k === 'X' || [1, 3, 5, 6].includes(i))));
ok(longOnSunday, 'plan : séances seulement mardi, jeudi, samedi, dimanche ; sortie longue le dimanche');
await p.click('#pushBtn'); await p.click('[data-push-preview]'); await p.waitForSelector('#pushBox [data-push-go], #pushBox .err, #pushBox .chip.bad', { timeout: 30000 });
const prev = await p.locator('#pushBox .push-out').innerText(); ok(await p.isVisible('[data-push-go]'), 'Plan : séances vérifiées sans rien créer');
if (SHOTS) await p.locator('#pushBox').screenshot({ path: SHOTS + '/e2e_push.png' });
await p.click('[data-push-go]'); await p.waitForSelector('#pushBox .chip.ok', { timeout: 30000 });
const created = await (await fetch(MOCK + '/_created')).json();
ok(created.length > 0 && created.every((c) => /^\d{8}$/.test(c.date) && c.course.sections.length), `COROS a reçu ${created.length} séance(s) au bon format`);
if (!created.length) console.log(prev);
// Nolio : clé personnelle, puis envoi des séances (essai à blanc, puis création)
{
  await go(p, 'moi'); await p.evaluate(() => { const d = document.getElementById('advBox'); if (d) d.open = false; });
  await p.click('#nolioBtn'); await p.fill('#nKey', 'nolio_sk_e2etest1234'); await p.click('#nolioSave');
  await p.waitForFunction(() => !document.getElementById('nolioOff').hidden, null, { timeout: 15000 }).catch(() => {});
  ok(await p.isVisible('#nolioOff'), 'Nolio : clé vérifiée, compte connecté');
  await p.reload(); await p.waitForSelector('#report:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(1500);
  await go(p, 'plan'); await p.waitForSelector('#pushBtn', { timeout: 10000 }); await p.click('#pushBtn'); await p.click('[data-nolio-preview]');
  await p.waitForSelector('[data-push-sec="nolio"] [data-push-go], [data-push-sec="nolio"] .err, [data-push-sec="nolio"] .chip.bad', { timeout: 30000 });
  await p.click('[data-push-sec="nolio"] [data-push-go]'); await p.waitForSelector('[data-push-sec="nolio"] .chip.ok', { timeout: 30000 });
  const nl = await (await fetch(MOCK + '/_nolio')).json();
  ok(nl.length > 0 && nl.every((b) => b.sport === 'spt_run' && /^\d{4}-\d{2}-\d{2}$/.test(b.date_start)), `Nolio a reçu ${nl.length} séance(s) au bon format`);
  await p.click('#pushBtn');
  // le calendrier Nolio devient le plan, à l'identique ; déconnecter Nolio rend la main au plan Tempo
  await fetch(MOCK + '/_nolio/plan', { method: 'POST', body: '1' });
  await p.reload(); await p.waitForSelector('#report:not([hidden])', { timeout: 60000 });
  await p.waitForFunction(() => { try { return (JSON.parse(localStorage.getItem('coach-nolio-plan')) || {}).rows?.length === 4; } catch (e) { return false; } }, null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(800); await go(p, 'plan'); await p.waitForTimeout(500);
  const np = await p.evaluate(() => ({ nolio: !!window.__A.plan?.nolio, head: !!document.querySelector('#plan .nolio-head'), titres: [...document.querySelectorAll('#wkView .tile .tl-t')].map((t) => t.textContent.trim()), pushNolio: !!document.querySelector('[data-nolio-preview]'), pmode: !!document.querySelector('#plan [data-pmode]'), steps: (() => { const d = window.__A.plan.W.flatMap((w) => w.days).find((x) => x.title === 'VMA 6 × 1000 m'); return d && d.steps ? d.steps.length : 0; })() }));
  ok(np.nolio && np.head && np.titres.includes('Footing du coach') && np.titres.includes('VMA 6 × 1000 m') && !np.pushNolio && !np.pmode && np.steps === 2, `Nolio connecté : le plan affiché est celui de Nolio (${np.titres.filter((t) => t !== 'Repos').join(', ')}), séance structurée reprise`);
  { const acc = await p.evaluate(() => { const d = window.__A.plan.W[0].days.find((x, k) => new Date(window.__A.plan.W[0].t + k * 86400000).toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10)); return d ? d.title : null; }); ok(acc === 'Footing du coach', `Nolio : la séance du jour est celle de Nolio (${acc})`); }
  if (SHOTS) await p.locator('#plan').screenshot({ path: SHOTS + '/e2e_nolio_plan.png', animations: 'disabled' });
  await go(p, 'moi'); await p.click('#nolioOff'); await p.waitForTimeout(1200);
  await fetch(MOCK + '/_nolio/plan', { method: 'POST', body: '0' });
  ok(await p.evaluate(() => !window.__A.plan?.nolio && !!window.__A.plan?.mains?.length), 'Nolio déconnecté : le plan Tempo revient');
}

// plan dynamique : bascule, carte des ajustements, retour au plan statique
await go(p, 'plan');
ok(await p.isVisible('#plan [data-pmode="static"][aria-pressed="true"]'), 'plan statique par défaut');
await p.click('#plan [data-pmode="dynamic"]'); await p.waitForFunction(() => window.__A.plan.dynamic, null, { timeout: 10000 }); await p.waitForTimeout(400);
const adj = await p.evaluate(() => ({ items: (window.__A.plan.log || []).length, tiles: document.querySelectorAll('#plan .tile.adj').length }));
ok(true, `plan dynamique : ${adj.items} ajustement(s) expliqué(s), ${adj.tiles} séance(s) marquée(s) ↻ cette semaine`);
if (adj.tiles) { await p.click('#plan .tile.adj'); await p.waitForSelector('.cf-dos', { timeout: 3000 }); await p.waitForTimeout(800); ok(await p.isVisible('.cf-dos .adjbox'), 'séance ajustée : raison et séance prévue au dos de la carte'); await p.keyboard.press('Escape'); await p.waitForTimeout(800); }
if (SHOTS) await p.locator('#plan').screenshot({ path: SHOTS + '/e2e_dynamic.png', animations: 'disabled' });
await p.click('#plan [data-pmode="static"]'); await p.waitForTimeout(300);
ok(!(await p.evaluate(() => window.__A.plan.dynamic)) && (await p.evaluate(() => window.__A.plan.W.flatMap((w) => w.days).flatMap((d) => d.adj || []).filter((x) => !['bilan', 'météo'].includes(x.rule)).length)) === 0, 'retour au plan statique : aucun ajustement du plan dynamique (le bilan reste)');
await p.click('#plan [data-pmode="dynamic"]'); await p.waitForFunction(() => window.__A.plan.dynamic, null, { timeout: 10000 });

// renforcement : séances de la semaine, bibliothèque, variante selon le matériel
await go(p, 'renfo'); await p.waitForSelector('#renfo .rf-lib .rf-card');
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
await go(p, 'plan'); const rfTile = p.locator('#plan .tile:has(.tl-rf)').first();
if (await rfTile.count()) { await rfTile.click(); await p.waitForSelector('.cf-dos', { timeout: 3000 }); await p.waitForTimeout(800); ok(await p.isVisible('.cf-dos .renfo-day'), 'plan : séance de renforcement détaillée au dos de la carte'); await p.keyboard.press('Escape'); await p.waitForTimeout(800); }

const mkeys = new Set(); // phrases dites par la voix (course guidée), ajoutées au contrôle des traductions
// musculation (voir docs/AUDIT-MUSCU.md) : 8 questions, programme, séance guidée à la voix, saisie en un appui, repos,
// reprise d'une séance interrompue, historique et records ; la voix est lue par la synthèse du navigateur (journal __voix)
{
  const scanM = async () => { for (const k of await p.evaluate(() => window.__i18nScan())) mkeys.add(k); };
  await go(p, 'muscu'); await p.waitForSelector('#muscu .mq'); await scanM();
  await p.click('#muscu .mq-o:has-text("Prendre du muscle")'); await p.click('#muscu .mq-o:has-text("Intermédiaire")');
  await p.click('#muscu .mq-j[aria-label="Mardi"]'); await p.click('#mqSuite');
  await p.click('#muscu .mq-o:has-text("60 min")'); await p.click('#muscu .mq-o:has-text("Salle complète")');
  await p.click('#muscu .mq-c:has-text("Pectoraux")'); await scanM(); await p.click('#mqSuite');
  await p.click('#muscu .mq-c:has-text("Bas du dos")'); await p.click('#mqSuite');
  await p.click('#muscu .mq-o:has-text("Un peu")'); await scanM(); await p.click('#mqSuite');
  await p.waitForSelector('#msProchaine');
  const prog = await p.evaluate(() => { const m = JSON.parse(localStorage.getItem('coach-muscu')); return { jours: m.rep.jours, n: document.querySelectorAll('#muscu .mu-s').length, next: document.querySelector('#msProchaine h3').textContent, exos: document.querySelectorAll('#msProchaine .mu-exos li').length }; });
  ok(prog.jours.length === 4 && prog.n === 4 && prog.next === 'Haut du corps A' && prog.exos >= 5, `Muscu : 8 questions, programme haut/bas sur 4 jours, prochaine séance « ${prog.next} » (${prog.exos} exercices)`);
  for (let i = 0; i < 4; i++) { const b = p.locator('#muscu .mu-sh').nth(i); if ((await b.getAttribute('aria-expanded')) !== 'true') await b.click(); }
  const tous = await p.textContent('#muscu .mu-seances');
  ok(!/Squat à la barre|Soulevé de terre(?! sur)|Rowing à la barre|Développé militaire/.test(tous) && /Presse à cuisses/.test(tous), 'Muscu : gêne au bas du dos, ni squat à la barre ni soulevé de terre ni rowing barre (presse à la place)');
  await scanM();
  // séance guidée
  await p.click('#msDemarrer'); await p.waitForSelector('.ms[role="dialog"]'); await scanM();
  await p.click('#msGo'); await p.waitForSelector('#msFini');
  await p.waitForFunction(() => (window.__voix || []).some((t) => /^Haut du corps A\. \d+ exercices/.test(t)) && (window.__voix || []).some((t) => /Premier exercice\. Développé couché/.test(t)), null, { timeout: 15000 });
  ok(true, 'Muscu : la voix annonce la séance, le premier exercice, la série et la consigne');
  await scanM(); await p.click('#msFini'); await p.waitForSelector('.ms-ressenti'); await scanM();
  await p.click('.ms-r[data-rir="3"]'); await p.waitForSelector('.ms-anneau');
  const r1 = await p.evaluate(() => ({ t: document.querySelector('.ms-temps').textContent, v: window.__voix.slice(-1)[0] }));
  ok(/^[0-9]:[0-9]{2}$/.test(r1.t) && /Repos/.test(r1.v), `Muscu : série notée en un appui, repos lancé (${r1.t}), la voix dit « ${r1.v} »`);
  await scanM();
  await p.click('.ms-repos button:has-text("+30 s")'); const t30 = await p.textContent('.ms-temps');
  await p.click('#msPasse'); await p.waitForSelector('#msFini');
  await p.waitForFunction(() => (window.__voix || []).some((t) => /^C’est reparti\. Série 2 sur/.test(t)), null, { timeout: 5000 }).then(() => ok(true, `Muscu : +30 s (${t30}), repos passé, la voix annonce la série 2`), () => ok(false, 'Muscu : annonce de la série 2'));
  // remplacer l'exercice, puis quitter et reprendre plus tard
  await p.click('.ms-outils button:has-text("Remplacer")'); const alt = p.locator('.ms-alt .btn').first(); const altNom = (await alt.textContent()).trim(); await alt.click();
  await p.waitForFunction((n) => document.querySelector('.ms-exo')?.textContent === n, altNom, { timeout: 3000 }).then(() => ok(true, `Muscu : exercice remplacé par « ${altNom} » (gardé pour les prochaines fois)`), () => ok(false, 'Muscu : remplacement'));
  await p.click('#msFini'); await p.click('.ms-r[data-rir="2"]'); await p.waitForSelector('.ms-anneau');
  await p.click('.ms-top .ms-ico'); await p.click('.ms-quit button:has-text("Reprendre plus tard")'); await p.waitForSelector('#msReprendre');
  await p.click('#msReprendre'); await p.waitForSelector('.ms-anneau'); ok(true, 'Muscu : séance interrompue reprise au même endroit (repos en cours)');
  // série d'un exercice au poids du corps ou suivant ; puis fin de séance et bilan à la voix
  await p.click('#msPasse'); await p.waitForSelector('#msFini'); await p.click('.ms-outils button:has-text("Passer")'); await p.waitForTimeout(200);
  await p.click('.ms-top .ms-ico'); await p.click('.ms-quit button:has-text("Terminer et enregistrer")'); await p.waitForSelector('#msFin');
  await p.waitForFunction(() => (window.__voix || []).some((t) => /Séance terminée\. 2 séries/.test(t)), null, { timeout: 5000 }).then(() => ok(true, 'Muscu : bilan de fin de séance à la voix (2 séries)'), async () => ok(false, 'Muscu : bilan vocal ' + JSON.stringify(await p.evaluate(() => (window.__voix || []).slice(-3)))));
  await scanM(); if (SHOTS) await p.screenshot({ path: SHOTS + '/e2e_muscu_fin.png' });
  await p.click('#msFin'); await p.waitForSelector('#muscu .mu-hist li');
  const apres = await p.evaluate(() => ({ hist: document.querySelectorAll('#muscu .mu-hist li').length, recs: document.querySelectorAll('#muscu .mu-recs li').length, next: document.querySelector('#msProchaine h3').textContent, choix: Object.keys(JSON.parse(localStorage.getItem('coach-muscu-choix') || '{}')).length }));
  ok(apres.hist === 1 && apres.recs >= 1 && apres.next === 'Bas du corps A' && apres.choix === 1, `Muscu : séance dans l’historique, ${apres.recs} record(s), prochaine séance « ${apres.next} »`);
  await scanM();
  // téléphone : la séance guidée tient à 360 px
  await p.setViewportSize({ width: 360, height: 740 }); await p.click('#msDemarrer'); await p.click('#msGo'); await p.waitForSelector('#msFini');
  const debord = await p.evaluate(() => [...document.querySelectorAll('.ms *')].filter((e) => e.getBoundingClientRect().right > 361).map((e) => e.className).slice(0, 3));
  const cibles = await p.evaluate(() => [...document.querySelectorAll('.ms button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.textContent.trim()).slice(0, 3));
  ok(!debord.length && !cibles.length, `Muscu : séance guidée à 360 px sans débordement, boutons ≥ 44 px ${JSON.stringify(debord)} ${JSON.stringify(cibles)}`);
  if (SHOTS) await p.screenshot({ path: SHOTS + '/m_muscu_serie.png' });
  await p.click('.ms-top .ms-ico'); await p.click('.ms-quit button:has-text("Abandonner")'); await p.setViewportSize({ width: 1280, height: 900 });
  for (const k of await p.evaluate(() => [...(window.__voixCles || [])])) mkeys.add(k);
}

await go(p, 'moi'); await p.evaluate(() => { document.querySelector('#advBox').open = true; });
await p.click('#diagBtn'); await p.waitForTimeout(1500);
const diag = await p.locator('#syncDiag').innerText().catch(() => ''); ok(/coros_tools/.test(diag) || diag.split('\n').length >= 3, 'diagnostic affiché');

// 3. comptes, amis, groupes et défis
const createAccount = async (page, user) => {
  await go(page, 'equipe');
  await page.waitForSelector('#aUser', { timeout: 30000 });
  await page.fill('#aUser', user); await page.click('#aCreate');
  await page.waitForSelector('.trecovery .rcode', { timeout: 20000 }).catch(async (e) => { console.log('onglet Groupes :', (await page.textContent('#equipe')).replace(/\s+/g, ' ').slice(-500)); throw e; });
  const code = (await page.textContent('.trecovery .rcode')).trim();
  await page.click('#recDone'); await page.waitForSelector('.tprofile .tp-user', { timeout: 15000 });
  return code;
};
await go(p, 'equipe'); await p.waitForSelector('.tprofile .tp-user', { timeout: 30000 });
ok((await p.textContent('.tp-user')).trim() === 'julien', 'onglet Groupes : le compte créé à l’accueil');
const png = await p.screenshot({ clip: { x: 0, y: 0, width: 300, height: 300 } });
await p.setInputFiles('#tPhoto', { name: 'moi.png', mimeType: 'image/png', buffer: png });
await p.waitForSelector('.tprofile img.ava', { timeout: 15000 });
ok(true, 'photo de profil enregistrée');
await p.fill('#tNew', 'Les Liégeois'); await p.click('#tCreate');
await p.waitForSelector('.tboardcard', { timeout: 30000 });
const code = (await p.textContent('.tgroups .actions .mono')).trim();
ok(/^[A-Za-z0-9_-]{8,24}$/.test(code), 'groupe créé, code : ' + code);

// déconnexion puis reconnexion par passkey sur le même téléphone
await p.click('#tLogout'); await p.waitForSelector('#pkLogin', { timeout: 15000 });
await p.click('#pkLogin'); await p.waitForSelector('.tprofile .tp-user', { timeout: 20000 }); await p.waitForSelector('.tboardcard', { timeout: 20000 }).catch(() => {});
ok((await p.textContent('.tp-user')).trim() === 'julien' && (await p.isVisible('.tboardcard')), 'reconnexion par passkey : même compte, même groupe');

// Sarah : un autre téléphone, arrivée par le lien d'invitation
const q = await newPhone(); await q.goto(APP + '?team=' + encodeURIComponent(code)); await q.waitForSelector('#connectActions:not([hidden])');
await connectCoros(q); await q.waitForSelector('#report:not([hidden])', { timeout: 180000 });
await q.waitForSelector('#onbUser', { timeout: 30000 }); await q.fill('#onbUser', 'sarah'); await q.click('#onbCreate');
await q.waitForSelector('.trecovery .rcode', { timeout: 20000 }); await q.click('#recDone');
await q.waitForSelector('.bsheet', { timeout: 10000 }); await q.click('.bsheet-x'); await q.waitForFunction(() => !document.querySelector('.bsheet'));
ok(await q.isVisible('#equipe:not([hidden])'), 'lien d’invitation : onglet Groupes ouvert tout seul');
await q.waitForSelector('.tinvite', { timeout: 30000 });
ok(/Les Liégeois/.test(await q.textContent('.tinvite')), 'invitation par lien affichée une fois le compte créé');
await q.click('.tinvite button:has-text("Ignorer")'); await q.waitForFunction(() => !document.querySelector('.tinvite'), null, { timeout: 10000 });
const st2 = (await q.textContent('#srcStatus')).replace(/\s+/g, ' ');
ok(/COROS · connecté/.test(st2) && /Garmin · non configuré/.test(st2), 'Sarah : compte séparé, sans la clé Garmin de Julien');

// amis : Julien cherche Sarah, elle accepte ; puis il l'invite dans son groupe
await p.fill('#fSearch', 'sar'); await p.waitForSelector('[data-add="sarah"]', { timeout: 10000 }); await p.click('[data-add="sarah"]');
await p.waitForSelector('.tfriends .chip:has-text("demande envoyée")', { timeout: 10000 });
await go(q, 'forme'); await go(q, 'equipe');
await q.waitForSelector('[data-accept="julien"]', { timeout: 15000 }); await q.click('[data-accept="julien"]');
await q.waitForSelector('.tfriends .flist b:has-text("julien")', { timeout: 10000 });
ok(true, 'amis : demande envoyée par Julien, acceptée par Sarah');
await go(p, 'forme'); await go(p, 'equipe'); await p.waitForSelector('#tInvite', { timeout: 15000 });
await p.click('#tInvite'); await p.waitForSelector('.tpick input[type=checkbox]', { timeout: 10000 });
await p.check('.tpick input[type=checkbox]'); await p.click('#tSendInv'); await p.waitForSelector('.tgroups .ok-txt', { timeout: 10000 });
await go(q, 'forme'); await go(q, 'equipe');
await q.waitForSelector('[data-ginv]', { timeout: 15000 });
ok(/julien/.test(await q.textContent('.tinvite')), 'Sarah reçoit l’invitation de Julien dans le groupe');
await q.click('[data-ginv]'); await q.waitForSelector('.tboardcard', { timeout: 30000 });

// scores calculés par le serveur à l'ouverture de l'onglet : on attend que les deux soient classés
const podiumOf = async (page) => page.evaluate(() => [...document.querySelectorAll('.podium .pod')].map((x) => [x.className.match(/p\d/)[0], x.querySelector('b').textContent, x.querySelector('.pod-pct').textContent.trim()]));
let pod = [];
for (let i = 0; i < 30; i++) {
  await go(p, 'forme'); await go(p, 'equipe'); await p.waitForTimeout(1500);
  pod = await podiumOf(p); if (pod.filter(([, n]) => n !== '—').length >= 2) break;
}
const first = pod.find(([c]) => c === 'p1') || [], second = pod.find(([c]) => c === 'p2') || [];
ok(first[1] === 'julien' && second[1] === 'sarah', `Most Improved : 1er ${first[1]} ${first[2]}, 2e ${second[1]} ${second[2]}`);
ok(await p.isVisible('.p1 .pod-fig svg.corps') && (await p.locator('.p1 .pod-fig image').count()) === 1, 'bonhomme en allumettes à la photo de Julien sur la première marche');
if (SHOTS) await p.locator('.tboardcard').screenshot({ path: SHOTS + '/e2e_podium.png', animations: 'disabled' });
await p.click('.tch [data-ch="km"]'); await p.waitForTimeout(300);
const km = await podiumOf(p); const kmTop = km.filter(([, n]) => n !== '—');
// le 1er du mois (UTC), personne n'a encore couru ce mois-ci : podium vide attendu
const premier = new Date().getUTCDate() === 1;
ok((premier && !kmTop.length) || (kmTop.length >= 1 && kmTop.every(([, , v]) => /km$/.test(v))), 'défi kilomètres du mois : ' + (premier && !kmTop.length ? 'podium vide le 1er du mois' : '') + kmTop.map(([c, n, v]) => `${c} ${n} ${v}`).join(', '));
await p.click('.tch [data-ch="days"]'); await p.waitForTimeout(300);
{ const pod = (await podiumOf(p)).filter(([, n]) => n !== '—'); ok((premier && !pod.length) || pod.some(([, , v]) => /jours?$/.test(v)), 'défi régularité : jours courus'); }
if (SHOTS) await p.locator('.tboardcard').screenshot({ path: SHOTS + '/e2e_defi_jours.png', animations: 'disabled' });
await p.click('.tch [data-ch="mir"]');
await q.waitForTimeout(6000);
const redraws = await q.evaluate(() => new Promise((ok) => { let n = 0; const o = new MutationObserver((m) => { n += m.length; }); o.observe(document.querySelector('#equipe'), { childList: true, subtree: true }); setTimeout(() => { o.disconnect(); ok(n); }, 3000); }));
ok(redraws === 0, `onglet stable une fois chargé (${redraws} modification(s) en 3 s)`);
if (SHOTS) { await q.setViewportSize({ width: 390, height: 844 }); await q.waitForTimeout(800); await q.locator('#equipe').screenshot({ path: SHOTS + '/e2e_groupes_mobile.png', animations: 'disabled' }); }
await q.context().close();

// téléphone perdu : le code de secours rend le compte sur un nouveau téléphone
const r3 = await newPhone();  await r3.goto(APP); await r3.waitForSelector('#connectActions:not([hidden])');
ok(await r3.isVisible('#acctLogin #pkLoginP'), 'téléphone neuf : « Déjà un compte ? » sur l’écran d’accueil');
await r3.click('#acctLogin button:has-text("J’ai perdu mon téléphone")'); await r3.fill('#recCodeP', recJulien.toLowerCase());
await r3.click('#acctLogin button:has-text("Retrouver mon compte")');
await r3.waitForSelector('.trecovery .rcode', { timeout: 20000 });
const rec2 = (await r3.textContent('.trecovery .rcode')).trim();
await r3.click('#recDone');
await r3.waitForSelector('#report:not([hidden])', { timeout: 180000 }); // la montre de Julien est déjà reliée au compte : ses sorties arrivent
await go(r3, 'equipe'); await r3.waitForSelector('.tprofile .tp-user', { timeout: 15000 });
await r3.waitForSelector('.tboardcard', { timeout: 15000 }).catch(() => {});
await r3.waitForSelector('.tboardcard', { timeout: 15000 }).catch(() => {});
ok((await r3.textContent('.tp-user')).trim() === 'julien' && rec2 !== recJulien && (await r3.isVisible('.tboardcard')), 'code de secours : compte, montre et groupe retrouvés, nouveau code donné');
const back = await r3.evaluate(() => { const a = JSON.parse(localStorage.getItem('coach-anam') || '{}'); return { done: !!a._done, inj: (a['inj.list'] || []).map((x) => x.zone).join(), days: (a['life.days'] || []).join() }; });
ok(back.done && back.inj === 'achille' && back.days.length > 0 && !(await r3.isVisible('.bsheet')), 'nouveau téléphone : bilan déchiffré avec le code de secours, rien à refaire');
await r3.context().close();

// nutrition : repas du jour selon la séance, recettes adaptées au régime, liste de courses, test de transpiration
await go(p, 'nutrition'); await p.waitForSelector('#nutrition .nu-meal', { timeout: 10000 });
const nu = await p.evaluate(() => ({ meals: document.querySelectorAll('#nutrition .nu-meals .nu-meal').length, kpi: document.querySelector('#nutrition .nu-kpis b')?.textContent }));
ok(nu.meals >= 4 && /g$/.test(nu.kpi || ''), `nutrition : ${nu.meals} repas aujourd’hui, glucides ${nu.kpi}`);
await p.click('#nutrition .nu-meals .nu-mhead'); ok(await p.isVisible('#nutrition .nu-ing'), 'nutrition : recette avec ingrédients et portions');
{
  const avant = await p.evaluate(() => [...document.querySelectorAll('#nutrition .nu-meals .nu-dish')].map((x) => x.textContent));
  await p.click('#nutrition .nu-meals [data-autre]'); await p.waitForTimeout(300);
  const apres = await p.evaluate(() => [...document.querySelectorAll('#nutrition .nu-meals .nu-dish')].map((x) => x.textContent));
  ok(apres[0] !== avant[0] && apres.slice(1).join() === avant.slice(1).join() && new Set(apres).size === apres.length, `nutrition : « Autre idée » remplace « ${avant[0]} » par « ${apres[0]} », le reste ne bouge pas`);
}
await p.click('#nutrition [data-nview="reglages"]'); await p.click('#nutrition [data-diet="vegan"]');
await p.click('#nutrition [data-nview="recettes"]'); await p.fill('#nutrition .nu-filter input', 'porridge'); await p.click('#nutrition .nu-lib .nu-mhead');
const vg = await p.textContent('#nutrition .nu-lib .nu-ing');
ok(/Boisson soja/.test(vg) && !/Lait demi/.test(vg) && /Sirop d’érable/.test(vg), 'nutrition : régime végétalien, recette adaptée (boisson soja, sirop d’érable)');
await p.click('#nutrition [data-nview="semaine"]'); ok((await p.locator('#nutrition .nu-shop li').count()) > 10, 'nutrition : liste de courses de la semaine');
await p.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:8787' }).catch(() => {});
await p.click('#nuCopy'); await p.waitForSelector('#nutrition .nu-copied');
{ const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => '')); ok(/Liste copiée/.test(await p.textContent('#nutrition .nu-copied')) && /^Liste de courses\n\n- .+ : \d/.test(clip), 'nutrition : « Copier la liste » met la liste de courses dans le presse-papiers'); }
// poids de forme : cible refusée si trop basse, projection et date, pesée, « Objectif atteint » remet le plan normal
{
  const anam0 = await p.evaluate(() => { const v = localStorage.getItem('coach-anam'); const a = JSON.parse(v || '{}'); a['goal.focus'] = 'poids'; localStorage.setItem('coach-anam', JSON.stringify(a)); return v; });
  await p.reload(); await p.waitForSelector('#report:not([hidden])', { timeout: 60000 }); await go(p, 'nutrition'); await p.waitForSelector('#nutrition .nu-meal', { timeout: 10000 });
  ok(await p.isVisible('#nuPropose'), 'bilan « Perdre du poids » : le mode Poids de forme est proposé');
  await p.click('#nuPropose'); await p.waitForSelector('#nutrition .nu-poids');
  ok(/58,5 à 79 kg|\d+,?\d* à \d+,?\d* kg/.test(await p.textContent('#nutrition .nu-oms')), 'poids de forme : zone de l’OMS affichée en kilos pour la taille');
  await p.evaluate((v) => { if (v) localStorage.setItem('coach-anam', v); }, anam0);
  await p.fill('#nutrition .nu-poids input', '45'); await p.waitForTimeout(150);
  const bas = await p.evaluate(() => ({ err: !!document.querySelector('#nutrition .nu-poids .err'), dis: document.querySelector('#poidsGo').disabled }));
  await p.fill('#nutrition .nu-poids input', '61,5'); await p.waitForTimeout(150); await p.click('#poidsGo'); await p.waitForSelector('#nutrition .nu-chart');
  const pr = await p.evaluate(() => ({ date: document.querySelector('#nutrition .nu-date')?.textContent || '', pts: document.querySelectorAll('#nutrition .nu-chart .recale').length }));
  await p.fill('#nutrition .nu-poids input', '63,4'); await p.click('#poidsPese'); await p.waitForTimeout(200);
  const pes = await p.locator('#nutrition .nu-chart .pt').count();
  await p.click('#nutrition [data-nview="jour"]'); await p.waitForTimeout(200);
  const days = await p.evaluate(() => document.querySelector('#nutrition')?.textContent || '');
  ok(bas.err && bas.dis && /\d{4}/.test(pr.date) && pr.pts === 1 && pes === 1, `poids de forme : 45 kg refusé (IMC), 61,5 kg accepté, date estimée ${pr.date.trim()}, pesée affichée`);
  await p.setViewportSize({ width: 360, height: 780 }); await p.click('#nutrition [data-nview="poids"]'); await p.waitForTimeout(300);
  const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (SHOTS) await p.locator('#nutrition .nu-poids').screenshot({ path: SHOTS + '/e2e_poids.png' });
  ok(over <= 0, `poids de forme : rien ne dépasse à 360 px (${over} px)`);
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.click('#poidsAtteint'); await p.waitForTimeout(200);
  const fin = await p.evaluate(() => ({ bravo: /objectif atteint/i.test(document.querySelector('#nutrition .nu-poids h3')?.textContent || ''), obj: JSON.parse(localStorage.getItem('coach-poids') || '{}').obj }));
  ok(fin.bravo && fin.obj == null, '« Objectif atteint » : plan alimentaire normal remis');
  void days;
}
await p.click('#nutrition [data-nview="eau"]'); const inp = p.locator('#nutrition .nu-form input');
await inp.nth(0).fill('70'); await inp.nth(1).fill('69,2'); await inp.nth(2).fill('300'); await inp.nth(3).fill('60'); await p.click('#nuSweat');
ok(/1,1 L\/h/.test(await p.textContent('#nutrition')), 'nutrition : taux de transpiration mesuré (1,1 L/h) et enregistré');
await p.click('#nutrition [data-nview="reglages"]'); await p.click('#nutrition [data-diet="omnivore"]'); await p.click('#nutrition [data-nview="jour"]');
if (SHOTS) await p.locator('#nutrition').screenshot({ path: SHOTS + '/e2e_nutrition.png' });
// captures sur téléphone : les écrans principaux avec la nouvelle navigation
if (SHOTS) {
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
  for (const id of ['forme', 'plan', 'stats', 'nutrition', 'equipe', 'moi']) { await go(p, id); await p.waitForTimeout(500); await p.screenshot({ path: `${SHOTS}/m_${id}.png` }); }
  await p.setViewportSize({ width: 1280, height: 900 });
}
// mise en page sur téléphone : aucun élément ne dépasse de l'écran (hors zones prévues pour défiler)
{
  await p.setViewportSize({ width: 360, height: 780 }); const over = [];
  for (const id of ['forme', 'evolution', 'progresser', 'projections', 'stats', 'labo', 'details', 'reference', 'objectifs', 'plan', 'renfo', 'equipe', 'nutrition', 'moi', 'methode', 'sources']) {
    await go(p, id); await p.waitForTimeout(400);
    over.push(...(await p.evaluate((id) => {
      const W = document.documentElement.clientWidth; const out = [];
      const scrolls = (el) => { for (let x = el.parentElement; x; x = x.parentElement) { const o = getComputedStyle(x).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return true; } return false; };
      for (const el of document.querySelectorAll(`#${id} *`)) { const r = el.getBoundingClientRect(); if (!r.width || r.right <= W + 1 || scrolls(el)) continue; out.push(`${id}: ${el.tagName.toLowerCase()}.${String(el.className.baseVal ?? el.className).split(' ')[0]} ${Math.round(r.right)}px`); }
      return out.slice(0, 4);
    }, id)));
  }
  if (over.length) console.log(over.join('\n'));
  ok(over.length === 0, `mise en page téléphone (360 px) : ${over.length} élément(s) qui dépassent de l’écran`);
  await p.setViewportSize({ width: 1280, height: 900 });
}
// Accueil : le corps en jauge, six cases, la météo en dernier sans tableau, une fiche courte, le détail dans Progrès
{
  await p.setViewportSize({ width: 360, height: 780 }); await go(p, 'forme'); await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('#forme .ac-plusd'); if (d?.open) d.querySelector('summary').click(); }); await p.waitForTimeout(150);
  const ordre = await p.evaluate(() => [...document.querySelector('#forme .ac').children].map((e) => e.className.split(' ')[0] || e.id).slice(0, 4).join(','));
  ok(/ac-hello,card,ac-ligne/.test(ordre) && !(await p.isVisible('#forme .ac-case')), `Accueil épuré : bonjour, séance, ligne d’état, le reste replié (${ordre})`);
  await p.click('#forme .ac-plusd summary'); await p.waitForTimeout(200);
  const h = await p.evaluate(() => ({
    anneau: !!document.querySelector('#forme .ac-ligne.ac-verdict b'), n: document.querySelectorAll('#forme .ac-case').length,
    min: Math.min(...[...document.querySelectorAll('#forme .ac-case')].map((b) => b.getBoundingClientRect().height)),
    table: !!document.querySelector('#forme table'), last: document.querySelector('#forme .ac-pd')?.lastElementChild?.id,
  }));
  ok(h.anneau && h.n === 6 && h.min >= 44, `Accueil : ligne de disponibilité et ${h.n} cases dépliées (plus petite ${Math.round(h.min)} px)`);
  ok(!h.table && !(await p.isVisible('#ac-meteo')), 'Accueil : aucun tableau');
  await p.locator('#forme .ac-case').first().click(); await p.waitForSelector('.ac-fiche', { timeout: 5000 });
  ok(await p.isVisible('.ac-fiche') && /Voir le détail/.test(await p.textContent('.ac-fiche')), 'Accueil : toucher une case ouvre sa fiche');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  ok((await p.locator('.ac-fiche').count()) === 0, 'Accueil : Échap ferme la fiche');
  await p.locator('#forme .ac-verdict').click(); await p.waitForSelector('.ac-fiche');
  ok(/Disponibilité|Readiness/.test(await p.textContent('.ac-fiche')) && /\[\d+\]/.test(await p.textContent('.ac-fiche')), 'Accueil : « Pourquoi ? » ouvre le calcul du verdict avec ses sources');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // la fiche ouverte survit à un changement de langue (la page est redessinée)
  await p.locator('#forme .ac-case').first().click(); await p.waitForSelector('.ac-fiche');
  await p.evaluate(() => document.querySelector('[data-lang="en"]').click()); await p.waitForTimeout(700);
  ok((await p.locator('.ac-fiche').count()) === 1 && /See the detail/.test(await p.textContent('.ac-fiche')), 'Accueil : fiche ouverte, langue changée : fiche toujours là, traduite');
  await p.evaluate(() => document.querySelector('[data-lang="fr"]').click()); await p.waitForTimeout(700);
  await p.waitForSelector('.ac-fiche'); await p.click('.ac-fiche .btn');
  await p.waitForTimeout(600);
  ok(await p.isVisible('#details') && !(await p.isVisible('#forme')), 'Accueil : « Voir le détail » ouvre la page Détails');
  ok(await p.evaluate(() => { const r = document.getElementById('d-fraicheur')?.getBoundingClientRect(); return !!r && r.top >= 0 && r.bottom <= innerHeight; }), 'Accueil : « Voir le détail » amène à la carte Fraîcheur');
  await p.setViewportSize({ width: 1280, height: 900 }); await go(p, 'forme');
}
// Séances de piste : chaque semaine de travail en compte au moins une, écrite en tours de 400 m
{
  const r = await p.evaluate(() => { const W = window.__A.plan.W.filter((w) => ['développement', 'spécifique', 'affûtage'].includes(w.phase)); const avec = W.filter((w) => w.days.some((d) => d.piste)); const ex = window.__A.plan.W.flatMap((w) => w.days).find((d) => d.piste); return { n: W.length, avec: avec.length, det: ex ? ex.det : '', titre: ex ? ex.title : '' }; });
  ok(r.n > 0 && r.avec / r.n >= 0.8 && /tour/.test(r.det), `Piste : ${r.avec} semaines de travail sur ${r.n} ont une séance de piste (« ${r.titre} » : ${r.det.slice(0, 70)}…)`);
  await go(p, 'plan'); await p.waitForTimeout(500);
  ok((await p.locator('#wkView .tl-piste').count()) >= 0 && (await p.evaluate(() => [...document.querySelectorAll('#plan .tile')].every((t) => !t.querySelector('.tl-piste') || /piste/i.test(t.querySelector('.tl-piste').textContent)))), 'Piste : les cartes de piste portent la pastille « piste »');
  // sans accès à une piste : mêmes séances sur route, courtes répétitions au temps, puis retour à la piste
  await p.click('#pistePlan'); await p.waitForTimeout(800);
  const rt = await p.evaluate(() => { const D = window.__A.plan.W.flatMap((w) => w.days); const r = D.filter((d) => d.route); return { piste: D.filter((d) => d.piste).length, route: r.length, titre: r[0]?.title || '', det: r[0]?.det || '', chips: document.querySelectorAll('#wkView .tl-piste').length }; });
  ok(rt.piste === 0 && rt.route >= r.avec && /sur route/.test(rt.titre) && !/\btours?\b|au tour/.test(rt.det) && rt.chips === 0, `Sans piste : ${rt.route} séances passées sur route (« ${rt.titre} » : ${rt.det.slice(0, 70)}…)`);
  await p.click('#pistePlan'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => window.__A.plan.W.flatMap((w) => w.days).some((d) => d.piste)), 'Accès à une piste rétabli : séances de piste revenues');
}
// Agenda de la semaine : la carte se retourne, les jours s'échangent (glisser ou « Changer de jour »)
const pkeys = new Set();
{
  await go(p, 'plan'); await p.waitForTimeout(600);
  const titres = () => p.evaluate(() => [...document.querySelectorAll('#wkView .tile')].map((t) => (t.querySelector('.tl-t')?.textContent || '').trim() + '|' + (t.querySelector('.tl-km')?.textContent || '').trim()));
  const t0 = await titres();
  const libres = await p.evaluate(() => [...document.querySelectorAll('#wkView .tile')].map((t, i) => (t.querySelector('.tl-grip') ? i : -1)).filter((i) => i >= 0));
  ok(t0.length === 7 && libres.length >= 3, `Agenda : 7 cartes, ${libres.length} avec poignée de déplacement`);
  ok((await p.locator('#wkView .detail').count()) === 0, 'Agenda : le détail n’est plus affiché sous les cartes');
  const ordre = await p.evaluate(() => [...document.querySelector('#plan').children].map((e) => (e.id === 'wkCard' ? 'cartes' : e.classList.contains('clair') ? 'clair' : e.classList.contains('planhero') ? 'objectif' : e.classList.contains('tabhead') ? 'titre' : '')).filter(Boolean));
  ok(ordre[0] === 'titre' && ordre[1] === 'objectif' && ordre[2] === 'cartes' && ordre.indexOf('clair') > 2, 'Plan : l’objectif, puis les cartes de la semaine, puis les explications (' + ordre.join(' › ') + ')');
  const [a, b2] = libres;
  // 1. la carte se retourne : le dos porte le détail
  await p.locator(`#wkView .tile[data-slot="${a}"]`).click(); await p.waitForSelector('.cf-carte', { timeout: 3000 }); await p.waitForTimeout(1000);
  const f = await p.evaluate(() => ({ m: getComputedStyle(document.querySelector('.cf-inner')).transform, dos: !!document.querySelector('.cf-dos .dgrid'), txt: document.querySelector('.cf-dos')?.textContent || '' }));
  ok(f.m.startsWith('matrix3d(-1') && f.dos && /Pourquoi|Why/.test(f.txt), 'Agenda : la carte s’est retournée, le détail est au dos');
  for (const k of await p.evaluate(() => window.__i18nScan())) pkeys.add(k);
  // 2. « Changer de jour » : échange avec un autre jour
  await p.locator(`.cf-dos .mv[data-mv="${b2}"]`).click(); await p.waitForTimeout(1300);
  const t1 = await titres();
  ok(t1[a] === t0[b2] && t1[b2] === t0[a] && (await p.locator('.cf-carte').count()) === 0, 'Agenda : « Changer de jour » échange les deux séances et referme la carte');
  ok(await p.isVisible('#wkView [data-ordre-reset]') && (await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('coach-ordre') || '{}')).length)) === 1, 'Agenda : l’ordre choisi est gardé, « Remettre l’ordre prévu » apparaît');
  // 3. glisser la poignée d'une carte sur une autre
  await go(p, 'forme'); await go(p, 'plan'); await p.waitForTimeout(500);
  const c = libres[libres.length - 1], d2 = libres[1];
  await p.locator('#wkView .tiles').evaluate((el) => el.scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
  const gb = await p.locator(`#wkView .tile[data-slot="${c}"] .tl-grip`).boundingBox(); const tb = await p.locator(`#wkView .tile[data-slot="${d2}"]`).boundingBox();
  const avant = await titres();
  await p.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2); await p.mouse.down(); await p.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(900);
  const t2 = await titres();
  ok(t2[c] === avant[d2] && t2[d2] === avant[c], 'Agenda : on glisse une carte sur un autre jour, les deux séances échangent leur place');
  // 4. remettre l'ordre prévu
  await p.click('#wkView [data-ordre-reset]'); await p.waitForTimeout(600);
  const t3 = await titres(); ok(JSON.stringify(t3) === JSON.stringify(t0), 'Agenda : « Remettre l’ordre prévu » rétablit la semaine');
  // 5. à 360 px la carte tient dans l'écran
  await p.setViewportSize({ width: 360, height: 780 }); await p.waitForTimeout(300);
  await p.locator('#wkView .tile').first().click(); await p.waitForSelector('.cf-carte'); await p.waitForTimeout(1000);
  const r = await p.evaluate(() => { const b = document.querySelector('.cf-carte').getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: innerWidth, h: innerHeight }; });
  ok(r.l >= 0 && r.r <= r.w + 1 && r.t >= 0 && r.b <= r.h + 1, 'Agenda : à 360 px la carte retournée tient dans l’écran');
  await p.keyboard.press('Escape'); await p.waitForTimeout(900); await p.setViewportSize({ width: 1280, height: 900 }); await go(p, 'forme');
}
// Accueil (refonte Nuit) : la photo de profil en avatar, l'anneau de disponibilité rempli selon le score
{
  await p.setViewportSize({ width: 360, height: 780 }); await go(p, 'forme'); await p.waitForTimeout(600);
  await p.evaluate(() => { localStorage.setItem('coach-photo', JSON.stringify('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==')); window.dispatchEvent(new CustomEvent('profil:change')); });
  await p.waitForSelector('#forme .ac-hello .ac-av svg.tete-av image', { timeout: 5000 }).catch(() => {});
  ok(await p.isVisible('#forme .ac-hello .ac-av svg.tete-av image'), 'Accueil : ta photo en avatar à côté du bonjour');
  const an = await p.evaluate(() => { const l = document.querySelector('#forme .ac-ligne'); return { sc: +l?.querySelector('b')?.textContent, h: l?.getBoundingClientRect().height || 0 }; });
  ok(an.sc > 0 && an.h >= 44 && an.h < 90, `Accueil : disponibilité ${an.sc} sur une ligne (${Math.round(an.h)} px)`);
  if (SHOTS) await p.screenshot({ path: SHOTS + '/m_accueil.png' });
  await p.evaluate(() => { localStorage.removeItem('coach-photo'); window.dispatchEvent(new CustomEvent('profil:change')); }); await p.waitForTimeout(400);
  await p.setViewportSize({ width: 1280, height: 900 });
}
// Le coach parle, le corps vit, les colonnes 3D de l'Évolution
{
  await go(p, 'forme'); await p.waitForTimeout(500);
  const c = await p.evaluate(() => ({ txt: (document.querySelector('#forme .ac-coach .ac-bt')?.textContent || '').trim(), orb: !!document.querySelector('#forme .ac-orb .core') }));
  ok(c.txt.length > 20 && c.orb && !/NaN|undefined/.test(c.txt), `Coach : « ${c.txt.slice(0, 60)}… », orbe animé`);
  const t0 = c.txt; const autre = await p.locator('#forme .ac-coach .ac-link').first();
  if (await autre.count()) { await autre.click(); await p.waitForTimeout(500); }
  await go(p, 'evolution'); await p.waitForTimeout(1700);
  const b = await p.evaluate(() => ({ n: document.querySelectorAll('#evolution .b3d-c').length, h: Math.max(...[...document.querySelectorAll('#evolution .b3d-c .f')].map((e) => e.getBoundingClientRect().height || 0)), cap: !!document.querySelector('#evolution .b3d-card') }));
  ok(b.cap && b.n >= 4 && b.h >= 30, `Évolution : ${b.n} colonnes 3D, la plus haute fait ${Math.round(b.h)} px (3D bien déployée)`);
  await go(p, 'forme');
}
// Course guidée à la voix (cadre commun des séances en direct) : étapes, voix, pause, enchaînement, bilan ; le temps est
// accéléré (×10) pour le test. Puis Progrès › Forme : la courbe sur 12 semaines en tête de page.
{
  await p.setViewportSize({ width: 360, height: 780 });
  await p.evaluate(() => { window.__voix = []; window.__liveAccel = 10; window.__lancerCourse('Seuil d’essai', [{ genre: 'echauffement', label: 'Échauffement', dureeS: 20 }, { genre: 'effort', label: 'Seuil', dureeS: 40, allure: [274, 280], rep: [1, 2] }, { genre: 'recup', label: 'Récupération', dureeS: 10 }, { genre: 'effort', label: 'Seuil', dureeS: 40, allure: [274, 280], rep: [2, 2] }]); });
  await p.waitForSelector('.lv[role="dialog"] #lvGo');
  const intro = await p.evaluate(() => document.querySelectorAll('.lv .lv-liste li').length);
  await p.click('#lvGo');
  await p.waitForFunction(() => (window.__voix || []).some((t) => /^Seuil d’essai\. Échauffement\. 20 secondes/.test(t)), null, { timeout: 5000 }).catch(() => {});
  await p.waitForFunction(() => (window.__voix || []).some((t) => /^Seuil 1 sur 2\. 40 secondes\. Allure 4:37 du kilomètre/.test(t)), null, { timeout: 8000 }).catch(() => {});
  const v1 = await p.evaluate(() => window.__voix.join(' | '));
  ok(intro === 4 && /Seuil 1 sur 2\. 40 secondes\. Allure 4:37/.test(v1), `Course guidée : 4 étapes, la voix annonce l’étape et l’allure (${v1.slice(0, 90)}…)`);
  await p.click('#lvPause'); await p.waitForTimeout(150); const avant = await p.textContent('.lv-gros'); await p.waitForTimeout(1200); const apres = await p.textContent('.lv-gros');
  ok(avant === apres && (await p.textContent('#lvPause')).trim() === 'Reprendre', `Course guidée : la pause arrête le chrono (${avant})`);
  const dpx = await p.evaluate(() => [...document.querySelectorAll('.lv *')].filter((e) => e.getBoundingClientRect().right > 361).length);
  if (SHOTS) await p.screenshot({ path: SHOTS + '/m_course_guidee.png' });
  await p.click('#lvPause');
  await p.waitForSelector('#lvFin', { timeout: 20000 }).catch(() => {});
  const v2 = await p.evaluate(() => window.__voix.join(' | '));
  ok(await p.isVisible('#lvFin') && /Dans 10 secondes : récupération/.test(v2) && /Séance terminée\. \d+ minutes\. Toutes les étapes faites, bravo/.test(v2) && !dpx, `Course guidée : alerte avant la récup, enchaînement, bilan vocal, rien ne dépasse à 360 px`);
  await p.click('#lvFin'); await p.evaluate(() => { window.__liveAccel = 1; });
  await go(p, 'details'); await p.waitForSelector('#details .fo', { timeout: 5000 }).catch(() => {});
  await p.evaluate(() => Promise.all(document.getAnimations().filter((x) => x.effect?.getTiming?.().iterations !== Infinity).map((x) => x.finished.catch(() => {})))); // l'onglet entre en glissant (.tab, 0,55 s)
  const fo = await p.evaluate(() => ({ n: document.querySelector('#details .fo-n b')?.textContent, ctl: document.querySelector('#details .fo-ctl')?.getAttribute('d')?.length || 0, ph: document.querySelector('#details .fo-phrase')?.textContent || '', t: document.querySelectorAll('#details .fo-t li').length, over: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
  ok(+fo.n > 0 && fo.ctl > 200 && fo.ph.length > 20 && fo.t === 4 && fo.over <= 0, `Progrès › Forme : forme ${fo.n} sur 12 semaines, courbe, « ${fo.ph.slice(0, 40)}… », 4 temps estimés`);
  if (SHOTS) await p.screenshot({ path: SHOTS + '/m_forme12.png' });
  for (const k of await p.evaluate(() => window.__i18nScan())) mkeys.add(k);
  await p.setViewportSize({ width: 1280, height: 900 });
}
// Objectifs : on arrive sur la ligne du temps, un bouton ajoute un objectif, le formulaire est caché au départ
{
  await go(p, 'objectifs'); await p.waitForTimeout(500);
  const o = await p.evaluate(() => { const t = document.querySelector('#objectifs #chTimeline'), f = document.querySelector('#objectifs #goalForm'); return { tl: !!t, hidden: !!f && f.hidden, before: !!t && !!f && !!(t.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING), btn: !!document.querySelector('#objectifs #goalOpen') }; });
  ok(o.tl && o.hidden && o.before && o.btn, 'Objectifs : ligne du temps d’abord, bouton « Ajouter un objectif », formulaire caché');
  for (const w of [360, 1280]) {
    await p.setViewportSize({ width: w, height: 780 }); await p.waitForTimeout(500);
    const cut = await p.evaluate(() => { const svg = document.querySelector('#chTimeline svg'); if (!svg) return -1; const R = svg.getBoundingClientRect(); return [...svg.querySelectorAll('text')].filter((t) => { const b = t.getBoundingClientRect(); return b.right > R.right + 1 || b.left < R.left - 1; }).map((t) => `${t.textContent} (${Math.round(t.getBoundingClientRect().left - R.left)} / ${Math.round(t.getBoundingClientRect().right - R.right)})`); });
    if (Array.isArray(cut) && cut.length) console.log('  coupé :', cut.join(' | '));
    ok(Array.isArray(cut) && cut.length === 0, `Objectifs : aucun texte coupé sur la ligne du temps à ${w} px`);
  }
  await p.click('#goalOpen'); await p.waitForTimeout(300);
  ok(await p.isVisible('#goalProg') && await p.isVisible('#goalCourse'), 'Objectifs : un seul bouton, puis une course ou une remise en forme');
  await p.click('#goalCourse'); await p.waitForTimeout(300);
  ok(await p.isVisible('#goalForm'), 'Objectifs : « Une course » ouvre le formulaire');
  // un temps visé est compris d'après sa distance : « 32:00:00 » sur 10 km = 32 min, un temps impossible est refusé
  // deux essais : un rendu (météo, synchro) peut redessiner le formulaire entre la saisie et la sortie du champ
  for (let k = 0; k < 2 && (await p.inputValue('#gTarget').catch(() => '')) !== '32:00'; k++) {
    await p.selectOption('#gDist', '10000'); await p.fill('#gTarget', '32:00:00'); await p.locator('#gTarget').blur(); await p.waitForFunction(() => document.querySelector('#gTarget')?.value === '32:00', null, { timeout: 3000 }).catch(() => {});
  }
  ok((await p.inputValue('#gTarget')) === '32:00', 'Objectifs : « 32:00:00 » sur un 10 km est compris comme 32 minutes');
  await p.fill('#gTarget', '2:00:00'); await p.selectOption('#gDist', '5000'); await p.fill('#gDate', goal); await p.click('#gAdd'); await p.waitForTimeout(300);
  ok(await p.isVisible('#gErr') && /impossible/.test(await p.textContent('#gErr')), 'Objectifs : un temps visé impossible pour la distance est refusé avec un message');
  await p.selectOption('#gDist', '21097.5'); await p.fill('#gTarget', '');
  // changer la philosophie ou le nombre de sorties recalcule le plan sans fermer le formulaire ni quitter la page
  for (const [sel, val, back] of [['#gPhilo', 'volume', 'equilibre'], ['#gRuns', '4', 'auto']]) {
    await p.selectOption(sel, val); await p.waitForTimeout(1200);
    const st = await p.evaluate(() => ({ ouvert: !document.querySelector('#goalForm')?.hidden, tab: document.querySelector('#lanes button[aria-selected="true"]')?.getAttribute('aria-controls') }));
    ok(st.ouvert && st.tab === 'objectifs', `Objectifs : changer ${sel === '#gPhilo' ? 'la philosophie' : 'les sorties par semaine'} garde le formulaire ouvert, sur la même page`);
    await p.selectOption(sel, back); await p.waitForTimeout(900);
  }
  await go(p, 'forme');
}
// Classement : le secondaire est replié derrière un bouton ; les zones vivent dans Référence, plus dans Forme
{
  await go(p, 'stats'); await p.waitForTimeout(400);
  const hid = () => p.evaluate(() => [...document.querySelectorAll('#stats .low')].map((e) => getComputedStyle(e).display === 'none'));
  const h0 = await hid(); const bar = await p.isVisible('#stats > .more-bar [data-more]');
  ok(h0.length > 0 && h0.every(Boolean) && bar, `Classement : Statistiques replie ${h0.length} bloc(s) derrière un bouton`);
  await p.click('#stats [data-more]'); await p.waitForTimeout(300);
  ok((await hid()).every((x) => !x), 'Classement : le bouton ouvre le détail');
  await p.click('#stats [data-more]'); await p.waitForTimeout(200);
  ok((await hid()).every(Boolean), 'Classement : le bouton le referme');
  // à 360 px, les graphiques ouverts (calendrier de 52 semaines compris) tiennent dans leur carte
  await p.setViewportSize({ width: 360, height: 780 }); await go(p, 'stats'); await p.waitForTimeout(400);
  await p.click('#stats [data-more]'); await p.waitForTimeout(700);
  const deb = await p.evaluate(() => [...document.querySelectorAll('#stats .chart svg')].filter((svg) => { const c = svg.closest('.card'); if (!c || !svg.getBoundingClientRect().width) return false; const R = c.getBoundingClientRect(); return [...svg.querySelectorAll('rect,text,path')].some((e) => { const b = e.getBoundingClientRect(); return b.width && b.right > R.right + 1; }); }).length);
  ok(deb === 0, `Classement : à 360 px, aucun graphique de Statistiques ne déborde de sa carte (${deb} fautif(s))`);
  await p.click('#stats [data-more]'); await p.setViewportSize({ width: 1280, height: 900 });
  await go(p, 'reference'); await p.waitForTimeout(300);
  const z = await p.evaluate(() => ({ ref: !!document.querySelector('#reference .zt'), det: !!document.querySelector('#details .zt'), stairs: !!document.querySelector('#reference .stairs-card') }));
  ok(z.ref && z.stairs && !z.det, 'Classement : les zones sont dans Référence, plus dans Forme');
  await go(p, 'forme');
}
// Comment ça marche : 9 blocs touchables (≥ 44 px à 360 px), un appui ouvre la fiche du bloc
{
  await p.setViewportSize({ width: 360, height: 780 }); await go(p, 'methode'); await p.waitForTimeout(400);
  const n = await p.locator('#methode .mt-node').count();
  const h = await p.evaluate(() => Math.min(...[...document.querySelectorAll('#methode .mt-node')].map((g) => g.getBoundingClientRect().height)));
  ok(n === 7 && h >= 44, `Comment ça marche : ${n} blocs, plus petite cible ${Math.round(h)} px`);
  await p.locator('#methode .mt-node[data-bloc="dynamique"]').click(); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.getElementById('mt-dynamique').open), 'Comment ça marche : toucher un bloc ouvre sa fiche');
  await p.setViewportSize({ width: 1280, height: 900 });
}
{
  const secs = await p.evaluate(() => [...document.querySelectorAll('#tabbar [data-sec]')].map((b) => b.dataset.sec).join());
  ok(await p.isVisible('#tabbar') && secs === 'jour,plan,muscu,nutrition,progres,moi' && !(await p.isVisible('#tabbar .tb-go')) && !(await p.isVisible('.hero')), `navigation : 6 rubriques sans bouton central (${secs}), grand en-tête remplacé par la barre du haut`);
}
// Plan › Renfo a sa pastille ; Progrès : trois pages, le reste derrière « Plus »
{
  await p.click('#tabbar [data-sec="plan"]'); await p.waitForTimeout(300);
  ok(await p.isVisible('#lanes button[aria-controls="renfo"]'), 'Plan : Renfo visible dans les onglets');
  await p.click('#tabbar [data-sec="progres"]'); await p.waitForTimeout(300);
  const pr = await p.evaluate(() => [...document.querySelectorAll('#lanes button[aria-controls]')].filter((b) => b.offsetParent && !b.classList.contains('lane-plus')).sort((a, b) => +a.style.order - +b.style.order).map((b) => b.getAttribute('aria-controls')));
  await p.click('#lanesPlus'); const pr2 = await p.evaluate(() => [...document.querySelectorAll('#lanes button[aria-controls]')].filter((b) => b.offsetParent).length);
  ok(pr.join() === 'details,stats,projections' && pr2 > 3, `Progrès : ${pr.join(', ')} en tête, ${pr2 - 3} page(s) derrière « Plus »`);
  await p.evaluate(() => { const s = document.getElementById('details'); if (!s.classList.contains('pi-simple')) s.querySelector('.fo-toutes').click(); });
  const fo = await p.evaluate(() => ({ vol: document.querySelectorAll('#details .fo-b').length, cache: [...document.querySelectorAll('#details > *')].filter((e) => !e.matches('.tabhead,.fo-hote') && e.offsetParent).length }));
  ok(fo.vol >= 2 && fo.cache === 0, `Progrès › Forme : forme, temps et volume (${fo.vol} semaines), le détail d’origine masqué`);
  await p.click('#lanes button[aria-controls="reference"]'); await p.waitForTimeout(300);
  const al = await p.evaluate(() => ({ a: document.querySelectorAll('#reference .al-l li').length, t: document.querySelector('#reference .al')?.textContent || '' }));
  ok(al.a === 10 && /Facile/.test(al.t) && /Seuil/.test(al.t), `Progrès › Allures : 5 allures et 5 zones (${al.a} lignes)`);
  await p.click('#lanes button[aria-controls="details"]'); await p.waitForTimeout(200); await p.click('#details .fo-toutes'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => [...document.querySelectorAll('#details > *')].some((e) => !e.matches('.tabhead,.fo-hote') && e.offsetParent)), 'Progrès : « Afficher le détail » déplie le détail d’origine');
  await p.click('#tabbar [data-sec="jour"]'); await p.waitForTimeout(200);
}
// Premier lancement : six questions, le plan qui se construit, puis le plan proposé (maquettes « Accueil 1 à 6 »)
{
  const q = await newPhone(); await q.setViewportSize({ width: 360, height: 780 });
  await q.addInitScript(() => { try { localStorage.setItem('coach-premier-essai', '1'); } catch (e) {} });
  const scanQ = async () => { for (const k of await q.evaluate(() => window.__i18nScan())) mkeys.add(k); };
  const verif = async (nom) => {
    const r = await q.evaluate(() => ({ o: document.documentElement.scrollWidth - document.documentElement.clientWidth, p: [...document.querySelectorAll('.pl button, .pl input')].filter((e) => e.offsetParent && e.type !== 'range').map((e) => e.getBoundingClientRect()).filter((x) => x.height < 44 || x.width < 44).length }));
    if (r.o > 0 || r.p) ok(false, `Premier lancement (${nom}) à 360 px : débord ${r.o} px, ${r.p} cible(s) < 44 px`);
    await scanQ();
  };
  await q.goto(APP); await q.waitForSelector('.pl', { timeout: 20000 });
  ok(await q.isDisabled('#plSuite'), 'Premier lancement : le coach se présente, « Continuer » attend le prénom');
  await verif('profil'); await q.fill('#plPrenom', 'Léa'); await q.click('.pl-seg button:has-text("Femme")'); await q.click('#plSuite');
  await q.waitForSelector('.pl-range'); await verif('rythme'); await q.locator('.pl-range').nth(1).fill('35'); await q.click('#plSuite');
  await q.waitForSelector('#plTemps'); await q.click('.pl-4 button:has-text("10 km")'); for (let i = 0; i < 6; i++) await q.click('[aria-label="Moins une minute"]');
  const niv = await q.textContent('.pl-vdot'); await verif('niveau'); await q.click('#plSuite');
  await q.waitForSelector('.pl-medailles'); await q.click('.pl-medailles [data-d="21097.5"]'); await verif('objectif');
  const sem = await q.textContent('.pl-vert'); await q.click('#plSuite');
  await q.waitForSelector('.pl-montres'); await q.click('.pl-montres button:has-text("Pas de montre")'); await verif('montre'); await q.click('#plSuite');
  await q.waitForSelector('.pl-etapes'); await scanQ(); await q.waitForSelector('#plFin', { timeout: 8000 }); await verif('plan');
  const cible = await q.textContent('#plCible'); if (SHOTS) await q.screenshot({ path: SHOTS + '/m_premier_plan.png' });
  ok(/VDOT 4[0-9]/.test(niv) && +sem >= 14 && /^1:\d{2}:\d{2}$/.test(cible), `Premier lancement : ${niv} (46:00 au 10 km), ${sem} semaines, semi estimé ${cible}`);
  await q.click('#plFin'); await q.waitForSelector('#forme .db-seance', { timeout: 8000 }).catch(() => {});
  const st = await q.evaluate(() => ({ p: JSON.parse(localStorage.getItem('coach-profile') || '{}'), g: JSON.parse(localStorage.getItem('coach-goals') || '[]'), n: JSON.parse(localStorage.getItem('coach-niveau-declare') || 'null'), prog: JSON.parse(localStorage.getItem('coach-prog') || 'null'), seance: !!document.querySelector('#forme .db-seance'), pl: !!document.querySelector('.pl') }));
  ok(st.p.pName === 'Léa' && st.p.pSex === 'F' && st.g.length === 0 && st.n?.d === 10000 && st.prog?.kind === 'dist' && st.prog?.km === 21.1 && st.seance && !st.pl, `Premier lancement sans montre : profil et niveau rangés, l’objectif semi devient le plan course-marche (${st.prog?.kind} ${st.prog?.km} km), sans autre question`);
  await q.reload(); await q.waitForTimeout(1500); ok(!(await q.isVisible('.pl')), 'Premier lancement : ne revient pas une fois fait');
  await q.context().close();
}
// Mode débutant : sans montre ni compte, un plan de course-marche, des sorties notées à la main
const dkeys = new Set();
{
  const d = await newPhone(); await d.setViewportSize({ width: 360, height: 780 });
  const scan = async () => { for (const k of await d.evaluate(() => window.__i18nScan())) dkeys.add(k); };
  await d.goto(APP); await d.waitForSelector('#debutGo', { state: 'visible', timeout: 20000 });
  ok(true, 'Débutant : l’invitation « Commencer sans montre » est sur la première page');
  await d.click('#debutGo'); await d.waitForSelector('.db-sheet'); await scan();
  // jours choisis : jamais deux jours de suite
  await d.click('[data-jour="0"]'); await d.click('[data-jour="2"]'); const off = await d.isDisabled('#dbGo'); await scan();
  await d.click('[data-jour="1"]'); await d.click('[data-jour="3"]');
  ok(off && !(await d.isDisabled('#dbGo')), 'Débutant : choix des jours (mardi, jeudi, samedi), bouton bloqué tant qu’ils ne conviennent pas');
  await d.click('#dbGo'); await d.waitForSelector('#forme .db-seance', { timeout: 10000 });
  const t = await d.evaluate(() => ({ coach: (document.querySelector('#forme .ac-bt')?.textContent || '').trim(), min: +document.querySelector('#forme .db-min b')?.textContent, bar: document.querySelectorAll('#forme .bs i').length, secs: [...document.querySelectorAll('#tabbar [data-sec]')].map((b) => b.dataset.sec), mode: document.body.dataset.mode }));
  ok(t.mode === 'debutant' && t.coach.length > 10 && t.min > 0 && t.bar > 3, `Débutant : plan créé, séance de ${t.min} min, coach « ${t.coach.slice(0, 50)}… »`);
  await scan();
  if (SHOTS) await d.screenshot({ path: SHOTS + '/d_forme.png' });
  ok((await d.evaluate(() => JSON.parse(localStorage.getItem('coach-prog')).jours.join())) === '1,3,5' && await d.isVisible('#dbBilan'), 'Débutant : jours enregistrés, bilan proposé');
  // course-marche guidée à la voix, puis « Noter ma sortie » ouvre le formulaire déjà rempli
  await d.evaluate(() => { window.__liveAccel = 30; window.__lancerCourse('Course-marche', [{ genre: 'marche', label: 'Marche', dureeS: 30 }, { genre: 'course', label: 'Course', dureeS: 60, rep: [1, 1] }, { genre: 'marche', label: 'Marche', dureeS: 30 }], { debutant: true, fin: (r) => { if (r) window.dispatchEvent(new CustomEvent('debutant:noter', { detail: r })); } }); });
  await d.click('#lvGo'); await d.waitForSelector('#lvNoter', { timeout: 15000 }).catch(() => {});
  const vd = await d.evaluate(() => (window.__voix || []).join(' | '));
  await d.click('#lvNoter').catch(() => {}); await d.waitForSelector('#sMin', { timeout: 3000 }).catch(() => {});
  const minN = await d.inputValue('#sMin').catch(() => '');
  ok(/Course 1 sur 1|Course\. 1 minute, tranquille/.test(vd) && /Marche\. 30 secondes pour récupérer/.test(vd) && +minN >= 1, `Débutant : course-marche guidée à la voix, puis sortie à noter déjà remplie (${minN} min)`);
  await d.keyboard.press('Escape'); await d.evaluate(() => { window.__liveAccel = 1; }); await d.waitForTimeout(300);
  await d.click('#jaiCouru'); await d.waitForSelector('.db-sheet'); await scan();
  await d.fill('#sKm', '3.2'); await d.click('#sSave'); await d.waitForTimeout(600);
  ok(await d.isVisible('#forme .db-ok'), 'Débutant : « J’ai couru » enregistre la sortie, la séance est faite');
  await scan();
  const flux = {};
  for (const tab of ['evolution', 'plan', 'objectifs', 'moi']) {
    await go(d, tab); await d.waitForTimeout(900); await scan();
    if (SHOTS) await d.screenshot({ path: SHOTS + '/d_' + tab + '.png' });
    flux[tab] = await d.evaluate((tab) => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, n: tab === 'evolution' ? document.querySelectorAll('#evolution .db-run').length : tab === 'plan' ? document.querySelectorAll('#plan .wk-chip').length : tab === 'objectifs' ? document.querySelectorAll('#objectifs .road .rd').length : document.querySelectorAll('#moi [data-go-montre]').length, cols: document.querySelectorAll('#evolution .b3d-c').length }), tab);
  }
  ok(flux.evolution.n === 1 && flux.evolution.cols >= 4, `Débutant : la sortie est dans « Mes sorties », ${flux.evolution.cols} colonnes 3D`);
  await go(d, 'evolution'); const km = await d.textContent('#evolution .db-run');
  const [dl] = await Promise.all([d.waitForEvent('download', { timeout: 5000 }), d.click('#dbCsv')]);
  const csv = await (async () => { const st = await dl.createReadStream(); let t = ''; for await (const c of st) t += c; return t; })();
  ok(/3,2 km/.test(km || '') && /;3,2;/.test(csv) && dl.suggestedFilename() === 'mes-sorties.csv', 'Débutant : distance notée, export CSV des sorties');
  ok(flux.plan.n >= 9, `Débutant : le plan compte ${flux.plan.n} semaines`);
  ok(flux.objectifs.n === flux.plan.n, 'Débutant : la ligne du temps a une case par semaine');
  ok(flux.moi.n === 1, 'Débutant : « Passer en mode montre » est dans Moi');
  ok(Object.values(flux).every((f) => f.over <= 1), 'Débutant : rien ne dépasse à 360 px');
  await go(d, 'objectifs'); await d.click('#goalOpen'); await d.click('#dbChoixCourse'); await d.waitForSelector('.db-sheet'); await scan();
  { const c = await d.evaluate(() => ({ autre: !!document.querySelector('#dbAutre'), n: document.querySelectorAll('.db-sheet .db-grp')[0].querySelectorAll('[role=radio]').length })); ok(c.autre && c.n === 3, `Débutant : « Changer d’objectif » › « Une course » propose 5 km, 10 km ou une autre distance (${c.n} choix)`); }
  await d.keyboard.press('Escape');
  await go(d, 'evolution'); await d.click('#evolution .db-del'); await d.waitForTimeout(500);
  ok((await d.locator('#evolution .db-run').count()) === 0, 'Débutant : on peut supprimer une sortie');
  // semaine précédente manquée : le coach propose de la refaire, la personne décide
  await d.evaluate(() => { const p = JSON.parse(localStorage.getItem('coach-prog')); p.debut = new Date(Date.now() - 8 * 86400000).toISOString().slice(0, 10); localStorage.setItem('coach-prog', JSON.stringify(p)); localStorage.setItem('coach-sorties', '[]'); });
  await d.reload(); await d.waitForSelector('#forme .db-prop', { timeout: 10000 }); await go(d, 'forme'); await scan();
  { const rf = await d.evaluate(() => ({ n: document.querySelectorAll('#plan #wkView .tl-renfo').length, cartes: document.querySelectorAll('#plan #wkView .tile').length })); ok(rf.cartes === 7 && rf.n === 2, `Débutant : plan en 7 cartes, renfo sur ${rf.n} séances de la semaine`); }
  const avant = await d.evaluate(() => document.querySelectorAll('#plan .wk-chip').length);
  await d.click('#refaire'); await d.waitForTimeout(700);
  const apres = await d.evaluate(() => ({ prop: !!document.querySelector('#forme .db-prop'), n: document.querySelectorAll('#plan .wk-chip').length, rep: !!document.querySelector('#plan .wk-chip.rep') }));
  ok(avant >= 9 && apres.n === avant + 1 && !apres.prop && apres.rep, `Débutant : « Refaire la semaine » ajoute une semaine (${avant} → ${apres.n}) et la proposition disparaît`);
  await d.reload(); await d.waitForSelector('#forme .db-seance', { timeout: 10000 });
  ok(true, 'Débutant : au rechargement, le plan est toujours là (rien n’a quitté le téléphone)');
  await go(d, 'moi'); await d.evaluate(() => { document.querySelector('[data-go-montre]').click(); }); await d.waitForSelector('#debutGo', { state: 'attached', timeout: 15000 });
  ok(await d.evaluate(() => !document.body.dataset.mode), 'Débutant : « Passer en mode montre » rend la main au parcours montre');
  progMontre = await d.evaluate(() => localStorage.getItem('coach-prog'));
}
// avec une montre et des courses au plan : « Un objectif de progression » › « Créer mon plan » remplace le plan tout de suite,
// les courses sont mises de côté et reviennent quand on retire l'objectif
{
  const avantG = await p.evaluate(() => JSON.parse(localStorage.getItem('coach-goals') || '[]').length);
  await go(p, 'objectifs'); for (let i = 0; i < 3 && !(await p.isVisible('#goalProg')); i++) { await p.click('#goalOpen'); await p.waitForTimeout(200); } await p.click('#goalProg'); await p.waitForSelector('#dbGo');
  const avis = await p.isVisible('.db-remplace');
  await p.click('#dbGo'); await p.waitForTimeout(800);
  const r = await p.evaluate(() => ({ feuille: !!document.querySelector('#dbGo'), w: document.querySelectorAll('#plan .wk-chip').length, plan: !document.getElementById('plan').hidden, g: JSON.parse(localStorage.getItem('coach-goals') || '[]').length, mis: JSON.parse(localStorage.getItem('coach-goals-avant-prog') || '[]').length, kind: JSON.parse(localStorage.getItem('coach-prog') || 'null')?.kind, cartes: document.querySelectorAll('#plan #wkView .tile').length }));
  ok(avantG > 0 && avis && !r.feuille && r.plan && r.w > 0 && r.g === 0 && r.mis === avantG && r.kind === '30min' && r.cartes === 7, `Objectifs avec montre : « Remise en forme » › « Créer mon plan » affiche tout de suite le plan (${r.w} semaines), ${r.mis} course(s) mise(s) de côté`);
  await go(p, 'objectifs'); await p.click('#progRetire'); await p.waitForTimeout(800);
  const r2 = await p.evaluate(() => ({ g: JSON.parse(localStorage.getItem('coach-goals') || '[]').length, prog: JSON.parse(localStorage.getItem('coach-prog') || 'null') }));
  ok(r2.g === avantG && !r2.prog, `Objectifs avec montre : retirer l’objectif de progression ramène les ${r2.g} course(s)`);
  await p.reload(); await p.waitForSelector('#report:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(1500);
}
// avec une montre, sans course : l'objectif de progression donne le plan, et on peut le retirer
if (progMontre) {
  const saved = await p.evaluate(() => localStorage.getItem('coach-goals'));
  await p.evaluate((g) => { localStorage.setItem('coach-goals', '[]'); localStorage.setItem('coach-prog', g); }, progMontre);
  await p.reload(); await p.waitForSelector('#report:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(1200);
  await go(p, 'objectifs'); await p.waitForSelector('#progRetire', { timeout: 5000 }).catch(() => {});
  const avant = await p.evaluate(() => document.querySelectorAll('#plan .wk-chip').length);
  await p.click('#progRetire'); await p.waitForTimeout(600);
  const apres = await p.evaluate(() => ({ w: document.querySelectorAll('#plan .wk-chip').length, prog: localStorage.getItem('coach-prog'), btn: !!document.querySelector('#progRetire'), choix: !!document.querySelector('#objectifs #goalCourse, #objectifs #gDist') }));
  ok(avant > 0 && apres.w === 0 && (apres.prog === null || apres.prog === 'null') && !apres.btn && apres.choix, `Objectifs avec montre : l’objectif de progression (${avant} semaines) se retire, le plan de course-marche disparaît`);
  await p.evaluate((g) => { localStorage.setItem('coach-goals', g); localStorage.removeItem('coach-prog'); }, saved); await p.reload(); await p.waitForSelector('#report:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(1500);
}
// demi-fond sur piste : un objectif 1500 m donne des séances à l'allure du 1500 m et de la vitesse pure
{
  const saved = await p.evaluate(() => localStorage.getItem('coach-goals'));
  const date = new Date(Date.now() + 60 * 86400e3).toISOString().slice(0, 10);
  await p.evaluate((date) => localStorage.setItem('coach-goals', JSON.stringify([{ date, dist: 1500, name: 'Meeting', target: '4:40', prio: 'A' }])), date);
  await p.reload(); await p.waitForSelector('#report:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(1500);
  const tr = await p.evaluate(() => { const P = window.__A.plan; const all = P.W.flatMap((w) => w.days.map((d) => d.title)); return { a: all.filter((t) => /Allure 1500 m/.test(t)).length, sp: all.filter((t) => /Vitesse pure/.test(t)).length, longMax: Math.max(...P.W.flatMap((w) => w.days.filter((d) => d.k === 'L').map((d) => d.km))), race: P.W.some((w) => w.days.some((d) => d.k === 'R' && /1500 m/.test(d.title))) }; });
  ok(tr.a >= 4 && tr.sp >= 1 && tr.race && tr.longMax <= 17, `objectif 1500 m : ${tr.a} séances à l’allure 1500 m, ${tr.sp} de vitesse pure, sortie longue ≤ ${Math.round(tr.longMax)} km`);
  await go(p, 'plan'); await p.waitForTimeout(400);
  await p.evaluate((g) => localStorage.setItem('coach-goals', g), saved); await p.reload(); await p.waitForSelector('#report:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(1500);
}
// vélo et natation lus sur les montres : à part des courses, sans doublon COROS/Garmin, dans la charge et dans Progrès › Forme
{
  const o = await p.evaluate(() => { const A = window.__A; const O = A.other || []; return { bike: O.filter((x) => x.sport === 'bike').length, swim: O.filter((x) => x.sport === 'swim').length, hike: O.filter((x) => x.sport === 'hike').length, trimp: O.every((x) => x.trimp > 0), runsOk: !A.runs.some((r) => /Vélo|Piscine/.test(r.name) || r.km > 41.5 && r.mov < 6000) }; });
  ok(o.bike >= 7 && o.bike <= 9 && o.swim >= 7 && o.swim <= 9 && o.hike >= 2 && o.trimp && o.runsOk, `autres sports : ${o.bike} sorties vélo (sans doublon), ${o.swim} séances de natation, ${o.hike} randonnées, charge calculée, courses intactes`);
  await go(p, 'details'); await p.waitForTimeout(400);
  const card = await p.evaluate(() => { const c = document.querySelector('#details .autres'); return c ? c.textContent : ''; });
  ok(/Autres sports/.test(card) && /Randonnée/.test(card) && /Part de ta charge/.test(card), 'Progrès › Forme : carte « Autres sports » (vélo, natation, randonnée) avec la part de la charge');
}
// trail : objectif choisi dans le formulaire (format « Trail », 42 km · 2000 m D+), plan avec côtes, D+ et jour de course
{
  const saved = await p.evaluate(() => localStorage.getItem('coach-goals'));
  await p.evaluate(() => localStorage.setItem('coach-goals', '[]')); await p.reload(); await p.waitForSelector('#report:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(1200);
  const date = new Date(Date.now() + 110 * 86400e3).toISOString().slice(0, 10);
  await go(p, 'objectifs'); await p.click('#goalOpen'); await p.click('#goalCourse'); await p.fill('#gDate', date); await p.selectOption('#gDist', 'trail-m');
  const pre = await p.evaluate(() => [document.querySelector('#gTkm').value, document.querySelector('#gTdp').value, !document.querySelector('#gTrailF').hidden]);
  await p.click('#gAdd'); await p.waitForTimeout(1000);
  const g = await p.evaluate(() => JSON.parse(localStorage.getItem('coach-goals')).at(-1));
  const tr = await p.evaluate(() => { const P = window.__A.plan; const D = P.W.flatMap((w) => w.days); return { cotes: D.filter((d) => /^Côtes/.test(d.title)).length, dp: D.filter((d) => d.dplus > 0).length, course: D.find((d) => d.k === 'R')?.title || '', item: document.querySelector('#objectifs .obj-item b')?.textContent || '' }; });
  ok(pre[0] === '42' && pre[1] === '2000' && pre[2] && g.trail?.dplus === 2000 && g.dist === 62000 && tr.cotes >= 4 && tr.dp >= 6 && /Trail 42 km/.test(tr.course) && /D\+/.test(tr.item), `objectif trail : ${tr.cotes} séances de côtes, ${tr.dp} sorties avec du dénivelé, « ${tr.course} »`);
  await p.evaluate((g) => localStorage.setItem('coach-goals', g), saved); await p.reload(); await p.waitForSelector('#report:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(1200);
}
// triathlon : un objectif M donne un plan en heures avec natation, vélo et enchaînements
{
  const saved = await p.evaluate(() => localStorage.getItem('coach-goals'));
  const date = new Date(Date.now() + 120 * 86400e3).toISOString().slice(0, 10);
  await p.evaluate((date) => { localStorage.setItem('coach-goals', JSON.stringify([{ date, dist: 'tri-M', name: 'Tri test', target: '2:45:00', prio: 'A' }])); localStorage.setItem('coach-ms', JSON.stringify({ ftp: 230, css: 105 })); }, date);
  await p.reload(); await p.waitForSelector('#report:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(1500);
  const tr = await p.evaluate(() => { const P = window.__A.plan; const D = P.W.flatMap((w) => w.days); return { multi: !!P.multi, swim: D.filter((d) => /Natation/.test(d.title) || (d.parts || []).some((x) => x.sport === 'swim')).length, bike: D.filter((d) => /Vélo/.test(d.title) || (d.parts || []).some((x) => x.sport === 'bike')).length, brick: D.filter((d) => d.sport === 'brick').length, bad: D.some((d) => (d.k !== 'X' && !Number.isFinite(d.min)) || /NaN|undefined/.test(d.det || '')), h: Math.max(...P.W.map((w) => w.hours)) }; });
  ok(tr.multi && tr.swim >= 20 && tr.bike >= 20 && tr.brick >= 3 && !tr.bad && tr.h < 15, `objectif triathlon M : ${tr.swim} séances de natation, ${tr.bike} de vélo, ${tr.brick} enchaînements, ${tr.h.toFixed(1)} h max par semaine`);
  await go(p, 'plan'); await p.waitForTimeout(600);
  const pl = await p.evaluate(() => ({ lede: document.querySelector('#plan .ph-kv')?.textContent || '', min: [...document.querySelectorAll('#plan .tl-km small')].some((x) => /min/.test(x.textContent)) }));
  ok(/Heures prévues/.test(pl.lede) && pl.min, 'plan triathlon : volume en heures, séances de vélo et natation en minutes');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/triathlon-plan.png`, fullPage: true });
  await go(p, 'nutrition'); await p.waitForTimeout(400);
  await p.evaluate((g) => { localStorage.setItem('coach-goals', g); localStorage.removeItem('coach-ms'); }, saved); await p.reload(); await p.waitForSelector('#report:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(1500);
}
// sports mélangés : un objectif de course avec vélo et natation ; qualité et sortie longue restent en course
{
  const saved = await p.evaluate(() => localStorage.getItem('coach-goals'));
  const date = new Date(Date.now() + 90 * 86400e3).toISOString().slice(0, 10);
  await go(p, 'objectifs'); await p.waitForTimeout(300);
  await p.evaluate(() => { const b = document.querySelector('#goalOpen'); if (b) b.click(); const c = document.querySelector('#goalCourse'); if (c) c.click(); });
  await p.waitForTimeout(300);
  const vis = await p.evaluate(() => ({ bike: !document.querySelector('.mix-f[data-sport="bike"]').hidden, run: !document.querySelector('.mix-f[data-sport="run"]').hidden }));
  ok(vis.bike && !vis.run, 'création d’un objectif de course : vélo et natation proposés, pas la course');
  await p.evaluate((date) => { localStorage.setItem('coach-goals', JSON.stringify([{ date, dist: 21097.5, name: 'Semi mix', target: '', prio: 'A' }])); localStorage.setItem('coach-ms', JSON.stringify({ mix: { bike: 1, swim: 1 } })); }, date);
  await p.reload(); await p.waitForSelector('#report:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(1500);
  const mx = await p.evaluate(() => { const P = window.__A.plan; const D = P.W.flatMap((w) => w.days); return { bike: D.filter((d) => d.mix && d.sport === 'bike').length, swim: D.filter((d) => d.mix && d.sport === 'swim').length, keyOk: !D.some((d) => d.mix && d.k !== 'E'), longRun: D.filter((d) => d.k === 'L').every((d) => !d.sport || d.sport === 'run'), bad: D.some((d) => /NaN|undefined/.test(d.det || '')) }; });
  ok(mx.bike >= 5 && mx.swim >= 3 && mx.keyOk && mx.longRun && !mx.bad, `semi avec vélo et natation : ${mx.bike} séances de vélo, ${mx.swim} de natation, qualité et sortie longue en course`);
  await go(p, 'plan'); await p.waitForTimeout(500);
  await p.evaluate((g) => { localStorage.setItem('coach-goals', g); localStorage.removeItem('coach-ms'); }, saved); await p.reload(); await p.waitForSelector('#report:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(1500);
}
// profil principal : un rouleur ne voit ni VDOT ni projections de course, mais sa page Vélo (FTP, zones, W/kg)
{
  await go(p, 'moi'); await p.click('#moi [data-profil="cycliste"]'); await p.waitForTimeout(800);
  const lanes = await p.evaluate(() => { document.querySelector('#tabbar [data-sec="progres"]').click(); return null; });
  await p.waitForTimeout(400);
  const vis = await p.evaluate(() => [...document.querySelectorAll('#lanes button[aria-controls]')].filter((b) => !b.hidden).map((b) => b.getAttribute('aria-controls')));
  ok(vis.includes('sport') && vis.includes('details') && !vis.includes('projections') && !vis.includes('reference') && !vis.includes('labo'), `rouleur : Progrès = ${vis.join(', ')} (pas de VDOT ni de projections)`);
  await go(p, 'sport'); await p.waitForSelector('#sport #spFtp'); await p.fill('#sport #spFtp', '250'); await p.click('#sport #spSave'); await p.waitForTimeout(300);
  const sp = await p.evaluate(() => ({ h: document.querySelector('#sport h2')?.textContent, z: document.querySelectorAll('#sport .sp-z tr').length, est: document.querySelectorAll('#sport .sp-est li').length, txt: document.querySelector('#sport')?.textContent || '' }));
  ok(sp.h === 'Vélo' && sp.z === 7 && sp.est === 3 && /km\/h/.test(sp.txt) && !/NaN|undefined/.test(sp.txt), `page Vélo : 7 zones de puissance, ${sp.est} temps estimés, vitesse moyenne`);
  if (SHOTS) { await p.setViewportSize({ width: 360, height: 780 }); await p.locator('#sport').screenshot({ path: SHOTS + '/e2e_sport_velo.png' }); const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); ok(over <= 0, `page Vélo : rien ne dépasse à 360 px (${over} px)`); await p.setViewportSize({ width: 1280, height: 900 }); }
  await go(p, 'forme'); await p.waitForTimeout(500);
  const nv = await p.evaluate(() => document.querySelector('#forme .ac-case[data-case="niveau"]')?.textContent || '');
  ok(/W\/kg|W/.test(nv) && !/VDOT/.test(nv), `accueil du rouleur : case Niveau = « ${nv.trim().replace(/\s+/g, ' ')} »`);
  await go(p, 'moi'); await p.click('#moi [data-profil="nageur"]'); await p.waitForTimeout(600); await go(p, 'sport'); await p.waitForSelector('#sport #spCss');
  ok((await p.textContent('#sport h2')) === 'Natation', 'nageur : page Natation (CSS, allures au 100 m)');
  await go(p, 'moi'); await p.click('#moi [data-profil="coureur"]'); await p.waitForTimeout(600);
  await p.evaluate(() => document.querySelector('#tabbar [data-sec="progres"]').click()); await p.waitForTimeout(300);
  const vis2 = await p.evaluate(() => [...document.querySelectorAll('#lanes button[aria-controls]')].filter((b) => !b.hidden).map((b) => b.getAttribute('aria-controls')));
  ok(!vis2.includes('sport') && vis2.includes('reference'), 'coureur : retour des pages de course, pas de page Mon sport');
  await p.evaluate(() => { localStorage.removeItem('coach-ms'); });
  void lanes;
}
// Traductions : toutes les phrases affichées pendant le parcours doivent exister en anglais et en portugais.
const keys = new Set();
for (const k of dkeys) keys.add(k);
for (const k of pkeys) keys.add(k);
for (const k of mkeys) keys.add(k);
// débrief de la dernière sortie, douleur, altitude, séances en fichiers FIT
{
  await go(p, 'forme'); await p.waitForTimeout(300);
  const db = await p.evaluate(() => ({ n: document.querySelectorAll('#ac-debrief .dbf-list > li').length, tot: (window.__A?.runs?.length || 0) + (window.__A?.other?.length || 0), coach: document.querySelectorAll('#ac-debrief .dbf-c').length, verdicts: [...document.querySelectorAll('#ac-debrief .dbf summary .chip')].map((c) => c.textContent) }));
  ok(db.n === Math.min(7, db.tot) && db.coach === db.n && db.verdicts.every((v) => /Productive|Correcte|Peu productive/.test(v)), `Dernières séances : ${db.n} séances jugées sur leur qualité (${[...new Set(db.verdicts)].join(', ')})`);
  ok(!/prévu|plan/i.test(await p.textContent('#ac-debrief .dbf-list')), 'Dernières séances : la critique porte sur la séance, pas sur le respect du plan');
  await go(p, 'projections'); const bp = await p.locator('#projections .bulle').count();
  await go(p, 'stats'); await p.evaluate(() => document.querySelectorAll('#stats .low').forEach((x) => x.classList.remove('low')));
  const bs = await p.locator('#stats .bulle').count(); if (SHOTS) await p.locator('#stats .bl-row').first().screenshot({ path: SHOTS + '/e2e_bulles.png' });
  ok(bp === 4 && bs >= 2, `Performances en bulles : ${bp} records, ${bs} meilleurs temps (plus de tableaux)`);
  await go(p, 'forme'); await p.evaluate(() => { const d = document.querySelector('#forme .ac-plusd'); if (d && !d.open) d.querySelector('summary').click(); }); await p.waitForTimeout(150);
  // l'accueil peut être redessiné juste après (synchro, météo) : on retouche si la critique s'est refermée
  for (let k = 0; k < 3 && !(await p.evaluate(() => document.querySelector('#ac-debrief .dbf-list > li:nth-child(2) details')?.open)); k++) { await p.click('#ac-debrief .dbf-list > li:nth-child(2) summary'); await p.waitForTimeout(400); }
  ok(await p.evaluate(() => document.querySelector('#ac-debrief .dbf-list > li:nth-child(2) details').open), 'Dernières séances : toucher une séance déplie la critique');
  // suivi du cycle : activé dans Moi, règles notées, symptômes forts
  await go(p, 'moi'); await p.click('[data-cycle-toggle]'); await p.waitForSelector('.cy-fiche');
  ok(!(await p.isVisible('.cy-fiche #cyCard')), 'Cycle : Moi ouvre la fiche, rien n’est activé tant qu’on ne bascule pas');
  await p.click('#cySwitch'); await p.waitForSelector('.cy-fiche #cyCard'); ok(true, 'Cycle : interrupteur de la fiche, carte affichée dans la fiche');
  await p.click('.cy-fiche .ac-x'); await go(p, 'forme'); await p.waitForSelector('#cyCard');
  await p.click('#cyRegles'); await p.fill('#cyDate', new Date(Date.now() - 10 * 86400e3).toISOString().slice(0, 10)); await p.click('#cyReglesOk'); await p.waitForTimeout(500);
  await p.waitForSelector('#cyCard'); const cy1 = await p.textContent('#cyCard');
  await p.click('#cySympt'); await p.click('[data-cyniv="3"]'); await p.click('#cySymptOk'); await p.waitForTimeout(500);
  const cy2 = await p.textContent('#cyCard'); const loc = await p.evaluate(() => JSON.parse(localStorage.getItem('coach-cycle') || '{}'));
  ok(/Jour 11/.test(cy1) && /Prochaines règles vers le/.test(cy1) && /Symptômes forts/.test(cy2) && loc.debuts.length === 1 && loc.symptomes[0].niveau === 3, 'Cycle : règles notées (jour 11), prochaines prévues, symptômes forts enregistrés sur le téléphone');
  const envoi = await p.evaluate(async () => { const r = await fetch(location.origin + '/me/health', { headers: { Authorization: 'Bearer ' + (JSON.parse(localStorage.getItem('coach-sync') || '{}').token || '') } }).catch(() => null); return r ? await r.text() : ''; });
  ok(!/symptomes|crampes|debuts/.test(envoi), 'Cycle : rien n’est envoyé au serveur');
  await go(p, 'moi'); await p.click('[data-cycle-toggle]'); await p.click('#cySwitch'); await p.click('.cy-fiche .ac-x'); await go(p, 'forme'); ok(!(await p.isVisible('#cyCard')), 'Cycle : désactivé dans la fiche, la carte disparaît');
  await go(p, 'plan'); await p.waitForSelector('#dlCard');
  await p.click('#dlCard [data-dl-open]'); await p.evaluate(() => { const r = document.querySelector('#dlCard [data-dl-niv]'); r.value = '6'; r.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.selectOption('#dlCard [data-dl-zone]', 'genou'); await p.click('#dlCard [data-dl-save]'); await p.waitForTimeout(600);
  const dl = await p.evaluate(() => ({ card: document.querySelector('#dlCard')?.textContent || '', pas: [...document.querySelectorAll('#plan .tile')].some((t) => /Pas de course/.test(t.textContent)), band: (document.querySelector('#ac-debrief')?.textContent || '') }));
  ok(/genou à 6 sur 10/.test(dl.card.replace(/\s+/g, ' ')) && /Plus de course/.test(dl.card), 'Douleur : signalée à 6/10 au genou, le plan arrête la course');
  await p.click('#dlCard [data-dl-fin]'); await p.waitForTimeout(500);
  ok(!/genou à 6/.test((await p.textContent('#dlCard')).replace(/\s+/g, ' ')), 'Douleur : « C’est passé » rend le plan normal');
  await p.evaluate(() => { const d = document.querySelector('#dlCard details'); d.open = true; }); await p.fill('#dlCard [data-lieu-alt]', '2800'); await p.click('#dlCard [data-lieu-save]'); await p.waitForTimeout(600);
  const alt = await p.textContent('#dlCard');
  ok(/2800 m/.test(alt) && /Acclimatation/.test(alt), 'Altitude : 2800 m saisis, acclimatation annoncée et appliquée au plan');
  await p.evaluate(() => { const d = document.querySelector('#dlCard details'); d.open = true; }); await p.fill('#dlCard [data-lieu-alt]', '60'); await p.click('#dlCard [data-lieu-save]'); await p.waitForTimeout(500);
  await p.click('#pushBtn'); const [fit] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }), p.click('#pushBox [data-fit-go]')]);
  const zip = await (async () => { const st = await fit.createReadStream(); const ch = []; for await (const c of st) ch.push(c); return Buffer.concat(ch); })();
  ok(/^seances-tempo-.*\.zip$/.test(fit.suggestedFilename()) && zip.readUInt32LE(0) === 0x04034b50 && zip.includes(Buffer.from('.FIT')), `Montre : séances exportées en fichiers FIT (${fit.suggestedFilename()}, ${zip.length} octets)`);
  await p.click('#pushBtn');
}
// profil triathlète : toutes les pages sont présentes (course et « Mon sport »)
await go(p, 'moi'); await p.click('#moi [data-profil="triathlete"]'); await p.waitForTimeout(600);
await go(p, 'sport'); await p.waitForSelector('#spTests');
await p.evaluate(() => { document.querySelectorAll('#spTests details').forEach((x) => (x.open = true)); });
await p.fill('#spP20', '250'); await p.click('#spUseFtp'); await p.waitForTimeout(300); await p.evaluate(() => { document.querySelectorAll('#spTests details').forEach((x) => (x.open = true)); }); await p.fill('#spT400', '7:10'); await p.fill('#spT200', '3:20'); await p.click('#spUseCss'); await p.waitForTimeout(300);
const ms = await p.evaluate(() => JSON.parse(localStorage.getItem('coach-ms') || '{}'));
ok(ms.ftp === 238 && ms.css === 115, `Tests guidés : FTP ${ms.ftp} W (95 % de 250 W), CSS ${ms.css} s/100 m ((430 − 200) ÷ 2)`);
for (const tab of await p.$$eval('#lanes button[aria-controls]', (bs) => bs.map((x) => x.getAttribute('aria-controls')))) {
  await go(p, tab); await p.waitForTimeout(250);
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

// --- téléphones émulés (iPhone, Android) : écran tactile, agent mobile, données du parcours ci-dessus (stockage local + base locale)
{
  const etat = await p.context().storageState({ indexedDB: true });
  const { readFileSync: lire } = await import('node:fs');
  for (const [nom, d] of [['iPhone', devices['iPhone 13']], ['Android', devices['Pixel 7']]]) {
    const { defaultBrowserType, ...dev } = d; void defaultBrowserType;
    const ctx = await b.newContext({ ...dev, locale: 'fr-FR', storageState: etat }); const m = await ctx.newPage(); const merr = []; m.on('pageerror', (e) => merr.push(e.message));
    await m.route(/fonts\.(googleapis|gstatic)\.com|open-meteo\.com/, (r) => r.abort());
    await m.goto(APP); await m.waitForSelector('#tabbar [data-sec]', { timeout: 30000 }); await m.waitForTimeout(800);
    // chaque rubrique au toucher : rien ne dépasse, boutons de la barre assez grands
    const trop = [];
    for (const sec of await m.$$eval('#tabbar [data-sec]', (bs) => bs.map((x) => x.dataset.sec))) {
      await m.tap(`#tabbar [data-sec="${sec}"]`); await m.waitForTimeout(500);
      if (sec === 'demarrer') { const o = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (o > 0) trop.push(`${sec} +${o} px`); await m.tap('.dm-x'); await m.waitForTimeout(300); continue; }
      const o = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (o > 0) trop.push(`${sec} +${o} px`);
    }
    const petits = await m.$$eval('#tabbar [data-sec]', (bs) => bs.filter((x) => { const r = x.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).length);
    ok(trop.length === 0 && petits === 0, `${nom} : rubriques au toucher sans débordement (${trop.join(', ') || 'aucun'}), cibles ≥ 44 px (${petits} trop petite(s))`);
    // sauvegarde : téléchargement (sans accès), puis restauration
    await m.tap('#tabbar [data-sec="moi"]'); await m.waitForSelector('#svDl', { timeout: 5000 });
    const [dl] = await Promise.all([m.waitForEvent('download'), m.tap('#svDl')]); const fichier = await dl.path(); const sv = JSON.parse(lire(fichier, 'utf8'));
    ok(sv.format === 'tempo-sauvegarde' && !('coach-sync' in sv.ls) && !('coach-hk' in sv.ls) && (sv.data?.runs?.length || 0) > 10, `${nom} : sauvegarde téléchargée (${sv.data?.runs?.length || 0} sorties, ${Object.keys(sv.ls).length} réglages, sans les accès)`);
    const buts = await m.evaluate(() => localStorage.getItem('coach-goals'));
    await m.evaluate(() => localStorage.setItem('coach-goals', '[]'));
    await m.setInputFiles('#svFile', fichier); await m.waitForSelector('#svOk:not([hidden])', { timeout: 5000 });
    await Promise.all([m.waitForEvent('load', { timeout: 15000 }), m.tap('#svOk')]); await m.waitForSelector('#tabbar [data-sec]', { timeout: 30000 });
    ok(await m.evaluate(() => localStorage.getItem('coach-goals')) === buts && await m.evaluate(() => !!JSON.parse(localStorage.getItem('coach-sync') || '{}').token), `${nom} : restauration (objectifs retrouvés, accès au compte gardé)`);
    // hors connexion : bandeau, appli relancée depuis le cache, retour du réseau
    await m.waitForTimeout(1500); await ctx.setOffline(true); await m.waitForTimeout(300);
    const ban = await m.isVisible('#horsLigne');
    await m.reload().catch(() => {}); const relance = await m.waitForSelector('#tabbar [data-sec]', { timeout: 20000 }).then(() => true, () => false);
    await ctx.setOffline(false); await m.waitForTimeout(500);
    ok(ban && relance && !(await m.isVisible('#horsLigne')), `${nom} : hors connexion (bandeau ${ban ? 'affiché' : 'absent'}, relance ${relance ? 'depuis le cache' : 'impossible'})`);
    // journal d'erreurs anonyme : une erreur non rattrapée part vers /err, sans jeton
    const req = m.waitForRequest((r) => r.url().endsWith('/err'), { timeout: 5000 }).catch(() => null);
    await m.evaluate(() => setTimeout(() => { throw new Error('essai e2e du journal'); }));
    const rq = await req; const corps = rq ? rq.postData() || '' : '';
    ok(!!rq && /essai e2e du journal/.test(corps) && !rq.headers()['authorization'] && !/coach-|token/i.test(corps), `${nom} : erreur signalée au serveur, anonyme (${corps.length} octets)`);
    if (SHOTS) await m.screenshot({ path: `${SHOTS}/e2e_${nom.toLowerCase()}.png` });
    { const vraies = merr.filter((x) => !/essai e2e du journal/.test(x)); ok(vraies.length === 0, `${nom} : aucune erreur JavaScript` + (vraies.length ? ' : ' + vraies.slice(0, 3).join(' | ') : '')); }
    await ctx.close();
  }
}
ok(errs.length === 0, 'aucune erreur JavaScript' + (errs.length ? ' : ' + errs.join(' | ') : ''));
await b.close(); process.exit(failed ? 1 : 0);
