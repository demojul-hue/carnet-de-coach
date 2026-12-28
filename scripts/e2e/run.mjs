// Version de base, celle que tout le monde voit ; la version débutant est testée par run-debutant.mjs.
// Test de bout en bout de Tempo V2 : serveur réel (wrangler dev) qui sert l'appli, contre de fausses montres (mock-upstream).
// Le plus simple : bash scripts/e2e/all.sh [dossier-captures] (lance tout).
// Contrôles : onboarding avec COROS (page COROS simulée, retour, synchro), avec Garmin (clé), avec l'archive Strava,
// rien d'inventé (profil prérempli par la montre), objectif → plan, plan gardé après rechargement, chaque écran sans
// erreur JavaScript ni débordement à 360 px, utilisateur de l'ancienne appli renvoyé à l'onboarding sans perdre ses séances.
import { createRequire } from 'node:module';
import { crc32 } from 'node:zlib';
import { mkdirSync } from 'node:fs';
import { sansMontre } from './sans-montre.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const APP = process.env.APP_URL || 'http://localhost:8787/';
const SHOTS = process.argv[2]; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let failed = 0;
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) { failed++; if (process.env.GITHUB_ACTIONS) console.log(`::error title=e2e::${String(m).replace(/\r?\n/g, ' ').slice(0, 200)}`); } };
// captures pour relire le parcours : jamais bloquantes (sur la CI, une animation lourde peut retarder la capture)
const shot = async (p, n) => { if (!SHOTS) return; try { await p.screenshot({ path: `${SHOTS}/${n}.png`, timeout: 15000 }); } catch (e) { console.log(`(capture ${n} non prise : ${e.message.split('\n')[0]})`); } };

const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs = [];
process.on("exit", () => { if (errs.length) console.log("Erreurs de la page :", errs.slice(0, 5)); });
const newPhone = async (init) => {
  // animations réduites (préférence respectée par l'appli) : la CI, sans carte graphique, reste fluide
  const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, locale: 'fr-FR', deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  if (init) await ctx.addInitScript(init);
  // ENCOCHE=1 : simule l'iPhone (barre d'état 47 px avec l'île, barre d'accueil 34 px) ; Chromium n'a pas d'encoche
  if (process.env.ENCOCHE) await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style');
    st.textContent = ':root{--sat:47px!important;--sab:34px!important}#faux-iphone-h,#faux-iphone-b{position:fixed;left:0;right:0;z-index:9999;pointer-events:none}#faux-iphone-h{top:0;height:47px}#faux-iphone-h i{position:absolute;top:11px;left:50%;width:120px;height:34px;margin-left:-60px;border-radius:20px;background:#000}#faux-iphone-h b{position:absolute;top:15px;left:28px;font:600 15px system-ui;color:#000}#faux-iphone-b{bottom:8px;height:5px;width:134px;left:50%;margin-left:-67px;border-radius:3px;background:#000}';
    document.head.append(st);
    document.body.insertAdjacentHTML('beforeend', '<div id="faux-iphone-h"><b>9:41</b><i></i></div><div id="faux-iphone-b"></div>');
  }));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(e.message + ' (' + String(e.stack || '').split('\n')[1]?.trim() + ')'));
  // polices Google : hors du test (pas de réseau extérieur)
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  return page;
};
const step = (p) => p.evaluate(() => document.querySelector('.ob-scr')?.dataset.step || null);
// clic direct dans la page : les boutons de l'onboarding sont animés en continu, Playwright les jugerait « instables » sur une machine lente (CI)
const act = async (p, a, v, wait = 350) => {
  const sel = `.ob [data-act="${a}"]${v ? `[data-v="${v}"]` : ''}`;
  await p.waitForSelector(sel, { state: 'attached', timeout: 30000 });
  await p.evaluate((sel) => document.querySelector(sel).click(), sel); await p.waitForTimeout(wait);
};
const disabled = (p) => p.evaluate(() => document.querySelector('#ob-next')?.getAttribute('aria-disabled') === 'true');
const waitStep = async (p, s, ms = 120000) => { const t = Date.now(); while (Date.now() - t < ms) { if ((await step(p)) === s) return true; await p.waitForTimeout(500); } return false; };
const finirOnboarding = async (p) => {
  const vus = [];
  for (let i = 0; i < 20; i++) {
    const s = await step(p); vus.push(s); if (s === 'recap' || !s) break;
    if (s === 'coeur' && !p.__coeur) {
      p.__coeur = 1;
      const vu = await p.evaluate(() => document.querySelector('.ob .ob-est').textContent);
      await shot(p, 'coeur-montre');
      await act(p, 'fc', 'moi'); await p.fill('.ob input[data-in="fcmax"]', '199'); await p.fill('.ob input[data-in="fcrepos"]', '120'); await p.waitForTimeout(300);
      const refuse = await disabled(p);
      await p.fill('.ob input[data-in="fcrepos"]', '50'); await p.waitForTimeout(300);
      const t = await p.evaluate(() => JSON.parse(localStorage.getItem('tempo-test') || 'null'));
      await shot(p, 'coeur-saisie');
      ok(/FC max : \d{3} bpm/.test(vu) && refuse && !(await disabled(p)) && t && t.hrMax === 199 && t.hrRest === 50, `étape Ton cœur : FC de la montre affichée, saisie contrôlée puis gardée (${vu.replace(/\s+/g, ' ').slice(0, 90)})`);
      await act(p, 'fc', 'montre'); await p.waitForTimeout(200);
      ok(!(await p.evaluate(() => localStorage.getItem('tempo-test'))), 'étape Ton cœur : revenir aux valeurs de la montre efface la saisie');
    }
    // santé : 8 questions oui/non, toutes à « non » (sinon l'étape reste incomplète)
    if (s === 'sante') { await p.evaluate(() => { for (let i = 0; i < 8; i++) { const b = document.querySelector('.ob [data-act="sante"][data-v="non"][aria-pressed="false"]'); if (b) b.click(); } }); await p.waitForTimeout(300); if (!p.__sante) { p.__sante = 1; await shot(p, '02-sante'); } }
    if (s === 'exp' && !p.__exp) { p.__exp = 1; await shot(p, '02-experience'); }
    if (s === 'refs' && !p.__refs) {
      p.__refs = 1;
      // chrono effacé, année gardée : l'étape reste franchissable
      const k = await p.evaluate(() => { const i = [...document.querySelectorAll('.ob input[data-in="time"]')].find((x) => x.value); return i ? i.dataset.k : null; });
      if (k) { await p.fill(`.ob input[data-in="time"][data-k="${k}"]`, ''); await p.waitForTimeout(400); }
      ok(!!k && !(await disabled(p)), `références : année sans chrono acceptée (${k || 'aucun chrono prérempli'})`);
      // un vieux 800 m aberrant (5:24 en 2021) ne bloque pas l'étape et c'est lui qui est signalé, pas les bons temps
      await p.fill('.ob input[data-in="time"][data-k="800"]', '5:24'); await p.fill('.ob input[data-in="year"][data-k="800"]', '2021');
      await p.fill('.ob input[data-in="time"][data-k="5k"]', '18:23'); await p.fill('.ob input[data-in="year"][data-k="5k"]', '2025');
      await p.fill('.ob input[data-in="time"][data-k="10k"]', '37:00'); await p.fill('.ob input[data-in="year"][data-k="10k"]', '2025'); await p.waitForTimeout(400);
      const r8 = await p.evaluate(() => ({ i800: document.querySelector('[data-info="800"]').textContent, e5: document.querySelector('[data-err="5k"]').textContent }));
      ok(!(await disabled(p)) && /ne colle pas/.test(r8.i800) && !r8.e5, 'références : un vieux 800 m incohérent est signalé sans bloquer l’étape');
      // clavier chiffré de l'iPhone (sans « / ») : « 112025 » tapé chiffre par chiffre donne « 11/2025 »
      await p.fill('.ob input[data-in="year"][data-k="5k"]', ''); await p.type('.ob input[data-in="year"][data-k="5k"]', '112025');
      const ma = await p.inputValue('.ob input[data-in="year"][data-k="5k"]');
      await p.fill('.ob input[data-in="year"][data-k="5k"]', ''); await p.type('.ob input[data-in="year"][data-k="5k"]', '2024');
      const an = await p.inputValue('.ob input[data-in="year"][data-k="5k"]');
      ok(ma === '11/2025' && an === '2024', `références : mois sans « / » (${ma}, ${an})`);
      for (const k2 of ['800', '5k', '10k']) { await p.fill(`.ob input[data-in="time"][data-k="${k2}"]`, ''); await p.fill(`.ob input[data-in="year"][data-k="${k2}"]`, ''); }
      await p.waitForTimeout(300);
    }
    if (await disabled(p)) {
      await p.evaluate(() => { for (const g of document.querySelectorAll('.ob-body [role=radiogroup], .ob-body .ob-grid')) if (!g.querySelector('[aria-checked=true],[aria-pressed=true]')) g.querySelector('[data-act]')?.click(); });
      await p.waitForTimeout(300);
    }
    // étape encore incomplète (date de naissance non fournie par Strava…) : « Passer », comme le ferait la personne
    if (await disabled(p)) { await act(p, 'skip'); continue; }
    await act(p, 'next');
  }
  return vus;
};
// barre à 5 rubriques ; Moi, Feedback et Le mot du coach s'ouvrent par des boutons, Progrès s'ouvre ici sur « Niveau », Analyses est sa page « Sorties »
const onglet = async (p, t) => { await p.evaluate((t) => window.TempoNav.go(t === 'progres' ? 'niveau' : t), t); await p.waitForTimeout(3500); };
const actif = (p) => p.evaluate(() => [...document.querySelectorAll('.screen.active')].map((s) => s.id).join());
// la page ne défile pas de côté (les écrans coupent ce qui déborde : overflow-x hidden)
const deborde = (p) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);

// Progrès : chaque page et chaque sous-page s'affichent sans erreur (données parfois clairsemées)
const toutProgres = async (p, nom) => {
  await onglet(p, 'progres'); const avant = errs.length;
  for (let i = 0; i < 5; i++) { await p.evaluate((i) => document.querySelectorAll('#s-progres .seg button')[i]?.click(), i); await p.waitForTimeout(600); }
  for (const k of ['proj', 'stats', 'prog', 'labo']) { await p.evaluate((k) => document.querySelector(`#s-progres [data-sub="${k}"]`)?.click(), k); await p.waitForTimeout(500); }
  const nan = await p.evaluate(() => /NaN|undefined/.test(document.querySelector('#s-progres').innerText));
  ok(errs.length === avant && !nan, `${nom} : Progrès, toutes les pages sans erreur ni « NaN »`);
};
// appli prête après un rechargement : données chargées et tous les écrans en place (CI plus lente que le poste local)
const marquer = (p) => p.evaluate(() => { window.__e2eAvant = 1; });
const pret = async (p) => { await p.waitForTimeout(1500); await p.waitForFunction(() => !window.__e2eAvant && window.TempoVrai && window.TempoPlan && document.querySelector('.screen.active'), null, { timeout: 90000 }); await p.waitForTimeout(2500); };
const finirSansObjectif = async (p) => { await finirOnboarding(p); await marquer(p); await act(p, 'finish', null, 200); await pret(p); };

/* archive Strava minimale : activities.csv dans un .zip (sans compression) */
function zipStore(files) {
  const parts = [], cd = []; let off = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name), d = Buffer.from(data), c = crc32(d);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(c, 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(n.length, 26);
    const e = Buffer.alloc(46); e.writeUInt32LE(0x02014b50, 0); e.writeUInt16LE(20, 4); e.writeUInt16LE(20, 6); e.writeUInt32LE(c, 16); e.writeUInt32LE(d.length, 20); e.writeUInt32LE(d.length, 24); e.writeUInt16LE(n.length, 28); e.writeUInt32LE(off, 42);
    parts.push(h, n, d); cd.push(e, n); off += 30 + n.length + d.length;
  }
  const cdb = Buffer.concat(cd), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cdb.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cdb, end]);
}
const csv = ['Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Moving Time,Max Heart Rate,Average Heart Rate,Elevation Gain,Filename'];
for (let i = 0; i < 40; i++) {
  const d = new Date(Date.now() - (i * 3 + 1) * 86400e3); const km = i % 7 === 0 ? 18 : i === 5 ? 10.02 : 9;
  const mov = i === 5 ? 2490 : Math.round(km * 330);
  csv.push(`${1000 + i},"${d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}, 7:00:00 AM",Course ${i},Run,${mov + 30},${km},${mov},178,150,40,`);
}
const STRAVA = zipStore([['export/activities.csv', csv.join('\n')]]);

// 1. téléphone neuf, montre COROS
const p = await newPhone();
await p.goto(APP, { waitUntil: 'domcontentloaded', timeout: 60000 }); await waitStep(p, 'langue', 60000);
ok((await step(p)) === 'langue', 'premier lancement : l’onboarding démarre');
ok(!(await deborde(p)), 'onboarding : rien ne dépasse à 360 px');
await act(p, 'lang', 'fr'); await act(p, 'next');
await p.fill('#ob-prenom', 'Julien'); await act(p, 'next');
await act(p, 'brand', 'coros');
ok(await p.evaluate(() => /Comment connecter ta COROS/.test(document.querySelector('.ob-note')?.textContent || '')), 'COROS : note explicative affichée');
await p.click('.ob [data-in="consent"]'); await p.waitForTimeout(200);
await shot(p, '01-montre');
const vu = []; const note = (r) => { if (/\/session|\/coros/.test(r.url())) vu.push(`${r.status()} ${r.url().replace(/\?.*/, '')}`); }; p.on('response', note);
await act(p, 'next');
// page COROS jamais ouverte : on dit où l'onboarding s'est arrêté (les captures de la CI ne se lisent pas dans le journal)
await p.waitForURL(/\/coros\/callback/, { timeout: 90000 }).catch(async (e) => {
  console.log('✗ page COROS non ouverte :', p.url(), await p.evaluate(() => [document.querySelector('.ob-scr')?.dataset.step, document.querySelector('#ob-next')?.outerHTML, document.querySelector('.ob [data-in="consent"]')?.checked, document.querySelector('.ob-body')?.innerText.slice(0, 400)]).catch(String), 'réponses :', vu, 'erreurs :', errs); throw e;
});
p.off('response', note);
ok(/COROS est connecté/.test(await p.textContent('body')), 'COROS : autorisation acceptée, page de retour affichée');
await p.click('text=Retour à l’appli');
ok(await waitStep(p, 'strava', 180000), 'retour dans l’appli : synchro faite, onboarding repris à l’étape Strava');
const etat = await p.evaluate(() => window.TempoDonnees.etat());
ok(etat.connecte && etat.sorties > 20, `séances de la montre gardées sur le téléphone (${etat.sorties})`);
await act(p, 'strava', 'later'); await act(p, 'next');
ok((await step(p)) === 'profil', 'étape Profil');
const taille = await p.inputValue('#ob-taille').catch(() => '');
ok(taille === '178', `profil prérempli par la montre (taille ${taille} cm), rien d’inventé`);
await shot(p, '02-profil');
const vus = await finirOnboarding(p);
ok(vus.includes('sante') && (await p.evaluate(() => Object.keys(window.TempoOnboarding.state().sante).length)) === 8 && !vus.includes('volume') && !vus.includes('attentes') && (await step(p)) === 'recap', `onboarding parcouru jusqu’au récapitulatif : santé posée, ni volume ni attentes (${vus.join(' › ')})`);
ok(await p.evaluate(() => !/\bplan\b/i.test(document.querySelector('.ob [data-act="finish"]').textContent)), 'fin de l’onboarding : aucun plan proposé');
await shot(p, '02-recap');
await marquer(p); await act(p, 'finish', null, 200);
await pret(p);
ok(await p.evaluate(() => !!localStorage.getItem('tempo-profil')), 'onboarding terminé : réponses gardées (tempo-profil)');
ok((await p.evaluate(() => window.TempoVrai.etat)) === 'noobj' && (await p.evaluate(() => !JSON.parse(localStorage.getItem('tempo-profil')).EP)), 'Aujourd’hui : sans objectif ni plan, avec les données de la montre');
const v = await p.evaluate(() => ({ cases: (TempoVrai.cases || []).length, dispo: TempoVrai.dispo && TempoVrai.dispo.score, dbf: (TempoVrai.debrief || []).length, txt: document.querySelector('#s-jour .dispo-num').textContent }));
ok(v.cases === 6 && v.dbf > 0, `six cases et ${v.dbf} séances jugées, calculées sur les vraies sorties`);
ok(v.dispo == null || String(v.dispo) === v.txt.trim(), `disponibilité affichée = calculée (${v.txt.trim()})`);
ok(!(await p.evaluate(() => /Club du mardi|Léa|78 \/ 100|Samedi 28 novembre/.test(document.body.innerText))), 'aucune donnée d’exemple du prototype à l’écran');
await shot(p, '03-aujourdhui');

// 2. objectif → plan
await p.evaluate(() => document.querySelector('[data-goal-open]').click()); await p.waitForTimeout(1200);
await act(p, 'gtype', 'course'); await act(p, 'next');
await act(p, 'gdist', 'semi');
await p.fill('#ob-gdate', new Date(Date.now() + 84 * 86400e3).toISOString().slice(0, 10)); await p.waitForTimeout(300); await act(p, 'next');
// volume actuel : demandé avec l'objectif (plus dans l'onboarding), prérempli par les séances
const vn = await p.evaluate(() => ({ s: document.querySelector('.ob-scr')?.dataset.step, t: document.querySelector('.ob-body')?.textContent || '', n: document.getElementById('ob-vol-n')?.textContent, tempo: document.querySelector('[data-act="kmvc"][data-v="tempo"]')?.getAttribute('aria-pressed') }));
ok(vn.s === 'volume' && vn.tempo === 'true' && /8 dernières semaines de séances|Avant ta pause|Depuis ta reprise/.test(vn.t) && +vn.n > 0 && !(await disabled(p)), `objectif : volume actuel proposé par Tempo d’après les séances (${vn.n} km/sem)`);
await shot(p, '04-volume-actuel');
// pause d'un mois après 100 km/sem (core/volactuel.ts) : l'écran explique le départ réduit (données posées pour la capture)
const sauve = await p.evaluate(() => { const O = window.TempoOnboarding.state(); const s = { P: O.kmvProp, V: O.kmvVol, k: O.kmv }; O.kmvProp = 60; O.kmvVol = { depart: 60, habituel: 100, moy8: 50, vides: 0, pause: 30, enCours: true, depuis: null, facteur: 0.6 }; return s; });
await act(p, 'kmvc', 'tempo');
const tp = await p.evaluate(() => document.querySelector('.ob-body').textContent);
ok(/Avant ta pause, tu courais 100 km/.test(tp) && /repartir à 60 km/.test(tp), 'volume actuel après un mois sans courir : habituel 100 km, départ proposé 60 km');
await shot(p, '04-volume-pause');
await p.evaluate((s) => { const O = window.TempoOnboarding.state(); O.kmvProp = s.P; O.kmvVol = s.V; }, sauve);
await act(p, 'kmvc', 'tempo');
await act(p, 'kmvc', 'moi');
ok((await p.getAttribute('#ob-vol', 'max')) === '250', 'volume actuel : « Mon volume » ouvre le réglage, jusqu’à 250 km par semaine');
await shot(p, '04-volume-actuel-moi');
await act(p, 'kmvc', 'tempo'); await act(p, 'next');
await act(p, 'gsess', '5'); await act(p, 'gbi', 'non'); for (const d of ['lu', 'me', 'je', 've', 'di']) await act(p, 'gday', d);
await act(p, 'gpiste', 'oui'); await act(p, 'gpday', 'me'); await act(p, 'glong', 'di'); await act(p, 'gdur', '60');
ok(await p.evaluate(() => { const b = document.querySelector('[data-act="gpday"][data-v="me"]'); return !!b && b.getBoundingClientRect().height > 0 && b.getAttribute('aria-pressed') === 'true'; }), 'objectif : « Jour(s) de piste » visible et choisi');
await shot(p, '04-disponibilites'); await act(p, 'next');
// volume au pic : proposition de Tempo (12 derniers mois, niveau) ou volume choisi par le coureur
const vp = await p.evaluate(() => ({ s: document.querySelector('.ob-scr')?.dataset.step, t: document.querySelector('.ob-body')?.textContent || '' }));
ok(vp.s === 'volplan' && /Ton objectif \(.*\) : environ \d+ km par semaine au pic/.test(vp.t) && /12 derniers mois/.test(vp.t) && /Fourchette conseillée : \d+ à \d+ km/.test(vp.t) && /VDOT/.test(vp.t), `volume au pic : Tempo propose une fourchette (${(vp.t.match(/Fourchette conseillée : \d+ à \d+ km/) || [''])[0]})`);
await act(p, 'gvol', 'moi');
await p.evaluate(() => { const r = document.getElementById('ob-pv'); r.value = '240'; r.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(300);
const pvm = await p.evaluate(() => document.getElementById('ob-m-pv')?.textContent || '');
ok(/le plan y montera quand même/.test(pvm), `volume choisi trop haut : Tempo prévient sans plafonner (${pvm.slice(0, 60)}…)`);
await shot(p, '04-volume-au-pic');
await act(p, 'gvol', 'tempo'); await act(p, 'next');
await act(p, 'gcx', 'non'); await act(p, 'next', null, 1500);
await p.waitForSelector('#ob-see', { state: 'visible', timeout: 30000 }); await p.waitForTimeout(12000);
await shot(p, '04-construction');
await marquer(p); await p.evaluate(() => document.querySelector('#ob-see').click());
await pret(p);
ok((await actif(p)) === 's-plan', 'plan construit : l’appli s’ouvre sur le Plan');
const pl = await p.evaluate(() => window.TempoVrai.plan && [TempoVrai.plan.semaine, TempoVrai.plan.total]);
ok(pl && pl[0] === 1 && pl[1] >= 8, `plan sur mesure : semaine ${pl && pl[0]} sur ${pl && pl[1]}`);
await shot(p, '05-plan');
// rechargement : pas de nouvel onboarding, même plan
await p.reload(); await pret(p);
ok(!(await step(p)) && (await p.evaluate(() => window.TempoVrai.etat)) === 'plan', 'après rechargement : pas d’onboarding, le plan est toujours là');
// course posée à sa vraie date (jour de la semaine choisi), et pas une semaine trop tôt
const rd = await p.evaluate(() => { const j = JSON.parse(localStorage.getItem('tempo-profil')); const EP = j.EP, d = new Date(j.O.g.date + 'T12:00:00'); const last = EP.weeks[EP.weeks.length - 1];
  const due = Math.floor((d - new Date(EP.debut)) / (7 * 864e5)) + 1; return { idx: last.days.findIndex((x) => x.f === 'race'), dow: (d.getDay() + 6) % 7, n: EP.weeks.length, due }; });
ok(rd.idx === rd.dow && rd.n === rd.due, `course principale à sa date : semaine ${rd.n} (attendue ${rd.due}), jour ${rd.idx} (attendu ${rd.dow})`);
// modifier l'objectif depuis le Plan : ajout d'un 10 km de préparation dans 6 semaines
await onglet(p, 'plan');
await p.evaluate(() => document.querySelector('#s-plan [data-goal-open]').click()); await p.waitForTimeout(1200);
await act(p, 'next'); await act(p, 'gaadd'); await act(p, 'gadist', '0:10k');
const d10 = new Date(Date.now() + 42 * 86400e3).toISOString().slice(0, 10);
await p.fill('.ob input[data-in="ga-name"][data-i="0"]', '10 km du parc'); await p.fill('.ob input[data-in="ga-date"][data-i="0"]', d10); await p.waitForTimeout(400);
await act(p, 'gaprio', '0:C');
ok(!(await disabled(p)) && /Course en charge/.test(await p.textContent('[data-ga-m="0"]')), 'objectif : une course en charge se remplit et se valide');
await shot(p, '05-course-en-charge');
await act(p, 'next'); await act(p, 'next');
// jours sans course (demande de judo, 28 déc. 2026) : une semaine de ski dans 3 semaines, du lundi au dimanche
const ski = await p.evaluate(() => { const n = new Date(), l = new Date(n.getFullYear(), n.getMonth(), n.getDate() - (n.getDay() + 6) % 7 + 21), f = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; return [f(l), f(new Date(l.getFullYear(), l.getMonth(), l.getDate() + 6))]; });
await act(p, 'abadd'); ok(await disabled(p), 'jours sans course : une période vide bloque « Continuer »');
await p.fill('.ob input[data-in="ab-de"]', ski[0]); await p.waitForTimeout(200);
ok((await p.inputValue('.ob input[data-in="ab-a"]')) === ski[0], 'jours sans course : le dernier jour suit le premier');
await p.fill('.ob input[data-in="ab-a"]', ski[1]); await p.waitForTimeout(300);
ok(!(await disabled(p)) && /7 jours · semaine 4 du plan/.test(await p.textContent('[data-ab-m="0"]')) && !(await deborde(p)), 'jours sans course : une semaine se remplit et se valide');
await p.evaluate(() => document.querySelector('#ob-abs').scrollIntoView({ block: 'center' })); await shot(p, '05-jours-sans-course');
await act(p, 'next'); await act(p, 'next'); await act(p, 'next', null, 1500);
await p.waitForSelector('#ob-see', { state: 'visible', timeout: 30000 }); await p.waitForTimeout(12000);
await marquer(p); await p.evaluate(() => document.querySelector('#ob-see').click()); await pret(p);
const ga = await p.evaluate((d10) => { const EP = JSON.parse(localStorage.getItem('tempo-profil')).EP, d = new Date(d10 + 'T12:00:00'); const w = Math.floor((d - new Date(EP.debut)) / (7 * 864e5)), i = (d.getDay() + 6) % 7;
  return { s: EP.weeks[w] && EP.weeks[w].days[i], li: document.querySelectorAll('#s-plan .goal-cs:first-of-type li').length, v: EP.v, edit: !!document.querySelector('#s-plan [data-goal-open]') }; }, d10);
ok(ga.s && ga.s.f === 'race' && ga.s.t === '10 km du parc · en charge' && ga.s.charge && ga.li === 1 && ga.v >= 2 && ga.edit, `course en charge dans le plan, à sa date, listée sous l’objectif (${ga.s && ga.s.t})`);
{ // la semaine de ski : aucune séance, semaine légère, reprise ensuite, rappelée dans le Plan
  const A = await p.evaluate(() => { const EP = JSON.parse(localStorage.getItem('tempo-profil')).EP, W = EP.weeks; return { off: W[3].days.every((d) => d.off && d.f === 'r'), l: W[3].light && W[4].light, dur: W[4].days.some((d) => ['q', 'v'].includes(d.f)), v: [W[2].vol, W[3].vol, W[4].vol, W[5].vol], li: [...document.querySelectorAll('#s-plan .goal-cs li b')].some((b) => /Sans course/.test(b.textContent)) }; });
  ok(A.off && A.l && !A.dur && A.li, `jours sans course : semaine vide, reprise facile, rappel dans le Plan (${A.v.join(' → ')} km)`);
  await p.evaluate(() => document.querySelector('#s-plan .tl-ch button[data-w="4"]').click()); await p.waitForTimeout(900);
  ok(await p.evaluate(() => (document.querySelector('#days')?.textContent.match(/Jour sans course/g) || []).length === 7 && /Semaine sans course, comme prévu/.test(document.querySelector('#s-plan .coach')?.textContent || '')) && !(await deborde(p)), 'Plan › semaine sans course : lisible jour par jour'); await shot(p, '05-plan-sans-course');
}
// « Mettre à jour mon plan » : même volume de départ (montre + Strava réunies), sans retour au plan d'avant (retiré le 24 déc. 2026)
const pv = await p.evaluate(() => { const EP = JSON.parse(localStorage.getItem('tempo-profil')).EP; return { v: EP.weeks[0].vol, n: EP.weeks.length, c: (EP.courses || []).length }; });
await marquer(p); await p.evaluate(() => window.TempoOnboarding.majPlan()); await pret(p);
const pm = await p.evaluate(() => { const EP = JSON.parse(localStorage.getItem('tempo-profil')).EP; return { v: EP.weeks[0].vol, b: !!document.querySelector('#s-plan [data-plan-avant]') }; });
ok(pm.v >= pv.v * 0.9 && !pm.b, `mise à jour du plan : volume de départ ${pv.v} → ${pm.v} km, sans bouton de retour au plan d’avant`);
// plan fait ou relevé par la version annulée du 11 déc. (PLAN_V 16, niveau relevé par une performance) : refait d'office au calcul d'avant
const va = await p.evaluate(() => { const j = JSON.parse(localStorage.getItem('tempo-profil')); const v0 = j.EP.vdot; j.EP.v = 16; j.EP.vdot = Math.round((v0 + 3) * 10) / 10; j.EP.releves = [{ at: Date.now(), de: v0, a: j.EP.vdot, n: 1, ecart: 3, perf: '10 km en 35:00' }]; localStorage.setItem('tempo-profil', JSON.stringify(j)); return v0; });
await p.reload(); await p.waitForFunction(() => { try { return JSON.parse(localStorage.getItem('tempo-profil')).EP.v > 16; } catch (e) { return false; } }, null, { timeout: 60000 }).catch(() => {}); await pret(p);
const vb = await p.evaluate(() => { const EP = JSON.parse(localStorage.getItem('tempo-profil')).EP; return { v: EP.v, vd: EP.vdot, perf: (EP.releves || []).some((x) => x.perf), avant: !!localStorage.getItem('tempo-plan-avant') }; });
ok(vb.v > 16 && Math.abs(vb.vd - va) < 0.15 && !vb.perf && !vb.avant, `plan de la version annulée refait au calcul d’avant (VDOT ${va} → ${va + 3} → ${vb.vd})`);
// Objectif › volume actuel réglé à la main : il devient le volume de départ du plan
const g0 = await p.evaluate(() => JSON.parse(localStorage.getItem('tempo-profil')).O.g.date);
await onglet(p, 'plan');
await p.evaluate(() => document.querySelector('#s-plan [data-goal-open]').click()); await p.waitForTimeout(1200);
await act(p, 'next'); await act(p, 'next'); await waitStep(p, 'volume', 10000); await act(p, 'kmvc', 'moi');
await p.evaluate(() => { const r = document.getElementById('ob-vol'); r.value = '70'; r.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(300);
for (let i = 0; i < 5 && !(await p.$('#ob-see')); i++) await act(p, 'next', null, 1500);
await p.waitForSelector('#ob-see', { state: 'visible', timeout: 30000 }); await p.waitForTimeout(12000);
await marquer(p); await p.evaluate(() => document.querySelector('#ob-see').click()); await pret(p);
const ed = await p.evaluate(() => { const j = JSON.parse(localStorage.getItem('tempo-profil')); return { k: j.EP && j.EP.kmNow, s: j.EP && j.EP.src.kmWeek, d: j.O.g && j.O.g.date, w: j.EP && j.EP.weeks[0].vol }; });
ok(ed.k === 70 && ed.s === 'déclaré' && ed.d === g0 && ed.w > 0, `volume actuel réglé avec l’objectif = volume de départ : ${ed.k} km/sem, semaine 1 = ${ed.w} km`);
// Moi › Modifier mes réponses : même objectif, le plan est refait avec les réponses à jour (volume gardé)
await onglet(p, 'moi');
ok(await p.evaluate(() => !!document.querySelector('#s-moi [data-ob-edit]')), 'Moi : « Modifier mes réponses »');
await p.evaluate(() => window.TempoOnboarding.start('refs', false)); await waitStep(p, 'refs');
for (let i = 0; i < 6 && (await step(p)) !== 'recap'; i++) { if (await disabled(p)) await act(p, 'skip'); else await act(p, 'next'); }
ok((await step(p)) === 'recap' && /refaire mon plan/.test(await p.evaluate(() => document.querySelector('.ob [data-act="finish"]').textContent)), 'fin des réponses modifiées : « Enregistrer et refaire mon plan »');
await marquer(p); await act(p, 'finish', null, 500); await pret(p);
const ed2 = await p.evaluate(() => { const j = JSON.parse(localStorage.getItem('tempo-profil')); return { k: j.EP && j.EP.kmNow, d: j.O.g && j.O.g.date }; });
ok(ed2.k === 70 && ed2.d === g0, `réponses modifiées : plan refait, même objectif, volume gardé (${ed2.k} km/sem)`);
for (const t of ['jour', 'plan', 'muscu', 'nutrition', 'progres', 'moi', 'coach', 'feedback']) {
  await onglet(p, t);
  ok((await actif(p)) === 's-' + t && !(await deborde(p)), `${t} : écran ouvert, rien ne dépasse à 360 px`);
  await shot(p, '06-' + t);
}
// Progrès › Forme : le chiffre est expliqué, plus d'allures (elles sont dans Allures) ; une référence saisie à l'onboarding
// passe avant les temps trouvés dans les séances (Projections, Statistiques)
await p.evaluate(() => { const j = JSON.parse(localStorage.getItem('tempo-profil')); j.O.refs = j.O.refs || {}; j.O.refs['10k'] = { time: '37:00', year: '2025' }; localStorage.setItem('tempo-profil', JSON.stringify(j)); });
await marquer(p); await p.reload(); await pret(p); await onglet(p, 'progres');
{
  const f = await p.evaluate(() => { const d = document.querySelector('#pg-how details'); if (d) d.open = true; return { how: d ? d.textContent : '', allures: !!document.querySelector('#s-progres #paces'), vis: d ? d.getBoundingClientRect().height > 0 : false }; });
  await p.evaluate(() => document.querySelector('#pg-how').scrollIntoView({ block: 'start' })); await p.waitForTimeout(400); await shot(p, 'progres-forme-explication');
  const nv = await p.evaluate(() => ({ pg: document.querySelector('#s-progres .pg-n').textContent.trim(), cas: ((window.TempoVrai.cases || []).find((c) => c.id === 'niveau') || {}).txt, onglet: document.querySelector('#s-progres .seg [aria-pressed="true"], #s-progres .seg [aria-selected="true"], #s-progres .seg .on').textContent.trim() }));
  ok(nv.pg === nv.cas && nv.onglet === 'Niveau', `Progrès › Niveau et case Niveau d’Aujourd’hui : même VDOT (${nv.pg} / ${nv.cas})`);
  ok(f.vis && /D’où il vient/.test(f.how) && /VDOT/.test(f.how) && !f.allures && !(await deborde(p)), 'Progrès › Forme : « Comment ce chiffre est construit » affiché, plus d’allures en double');
  await p.evaluate(() => document.querySelector('#s-progres .seg [data-pg="plus"]').click()); await p.waitForTimeout(800);
  await p.evaluate(() => document.querySelector('#s-progres [data-sub="proj"]').click()); await p.waitForTimeout(800);
  const pr = await p.evaluate(() => { const el = [...document.querySelectorAll('#s-progres .pr-rec > div')].find((d) => /10 km/.test(d.textContent)); el?.scrollIntoView({ block: 'center' }); return el ? el.textContent : ''; });
  await p.waitForTimeout(400); await shot(p, 'progres-projections-records');
  ok(/37:00/.test(pr) && /ta référence · 2025/.test(pr), `Progrès › Projections : le 10 km saisi à l’onboarding fait foi (${pr.replace(/\s+/g, ' ').trim()})`);
  await p.evaluate(() => document.querySelector('#s-progres [data-sub="stats"]').click()); await p.waitForTimeout(800);
  const st = await p.evaluate(() => { const el = [...document.querySelectorAll('#s-progres .pr-best article')].find((d) => /10 km/.test(d.textContent)); el?.scrollIntoView({ block: 'center' }); return { b: el ? el.textContent : '', eq: document.querySelector('#s-progres .pr-eq')?.textContent || '' }; });
  await p.waitForTimeout(400); await shot(p, 'progres-stats-meilleurs');
  ok(/2025 · ta référence|202537:00ta référence/.test(st.b) && /37:00/.test(st.b) && !/^62/.test(st.eq.trim()), `Progrès › Statistiques : meilleurs temps avec leur source, charge réelle (${st.b.replace(/\s+/g, ' ').trim()} | ${st.eq.replace(/\s+/g, ' ').trim()})`);
  // courbe de forme, fatigue et fraîcheur : restée vide jusqu'au 26 déc. 2026 (mauvais noms de champs)
  const cb = await p.evaluate(() => { const c = [...document.querySelectorAll('#s-progres .pr-card')].find((x) => /forme de fond/.test(x.textContent)); const L = [...c.querySelectorAll('svg path')].map((x) => x.getAttribute('d')); return { n: L.length, bon: L.every((x) => x.length > 100 && !/NaN/.test(x)) }; });
  ok(cb.n === 3 && cb.bon, `Progrès › Statistiques : courbes de forme, fatigue et fraîcheur tracées (${cb.n})`);
  await p.evaluate(() => document.querySelector('#s-progres .seg [data-pg="forme"]').click()); await p.waitForTimeout(400);
}
await onglet(p, 'plan');
const g1 = await p.evaluate(() => ({ bande: getComputedStyle(document.querySelector('#s-plan .wk-bar')).display, sem: document.querySelectorAll('#s-plan .tl-ch button').length, sg: document.querySelectorAll('#s-plan .tl-ch button .sg').length, i: document.querySelectorAll('#s-plan .tl-ch .sg i').length }));
ok(g1.bande === 'none' && g1.sg > 0 && g1.i >= g1.sg, `Plan : un seul graphique, semaines découpées en sorties (${g1.sg}/${g1.sem} semaines, ${g1.i} sorties)`);
// jour de piste (mercredi) : uniquement des séances sur la piste ; « Changer de séance » propose une autre séance de qualité
// (les 4 jours qui suivent une course sont de la récupération : exclus, sinon le contrôle dépend de la date du jour, qui place la course de préparation)
const pi = await p.evaluate(() => { const EP = JSON.parse(localStorage.getItem('tempo-profil')).EP; const flat = EP.weeks.flatMap((w) => w.days); const apres = (g) => flat.slice(Math.max(0, g - 4), g).some((s) => s.f === 'race');
  const me = EP.weeks.map((w, k) => ({ s: w.days[2], g: k * 7 + 2 })).filter(({ s, g }) => s.f !== 'race' && !/course|^Footing (court|de reprise)/.test(s.t) && !apres(g)).map(({ s }) => s);
  return { n: me.length, hors: me.filter((s) => !(s.spec && s.spec.piste)).map((s) => s.t) }; });
ok(pi.n > 5 && !pi.hors.length, `jour de piste respecté : ${pi.n} mercredis sur la piste${pi.hors.length ? ' — hors piste : ' + pi.hors.join(', ') : ''}`);
// toutes les séances de qualité affichent une fourchette d'allure (jamais une allure seule)
const fo = await p.evaluate(() => { const bad = []; let n = 0; for (const w of Object.values(TempoPlan.W)) for (const s of (w && w.days) || []) { const sp = s.spec; if (!sp || s.f === 'race') continue;
  if (!sp.seq.some((g) => g.k === 'rep' && ['M', 'T', 'I', 'R'].includes(g.p))) continue; n++; const b = TempoPlan.brief(s); if (!/\d:\d\d–\d:\d\d/.test(b)) bad.push(s.t + ' → ' + b); } return { n, bad: bad.slice(0, 3) }; });
ok(fo.n > 5 && !fo.bad.length, `fourchette d’allure sur les ${fo.n} séances de qualité du plan${fo.bad.length ? ' — sans : ' + fo.bad.join(' | ') : ''}`);
await p.evaluate(() => document.querySelector('#wk-next').click()); await p.waitForTimeout(1200);
const ch = await p.evaluate(async () => {
  const li = document.querySelectorAll('#days > li')[2]; li.querySelector('.dc').click(); await new Promise((r) => setTimeout(r, 900));
  const b = li.querySelector('[data-act="alt"]'); if (!b) { const s = TempoPlan.W[TempoPlan.NOW + 1].days[2]; return { b: false, avant: s.t + ' alt=' + (s.alt || []).length + ' st=' + s.st, apres: li.className }; }
  const avant = TempoPlan.W[TempoPlan.NOW + 1].days[2].t, choix = b.querySelector('span').textContent; b.click(); await new Promise((r) => setTimeout(r, 900));
  const apres = TempoPlan.W[TempoPlan.NOW + 1].days[2]; const EP = JSON.parse(localStorage.getItem('tempo-profil')).EP;
  return { b: true, avant, choix, apres: apres.t, piste: !!apres.spec.piste, garde: EP.weeks[TempoPlan.NOW].days[2].t, retour: (apres.alt || []).some((x) => x.t === avant) };
});
ok(ch.b && ch.apres === ch.choix && ch.apres !== ch.avant && ch.piste && ch.garde === ch.apres && ch.retour, `Changer de séance : « ${ch.avant} » → « ${ch.apres} », sur la piste, gardée, l’ancienne reste proposée`);
ok(!(await deborde(p)), 'Changer de séance : rien ne dépasse à 360 px');
await shot(p, '06-changer-seance');
// échange de deux jours au doigt (appui long puis glisser) : le défilement de la page ne doit pas l'interrompre
await onglet(p, 'plan');
{
  const cdp = await p.context().newCDPSession(p);
  const pos = await p.evaluate(() => { const c = [...document.querySelectorAll('#days .dc')]; const a = c[c.length - 2], b = c[c.length - 1]; a.scrollIntoView({ block: 'center' }); const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return { x: ra.left + ra.width / 2, ya: ra.top + ra.height / 2, yb: rb.top + rb.height / 2, ta: a.querySelector('.dt2')?.textContent, tb: b.querySelector('.dt2')?.textContent }; });
  const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: pos.x, y }] });
  await touch('touchStart', pos.ya); await p.waitForTimeout(650);
  const steps = 12; for (let k = 1; k <= steps; k++) { await touch('touchMove', pos.ya + (pos.yb - pos.ya) * k / steps); await p.waitForTimeout(30); }
  await touch('touchEnd'); await p.waitForTimeout(900);
  const apres = await p.evaluate(() => { const c = [...document.querySelectorAll('#days .dc')]; return [c[c.length - 2].querySelector('.dt2')?.textContent, c[c.length - 1].querySelector('.dt2')?.textContent]; });
  ok(pos.ta === pos.tb || (apres[0] === pos.tb && apres[1] === pos.ta), `Plan : deux jours échangés au doigt (${pos.ta} ↔ ${pos.tb} → ${apres.join(' / ')})`);
  await p.waitForTimeout(600);
  const garde = await p.evaluate(() => { const j = JSON.parse(localStorage.getItem('tempo-profil')); const w = +(/Semaine (\d+)/.exec(document.querySelector('#wk-k').textContent) || [])[1]; return j.EP.weeks[w - 1].days.slice(5).map((d) => d.t); });
  ok(pos.ta === pos.tb || (garde[0] === pos.tb && garde[1] === pos.ta), `Plan : l'échange est gardé sur le téléphone (${garde.join(' / ')})`);
}
// « Accès à une piste » décoché : toujours décoché après relance de l'appli
await onglet(p, 'plan');
{
  const sw = '#s-plan .toggles2 .sw-t[aria-label="Accès à une piste"]';
  const av = await p.$eval(sw, (b) => b.getAttribute('aria-checked'));
  if (av === 'true') { await p.$eval(sw, (b) => b.scrollIntoView({ block: 'center' })); await p.click(sw); await p.waitForTimeout(400); }
  await p.reload(); await p.waitForTimeout(4000); await onglet(p, 'plan');
  const ap = await p.$eval(sw, (b) => b.getAttribute('aria-checked'));
  ok(ap === 'false', `Plan : « Accès à une piste » reste décoché après relance (${av} → ${ap})`);
  await p.$eval(sw, (b) => b.scrollIntoView({ block: 'center' })); await p.click(sw); await p.waitForTimeout(400);
}
// test d'effort saisi dans Progrès › Allures : zones bornées par SV1 et SV2, gardées après relance
await onglet(p, 'progres');
{
  const allures = async () => { await p.evaluate(() => document.querySelector('#s-progres .seg [data-pg="allures"]').click()); await p.waitForTimeout(800); };
  await allures();
  await p.evaluate(() => document.querySelector('[data-test="ouvrir"]').click()); await p.waitForTimeout(900);
  const remplir = { hrMax: '192', hrRest: '48', vt1: '152', paceVt1: '5:00', vt2: '174', paceVt2: '4:05', vma: '17,5' };
  for (const [k, v] of Object.entries(remplir)) await p.fill(`#sheet [data-tk="${k}"]`, v);
  const z0 = await p.$eval('#sheet [data-tk="z1"]', (i) => i.value);
  await p.fill('#sheet [data-tk="vt1"]', '180'); await p.waitForTimeout(200);
  const bloque = await p.$eval('#sheet [data-test="ok"]', (b) => b.disabled);
  await p.fill('#sheet [data-tk="vt1"]', '152'); await p.waitForTimeout(200);
  ok(z0 === '152' && bloque, `Test d’effort : Z3 commence à SV1 (${z0}), SV1 au-dessus de SV2 refusé`);
  await shot(p, 'test-effort');
  await p.click('#sheet [data-test="ok"]'); await p.waitForTimeout(5000);
  await onglet(p, 'progres'); await allures();
  const r = await p.evaluate(() => ({ txt: document.querySelector('#s-progres .pr').textContent, test: JSON.parse(localStorage.getItem('tempo-test') || 'null') }));
  ok(r.test && r.test.vt2 === 174 && /mesurés lors de ton test/.test(r.txt) && /152/.test(r.txt) && /Ton test d’effort/.test(r.txt), 'Test d’effort : gardé après relance, zones de Progrès issues du test');
  // le plan fait avant le test se recalcule avec ses seuils
  const bt = await p.$('[data-test="plan"]');
  if (bt) { await p.evaluate(() => document.querySelector('[data-test="plan"]').click()); await p.waitForTimeout(6000); }
  const ps = await p.evaluate(() => { const j = JSON.parse(localStorage.getItem('tempo-profil') || 'null'); return j && j.EP ? { seuils: j.EP.src && j.EP.src.seuils, hr: JSON.stringify(j.EP.weeks.flatMap((w) => w.days).map((d) => d.spec && d.spec.hr).filter(Boolean).slice(0, 40)) } : null; });
  ok(!!bt && ps && ps.seuils === 'test d’effort' && /FC < 152/.test(ps.hr), `Test d’effort : « Recalculer mon plan » → plan sur les seuils du test (${ps && ps.seuils})`);
  await onglet(p, 'progres'); await allures();
  ok(!(await p.$('[data-test="plan"]')), 'Test d’effort : plus de bouton une fois le plan recalculé');
  await shot(p, 'test-effort-zones');
}
// déplacer une séance sans glisser : dos de la carte › « Déplacer à un autre jour »
await onglet(p, 'plan');
{
  const avant = await p.evaluate(() => { const c = [...document.querySelectorAll('#days .dc')]; return c.map((x) => x.querySelector('.dt2')?.textContent); });
  const n = avant.length;
  await p.evaluate(() => { const c = [...document.querySelectorAll('#days .dc')]; c[c.length - 1].scrollIntoView({ block: 'center' }); c[c.length - 1].click(); });
  await p.waitForTimeout(900);
  const jours = await p.evaluate(() => [...document.querySelectorAll('#days .mv-d')].map((b) => !b.disabled));
  await shot(p, 'deplacer');
  const k = jours.findIndex((x, i) => x && i < 6 && i !== n - 1);
  if (k > -1) { await p.evaluate((k) => document.querySelectorAll('#days .mv-d')[k].click(), k); await p.waitForTimeout(1500); }
  const apres = await p.evaluate(() => [...document.querySelectorAll('#days .dc')].map((x) => x.querySelector('.dt2')?.textContent));
  ok(jours.length === 7 && k > -1 && apres[k] === avant[n - 1] && apres[n - 1] === avant[k], `Plan : « Déplacer » au ${['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][k]} (${avant[n - 1]} ↔ ${avant[k]})`);
}
// déplacer une séance dure à côté d'une autre : jours marqués « ! » et avertissement (sans bloquer)
{
  // la semaine en cours peut n’avoir qu’une séance de qualité : on cherche dans les suivantes (tout le plan). 5 séances : depuis le lot 3
  // (minutes intenses bornées), la sortie longue garde rarement 6 km au seuil ; ce sont les deux séances de qualité qui font la paire)
  let fait = false, sauts = 0;
  for (let w = 0; w < 13 && !fait; w++) {
  if (w) { await p.evaluate(() => document.getElementById('wk-next').click()); sauts++; await p.waitForTimeout(1200); }
  for (let i = 0; i < 7 && !fait; i++) {
    await p.evaluate((i) => { const c = document.querySelectorAll('#days .dc'); if (c[i]) { c[i].scrollIntoView({ block: 'center' }); c[i].click(); } }, i);
    await p.waitForTimeout(900);
    const k = await p.evaluate(() => { const b = [...document.querySelectorAll('#days .mv-d')]; return b.findIndex((x) => x.classList.contains('risque')); });
    if (k > -1) {
      ok(await p.evaluate(() => !!document.querySelector('#days .mv-warn')), 'Plan : jours à risque marqués « ! » dans « Déplacer »');
      await shot(p, 'deplacer-risque');
      await p.evaluate((k) => document.querySelectorAll('#days .mv-d')[k].click(), k); await p.waitForTimeout(1500);
      ok(await p.evaluate(() => { const t = document.querySelector('.pl-toast.warn'); return !!t && !t.hidden && /deux séances dures/.test(t.textContent); }), 'Plan : avertissement quand deux séances dures se suivent');
      await shot(p, 'deplacer-avert');
      fait = true;
    } else await p.evaluate(() => document.querySelector('#days li.flipped [data-act="flip"]')?.click());
    await p.waitForTimeout(700);
  }
  }
  ok(fait, 'Plan : une semaine où déplacer une séance dure crée deux séances dures d’affilée');
  if (!fait) console.log(await p.evaluate(() => JSON.parse(localStorage.getItem('tempo-profil')).EP.weeks.map((w) => w.w + ' ' + w.days.map((d) => d.f + (d.f === 'l' ? ':' + d.km : '') + (d.t ? '(' + d.t.slice(0, 14) + ')' : '')).join(' ')).join('\n')));
  for (; sauts > 0; sauts--) { await p.evaluate(() => document.getElementById('wk-prev').click()); await p.waitForTimeout(900); }
}
// Feedback : envoi d'un retour, lu dans Moi › Administration avec le code
await onglet(p, 'plan'); await onglet(p, 'feedback');
{
  await p.click('#s-feedback [data-v="bug"]');
  await p.fill('#fb-msg', 'Test e2e : le bouton ne réagit pas');
  await p.fill('#fb-contact', 'test@example.com');
  const info = await p.evaluate(() => document.querySelector('.fb-info').textContent);
  await shot(p, 'feedback');
  await p.click('#s-feedback [data-fb="envoyer"]'); await p.waitForTimeout(1500);
  const merci = await p.evaluate(() => /Merci/.test(document.querySelector('#fb').textContent));
  ok(merci && /Plan/.test(info) && /Version/.test(info), 'Feedback : retour envoyé, avec l’écran d’où il vient et la version');
  await onglet(p, 'moi');
  await p.evaluate(() => document.querySelector('[data-fb="admin"]').click()); await p.waitForTimeout(800);
  await p.fill('#fb-code', 'code-admin-e2e-123'); await p.evaluate(() => document.querySelector('[data-fb="code"]').click()); await p.waitForTimeout(1500);
  const lu = await p.evaluate(() => document.querySelector('#sheet').textContent);
  await shot(p, 'feedback-admin');
  ok(/le bouton ne réagit pas/.test(lu) && /test@example\.com/.test(lu) && /Plan/.test(lu), 'Feedback : lu dans Moi › Administration avec le code');
  // l'administrateur le passe à « Corrigé » : l'auteur le voit dans Feedback › Mes retours
  await p.evaluate(() => document.querySelector('#sheet [data-fb="statut"][data-v="corrige"]').click()); await p.waitForTimeout(1500);
  await p.keyboard.press('Escape'); await p.waitForTimeout(600);
  await onglet(p, 'feedback'); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('.fb-mes')?.scrollIntoView({ block: 'center' })); await p.waitForTimeout(400);
  await shot(p, 'feedback-statut');
  ok(await p.evaluate(() => { const l = document.querySelector('#s-feedback .fb-mes li'); return !!l && /le bouton ne réagit pas/.test(l.textContent) && !!l.querySelector('.fb-stu.st-corrige'); }), 'Feedback : l’auteur voit son retour « Corrigé » dans Mes retours');
  await onglet(p, 'moi');
}
ok(await p.evaluate(() => /reliée/.test(document.querySelector('#services').textContent)), 'Moi : COROS indiquée comme reliée');
// le mot du coach : une note du jour, sourcée
await onglet(p, 'coach');
const mot = await p.evaluate(() => ({ t: document.querySelector('.mc-t')?.textContent || '', src: document.querySelector('.mc .mc-src')?.textContent || '', n: document.querySelectorAll('.mc-list .mc-old').length, plus: (document.querySelector('.mc .mc-p p')?.textContent || '').length, ar: document.querySelector('.ar-t')?.textContent || '', arMin: window.TempoMot.minutes((window.TEMPO_ARTICLES || [])[0] || { intro: '', parts: [], toi: '' }), arH: document.querySelectorAll('.ar-d .ar-h').length }));
ok(mot.ar.length > 5 && mot.arMin >= 5 && mot.arH >= 5, `article de la semaine : « ${mot.ar} », ${mot.arMin} min de lecture`);
ok(mot.t.length > 3 && /Source/.test(mot.src) && mot.n === 6 && mot.plus > 150, `Le mot du coach : « ${mot.t} », avec sa source et les 6 jours précédents`);
// retour du téléphone : ferme la fiche, puis revient à l'écran d'avant, sans quitter l'appli
{
  await onglet(p, 'jour'); const ou = () => p.evaluate(() => [document.querySelector('.screen.active').id, document.querySelector('#sheet').hidden ? '' : 'fiche'].join(' ').trim());
  const recule = async () => { await p.evaluate(() => history.back()); await p.waitForTimeout(1500); return ou(); };
  await p.click('#tabbar .tab[data-tab="plan"]'); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('#s-plan .goal-est').click()); await p.waitForTimeout(1000);
  const v = [await ou(), await recule(), await recule()];
  ok(v.join() === 's-plan fiche,s-plan,s-jour', `retour du téléphone : ${v.join(' › ')}`);
}
// vers la montre : la séance part dans le calendrier COROS, et le fichier .fit se télécharge
{
  const m = await p.evaluate(() => { const V = window.TempoVrai; V.montre = V.montre || { nom: 'Footing', km: 6, min: 36, etapes: [{ kind: 'active', label: 'Facile', distanceM: 6000, paceLow: 330, paceHigh: 370 }] }; const b = document.createElement('button'); b.dataset.fiche = 'fit'; document.body.appendChild(b); b.click(); b.remove(); return V.montre; });
  await p.waitForTimeout(1000); await shot(p, 'vers-la-montre');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }).catch(() => null), p.evaluate(() => document.querySelector('[data-montre="fichier"]')?.click())]);
  ok(!!dl && /\.fit$/.test(dl.suggestedFilename()), `Vers la montre : fichier ${dl ? dl.suggestedFilename() : 'absent'} (${m.etapes.length} étapes)`);
  await p.evaluate(() => document.querySelector('[data-montre="coros"]')?.click()); await p.waitForTimeout(3000);
  const envoi = await p.evaluate(() => document.querySelector('#mt-msg')?.textContent || ''), recu = await (await fetch('http://127.0.0.1:8790/_created')).text();
  ok(recu.includes(m.nom), `Vers la montre : séance reçue par COROS (${envoi})`);
  await p.evaluate(() => document.querySelector('#sheet-close')?.click()); await p.waitForTimeout(800);
}
// toutes les séances : la liste, puis le détail d'une séance
await onglet(p, 'jour');
await p.evaluate(() => document.querySelector('#s-jour [data-histo]').click()); await p.waitForTimeout(1500);
const hs = await p.evaluate(() => document.querySelectorAll('#sheet-b .hs-r').length);
await p.evaluate(() => document.querySelector('#sheet-b .hs-r')?.click()); await p.waitForTimeout(2500);
const hd = await p.evaluate(() => document.querySelectorAll('#sheet-b .dt .kv span').length);
ok(hs >= 10 && hd >= 4, `toutes tes séances : ${hs} dans la liste, détail ouvert depuis la liste`);
await p.evaluate(() => document.querySelector('#sheet-close')?.click()); await p.waitForTimeout(800);
// Aujourd'hui : moment où la récupération sera complète, sous la batterie
const rcp = await p.evaluate(() => document.querySelector('#s-jour .dispo-recup')?.textContent || '');
const rcFaite = await p.evaluate(() => /c’est fait/.test(window.TempoVrai.dispo.recup || ''));
ok(rcFaite ? !rcp : /Récupération complète/.test(rcp), `Aujourd’hui : ${rcp ? `« ${rcp} »` : 'récupération déjà complète, rien à dire'}`);
// Plan : toucher « Estimé aujourd'hui » montre les vraies données du plan (plus la fiche d'exemple du prototype)
await onglet(p, 'plan');
await p.evaluate(() => document.querySelector('#s-plan .goal-est')?.click()); await p.waitForTimeout(1200);
const fsh = await p.evaluate(() => ({ t: document.querySelector('#sheet-b')?.closest('[role="dialog"], .sheet')?.textContent || document.body.textContent, h: (document.querySelector('#s-plan .goal-kv > div:nth-of-type(2) .v') || document.querySelectorAll('#s-plan .goal-kv .v')[1])?.textContent || '' }));
ok(!/11 avril|54,8|3:10 – 3:20/.test(fsh.t) && /VDOT actuel/.test(fsh.t), 'fourchette du chrono : vraies données du plan, plus l’exemple du prototype');
await p.evaluate(() => document.querySelector('#sheet-close')?.click()); await p.waitForTimeout(800);
await onglet(p, 'jour');
// six cases : une explication en mots simples quand on touche une case
await onglet(p, 'jour');
await p.evaluate(() => document.querySelector('#cases .case')?.click()); await p.waitForTimeout(1500);
const ex = await p.evaluate(() => { const e = document.querySelector('#sheet-b .ex'); return e ? { h: e.querySelectorAll('.ex-h').length, li: e.querySelectorAll('li').length } : null; });
ok(ex && ex.h === 3 && ex.li >= 2, 'six cases : « C’est quoi ? », « Comment lire le chiffre », « Pourquoi ça compte » dans la fiche');
await p.evaluate(() => document.querySelector('#sheet-close')?.click()); await p.waitForTimeout(800);
// Aujourd'hui n'a plus la liste des dernières séances : elles sont jugées dans la rubrique Analyses
ok(!(await p.evaluate(() => document.querySelector('#s-jour #debrief, #s-jour #debrief-free'))), 'Aujourd’hui : plus de liste « Tes dernières séances »');
await onglet(p, 'analyses');
const an = await p.evaluate(() => { const d = document.querySelector('#an .an-s'); if (d) d.open = true; return { po: !window.TempoVrai.polar || !!document.querySelector('#an .po .po-leg b'), tot: (window.TempoVrai.analyses || []).length, vq: document.querySelectorAll('#an .an-vq i').length, n: document.querySelectorAll('#an .an-s').length, kv: d ? d.querySelectorAll('.an-kv dd').length : 0, w: document.querySelector('#s-progres').scrollWidth - document.querySelector('#s-progres').clientWidth }; });
ok(an.tot >= 10 && an.n === 7 && an.vq >= 7 && an.kv >= 4 && an.w <= 0 && an.po, `Analyses : 7 dernières sorties sur ${an.tot}, diagramme de ${an.vq} sorties, répartition polarisée, détail ouvert, rien ne dépasse`);
// ressenti depuis Aujourd'hui : malade avec fièvre → la séance du jour et les 2 suivantes passent en repos, gardé après rechargement
await onglet(p, 'jour');
await p.evaluate(() => document.querySelector('#s-jour [data-ressenti]').click()); await p.waitForTimeout(4000);
const fl = await p.evaluate(() => { const li = document.querySelector('#days > li.flipped'); return li && !!li.querySelector('.feel [data-v="mal"]'); });
ok(fl, 'Ton ressenti : depuis Aujourd’hui, le dos de la carte du jour s’ouvre sur le ressenti');
await p.evaluate(() => { const li = document.querySelector('#days > li.flipped'); li.querySelector('[data-act="sig"][data-v="mal"]').click(); li.querySelector('[data-act="malt"][data-v="bas"]').click(); li.querySelector('[data-act="save"]').click(); });
await p.waitForTimeout(1500);
const ad = await p.evaluate(() => document.querySelector('#s-plan .adapt')?.textContent || '');
ok(/malade/i.test(ad) && /Eichner/.test(ad), `malade (fièvre) : le plan s’adapte et cite sa source (${ad.slice(0, 70)}…)`);
await marquer(p); await p.reload({ waitUntil: 'domcontentloaded' }); await pret(p);
await onglet(p, 'plan');
const ad2 = await p.evaluate(() => document.querySelector('#s-plan .adapt')?.textContent || '');
ok(/malade/i.test(ad2), 'adaptation pour maladie gardée après rechargement');
// jauge de disponibilité (batterie) : remplie jusqu'au score affiché (et plus sur 78, valeur du prototype)
await onglet(p, 'progres'); await onglet(p, 'jour'); await p.waitForTimeout(2500);
const jg = await p.evaluate(() => { const f = document.querySelector('#s-jour .batt-fill'), num = document.querySelector('#s-jour .dispo-num'); if (!f || !num || document.querySelector('#s-jour .dispo').hidden) return null; const w = f.getBoundingClientRect().width, W = f.parentElement.clientWidth - 6; return { pc: Math.round(w / W * 100), sc: +num.textContent }; });
ok(!jg || Math.abs(jg.pc - jg.sc) <= 3, `jauge de disponibilité : batterie remplie au score (${jg ? jg.sc + ' → ' + jg.pc + ' %' : 'pas de score'})`);
// photo de profil : choisie dans Moi, réduite et gardée sur le téléphone, affichée dans les deux ronds
await onglet(p, 'moi');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANBAEBjU3PbAAAAABJRU5ErkJggg==', 'base64');
await p.setInputFiles('#me-photo', { name: 'moi.png', mimeType: 'image/png', buffer: PNG }); await p.waitForTimeout(1500);
const ph = await p.evaluate(() => ({ moi: document.querySelector('#s-moi .me-av').classList.contains('photo'), jour: document.querySelector('#s-jour .avatar').classList.contains('photo'), kb: Math.round((localStorage.getItem('tempo-photo') || '').length / 1024) }));
ok(ph.moi && ph.jour && ph.kb > 0 && ph.kb < 120, `photo de profil : dans Moi et Aujourd’hui, gardée sur le téléphone (${ph.kb} Ko)`);
// séance enregistrée après l'onboarding : « Synchroniser maintenant » dans Moi la fait arriver (avant : jamais synchronisée)
await fetch('http://127.0.0.1:8790/_new', { method: 'POST' });
await onglet(p, 'moi');
const n0 = await p.evaluate(() => window.TempoDonnees.etat().sorties);
ok(await p.evaluate(() => /dernière synchro/.test(document.querySelector('#sync-now')?.textContent || '')), 'Moi : « Synchroniser maintenant » et heure de la dernière synchro');
await marquer(p); await p.evaluate(() => document.querySelector('#sync-now').click()); await pret(p);
const ns = await p.evaluate(() => ({ n: window.TempoDonnees.etat().sorties, km: (window.TempoDonnees.historique()[0] || {}).km }));
ok(ns.n === n0 + 1 && Math.abs(ns.km - 9.1) < 0.05, `séance d’aujourd’hui synchronisée après l’onboarding (${n0} → ${ns.n} séances, ${ns.km} km)`);
// Strava depuis Moi : importer l'archive à tout moment (sans repasser par l'onboarding), import gardé et affiché
await onglet(p, 'moi');
const st0 = await p.evaluate(() => document.querySelector('#services [data-strava]')?.textContent.replace(/\s+/g, ' ') || '');
await p.evaluate(() => document.querySelector('#services [data-strava]').click()); await p.waitForTimeout(1000);
await p.setInputFiles('#st-zip', { name: 'export.zip', mimeType: 'application/zip', buffer: STRAVA });
await p.waitForSelector('#sheet-b .st-ok', { timeout: 60000 });
const st1 = await p.evaluate(() => document.querySelector('#sheet-b .st-ok').textContent.replace(/\s+/g, ' '));
await marquer(p); await p.evaluate(() => document.querySelector('[data-st="fin"]').click()); await pret(p);
const st2 = await p.evaluate(() => document.querySelector('#services [data-strava]')?.textContent.replace(/\s+/g, ' ') || '');
ok(/non importée/.test(st0) && /Import terminé/.test(st1) && /archive importée le/.test(st2), `Strava depuis Moi : ${st1.trim()} → « ${st2.trim()} »`);
// Nolio : relier la clé (Moi), le plan du coach remplace celui de Tempo, puis on revient au plan de Tempo
await fetch('http://127.0.0.1:8790/_nolio/plan', { method: 'POST', body: '1' });
await onglet(p, 'moi');
await p.evaluate(() => document.querySelector('#services [data-nolio]').click()); await p.waitForTimeout(1200);
ok(await p.evaluate(() => /nolio_sk_/.test(document.querySelector('#sheet-b')?.textContent || '') && !!document.querySelector('#nl-key')), 'Nolio : note pour trouver la clé et champ de saisie');
await p.fill('#nl-key', 'nolio_sk_e2etest1234'); await marquer(p);
await p.evaluate(() => document.querySelector('[data-nl="on"]').click()); await pret(p);
const nl = await p.evaluate(() => ({ v: window.TempoVrai.planNolio, lab: document.querySelector('#s-plan .goal-l > .mono')?.textContent || '', today: document.querySelector('#card-today .card-t')?.textContent || '', saved: !!JSON.parse(localStorage.getItem('tempo-profil')).EP && !JSON.parse(localStorage.getItem('tempo-profil')).EP.nolio }));
ok(nl.v && /coach/.test(nl.lab) && /Footing du coach/.test(nl.today.replace(/\s+/g, ' ')) && nl.saved, `Nolio relié : plan du coach affiché (« ${nl.today.replace(/\s+/g, ' ').trim()} »), plan de Tempo gardé de côté`);
await onglet(p, 'moi');
await p.evaluate(() => document.querySelector('#services [data-nolio]').click()); await p.waitForTimeout(1200); await marquer(p);
await p.evaluate(() => document.querySelector('[data-nl="off"]').click()); await pret(p);
ok(await p.evaluate(() => !window.TempoVrai.planNolio && !/coach/.test(document.querySelector('#s-plan .goal-l > .mono')?.textContent || '')), 'Nolio déconnecté : le plan de Tempo revient');
await fetch('http://127.0.0.1:8790/_nolio/plan', { method: 'POST', body: '0' });
// le doigt qui glisse sur la barre du bas fait glisser les écrans : pendant le geste, deux écrans sont visibles côte à côte
await onglet(p, 'jour');
const db = await p.evaluate(() => { const r = document.querySelector('#tabbar').getBoundingClientRect(); return [r.x + r.width * 0.1, r.y + r.height * 0.6, r.width / 5]; });
await p.mouse.move(db[0], db[1]); await p.mouse.down(); for (let k = 1; k <= 6; k++) { await p.mouse.move(db[0] + k * db[2] / 10, db[1]); await p.waitForTimeout(40); }
const glisse = await p.evaluate(() => [...document.querySelectorAll('.screen.peek')].map((x) => x.id));
await p.mouse.up();
ok(glisse.includes('s-jour') && glisse.includes('s-plan'), `barre du bas : l’écran suivant glisse avec le doigt (${glisse.join(', ')})`);
await p.waitForFunction(() => !document.querySelector('.screen.peek'), null, { timeout: 30000 }).catch(() => {});
ok(await p.evaluate(() => getComputedStyle(document.querySelector('#curtain')).display === 'none'), 'plus de page de transition entre les écrans');
// barre parcourue de plus d'une rubrique : seuls les deux écrans voisins du doigt sont visibles, l'écran de départ est caché
const vis = await p.evaluate(async () => { window.TempoPager.follow(2.5); for (let k = 0; k < 3; k++) await new Promise((r) => requestAnimationFrame(r)); const v = [...document.querySelectorAll('.screen')].filter((x) => getComputedStyle(x).display !== 'none' && getComputedStyle(x).visibility !== 'hidden').map((x) => x.id + '[' + x.className.replace('screen has-nav','').trim() + ']'); window.TempoPager.end(); return v; });
ok(vis.length === 2, `barre à 2 rubriques et demie : deux écrans visibles seulement (${vis.join(', ')})`);
await toutProgres(p, 'montre');
// langue : anglais puis portugais depuis Moi, retour au français
await onglet(p, 'moi');
await p.click('[data-langue="en"]'); await p.waitForTimeout(800);
ok(await p.evaluate(() => /Watches and services/.test(document.body.innerText) && document.documentElement.lang === 'en'), 'Moi › Langue : l’appli passe en anglais');
await p.click('[data-langue="pt"]'); await p.waitForTimeout(800);
ok(await p.evaluate(() => /Relógios e serviços/.test(document.body.innerText)), 'Moi › Langue : l’appli passe en portugais');
await p.reload(); await pret(p);
ok(await p.evaluate(() => /Relógios e serviços|Hoje/.test(document.body.innerText)), 'langue gardée après rechargement');
await onglet(p, 'moi'); await p.click('[data-langue="fr"]'); await p.waitForTimeout(800);
ok(await p.evaluate(() => /Montres et services/.test(document.body.innerText)), 'retour au français');

// Progrès › Niveau : sources du niveau combiné et ce que Tempo a reçu
await onglet(p, 'progres');
{
  const ns = await p.evaluate(() => { const el = document.querySelector('#pg-sources'); el?.scrollIntoView({ block: 'start' }); return el ? el.textContent : ''; });
  await p.waitForTimeout(400); await shot(p, 'progres-niveau-sources');
  ok(/Les sources de ton niveau/.test(ns) && /Ce que Tempo a reçu/.test(ns) && /Sorties de la montre/.test(ns) && !(await deborde(p)), 'Progrès › Niveau : sources du niveau et données reçues affichées');
}
// version de base ouverte par défaut, y compris après la journée du 26 déc. 2026 (bêta, puis version simplifiée) ; version débutant depuis Moi
{
  const base = () => p.evaluate(() => location.pathname === '/' && !!document.querySelector('#s-moi [data-debutant]'));
  ok((await base()) && await p.evaluate(() => !localStorage.getItem('tempo-version')), 'Version de base ouverte par défaut');
  for (const v of ['classique', 'simple']) { await p.evaluate((x) => localStorage.setItem('tempo-version', x), v); await marquer(p); await p.goto(APP + v); await pret(p); ok(await base(), `Ancienne adresse /${v} : renvoie à la version de base`); }
  await onglet(p, 'moi'); await shot(p, 'moi-version-debutant'); await p.evaluate(() => document.querySelector('#s-moi [data-debutant]').click()); await p.waitForURL(/debutant/); await p.waitForSelector('[data-a="complete"], [data-a="q-suite"]');
  ok(await p.evaluate(() => localStorage.getItem('tempo-version') === 'debutant' && !!localStorage.getItem('tempo-profil')), 'Moi › Version débutant : elle s’ouvre, le profil de la version de base reste');
  await p.evaluate(() => localStorage.removeItem('tempo-version')); await marquer(p); await p.goto(APP); await pret(p); ok(await base(), 'Retour à la version de base');
}
// Moi › Tout effacer et refaire l'onboarding : une confirmation, tout repart de zéro, séances comprises
await onglet(p, 'moi');
{
  // Moi › Exporter mes données : un fichier avec séances et profil, sans les accès (demande de judo, 19 déc. 2026)
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }).catch(() => null), p.click('#s-moi [data-export]')]);
  const txt = dl ? await new Promise((res) => dl.createReadStream().then((st) => { let b = ''; st.on('data', (c) => { b += c; }); st.on('end', () => res(b)); }).catch(() => res(''))) : '';
  let J = null; try { J = JSON.parse(txt); } catch { J = null; }
  ok(!!J && J.format === 'tempo-sauvegarde' && J.data && J.data.runs.length > 0 && !!J.ls['tempo-profil'] && !('coach-sync' in J.ls) && !('carnet-session' in J.ls),
    `Moi › Exporter mes données : fichier ${dl ? dl.suggestedFilename() : 'absent'} avec ${J && J.data ? J.data.runs.length : 0} séances et le profil, sans les accès`);
}
{
  const n0 = await p.evaluate(() => window.TempoDonnees.etat().sorties);
  await p.click('#s-moi [data-ob-reset]'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !!localStorage.getItem('tempo-profil') && !!document.querySelector('#sheet:not([hidden]) [data-ob-effacer]')), 'Moi › Tout effacer : une fiche dit ce qui part et demande de confirmer');
  await Promise.all([p.waitForNavigation({ waitUntil: 'domcontentloaded' }).catch(() => null), p.click('#sheet [data-ob-effacer]')]);
  await p.waitForTimeout(4000);
  ok(await waitStep(p, 'langue', 20000) && await p.evaluate(() => !localStorage.getItem('tempo-profil')), 'Moi › Refaire l’onboarding : réponses et plan effacés, l’onboarding repart du début');
  ok(n0 > 0 && (await p.evaluate(() => window.TempoDonnees.etat().sorties)) === 0, `Refaire l’onboarding : séances effacées aussi (${n0} → 0, choix de judo)`);
}

// téléphone précédent fermé : sur la CI, plusieurs appareils ouverts saturent la machine
await p.context().close();
// 3. Garmin, par la clé personnelle
const g = await newPhone();
await g.goto(APP, { waitUntil: 'domcontentloaded', timeout: 60000 }); await waitStep(g, 'langue', 60000);
await act(g, 'lang', 'fr'); await act(g, 'next'); await g.fill('#ob-prenom', 'Léon'); await act(g, 'next');
await act(g, 'brand', 'garmin');
ok(await g.evaluate(() => /Personal API Key/.test(document.querySelector('.ob-note')?.textContent || '') && !!document.querySelector('.ob-note a[href*="personalApiToken"]')), 'Garmin : note « Comment créer ta clé Garmin ? » avec le lien direct');
await g.click('.ob [data-in="consent"]'); await g.fill('#ob-gkey', 'test-garmin-key-0123'); await g.waitForTimeout(300);
await act(g, 'next');
ok(await waitStep(g, 'strava', 180000), 'Garmin : clé acceptée, séances synchronisées');
ok((await g.evaluate(() => window.TempoDonnees.etat().sorties)) > 0, 'Garmin : séances gardées sur le téléphone');

await g.context().close();
// 4. sans montre, archive Strava
const s = await newPhone();
await s.goto(APP, { waitUntil: 'domcontentloaded', timeout: 60000 }); await waitStep(s, 'langue', 60000);
await act(s, 'lang', 'fr'); await act(s, 'next'); await s.fill('#ob-prenom', 'Ana'); await act(s, 'next');
await act(s, 'brand', 'none'); await act(s, 'next');
ok(await s.evaluate(() => /Demander ton archive/.test(document.querySelector('.ob-note')?.textContent || '')), 'Strava : note « Comment récupérer ton archive Strava ? »');
await s.setInputFiles('.ob input[data-in="zip"]', { name: 'export.zip', mimeType: 'application/zip', buffer: STRAVA });
await s.waitForFunction(() => window.TempoOnboarding.state().stravaState === 'done', null, { timeout: 30000 }).catch(() => {});
const sv = await s.evaluate(() => ({ st: window.TempoOnboarding.state().stravaState, n: window.TempoDonnees.etat().sorties, ref: window.TempoOnboarding.state().refs['10k'].time }));
ok(sv.st === 'done' && sv.n === 40, `archive Strava importée (${sv.n} sorties)`);
// le nombre affiché vient de l'archive, pas des séances marquées « strava » (0 quand elles étaient déjà venues de la montre)
ok(await s.evaluate(() => /40 sorties de course/.test(document.querySelector('.ob-res')?.textContent || '')), 'Strava : « 40 sorties de course » affiché après l’import');
ok(sv.ref === '41:25', `meilleur temps sur 10 km lu dans l’archive (${sv.ref})`);
await shot(s, '07-strava');
await act(s, 'next'); await finirSansObjectif(s);
ok((await s.evaluate(() => window.TempoVrai.etat)) === 'noobj', 'Strava seul : appli ouverte sans objectif, avec les sorties importées');
await toutProgres(s, 'Strava seul');

await s.context().close();
// 5. utilisateur de l'ancienne appli : onboarding obligatoire, séances conservées
const old = await newPhone(() => {
  if (localStorage.getItem('e2e-init')) return; localStorage.setItem('e2e-init', '1');
  localStorage.setItem('coach-profile', JSON.stringify({ age: 40, sex: 'M' })); localStorage.setItem('coach-goals', JSON.stringify([{ name: 'Marathon' }]));
  const r = indexedDB.open('carnet-coach', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put({ runs: [{ date: Date.now() - 2 * 86400e3, km: 10, mov: 3000 }], other: [], lastDate: Date.now() }, 'data'); t.oncomplete = () => r.result.close(); };
});
await old.goto(APP, { waitUntil: 'domcontentloaded' }); await old.waitForTimeout(2000); await old.reload({ waitUntil: 'domcontentloaded' }); await old.waitForTimeout(4000);
ok(await waitStep(old, 'langue', 20000), 'ancien utilisateur : l’onboarding est refait d’office');
ok((await old.evaluate(() => window.TempoDonnees.etat().sorties)) === 1, 'ancien utilisateur : ses séances sont conservées');

await old.context().close();
// 6. sans montre et sécurité (audit par profils)
await sansMontre({ newPhone, ok, APP, shot });

ok(errs.length === 0, 'aucune erreur JavaScript' + (errs.length ? ' : ' + errs.slice(0, 3).join(' | ') : ''));
await b.close();
console.log(failed ? `\n${failed} contrôle(s) en échec` : '\nTout est vert.');
process.exit(failed ? 1 : 0);
