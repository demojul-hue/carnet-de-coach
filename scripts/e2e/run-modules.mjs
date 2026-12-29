// Version en test « modules », réservée à l'administrateur : impossible à ouvrir sans le bon code, puis chaque rubrique, chaque module et
// chaque page. Vérifie aussi que chaque titre du mode pro a sa place dans un module : une nouveauté du mode pro sans module fait
// échouer ce test (la ranger dans la table Mo de app/web/modules.js). E2E=modules bash scripts/e2e/all.sh [dossier-captures]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const APP = process.env.APP_URL || 'http://localhost:8787/';
const SHOTS = process.argv[2]; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let failed = 0; const errs = [];
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) { failed++; if (process.env.GITHUB_ACTIONS) console.log(`::error title=e2e modules::${String(m).slice(0, 200)}`); } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, locale: 'fr-FR', deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce', colorScheme: 'light' });
const p = await ctx.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', (e) => errs.push(e.message)); await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());

const pause = (ms = 250) => p.waitForTimeout(ms);
const step = () => p.evaluate(() => document.querySelector('.ob-scr')?.dataset.step || null);
const act = async (a, v, w = 250) => { const s = `.ob [data-act="${a}"]${v ? `[data-v="${v}"]` : ''}`; await p.waitForSelector(s, { state: 'attached' }); await p.evaluate((x) => document.querySelector(x).click(), s); await pause(w); };
const dis = () => p.evaluate(() => document.querySelector('#ob-next')?.getAttribute('aria-disabled') === 'true');
const pret = async () => { await p.waitForFunction(() => window.TempoSimple && window.TempoFichiers && document.querySelector('.screen.active > .sp')?.innerText.trim(), null, { timeout: 60000 }); await pause(300); };
/** La page simple du dessus si une est ouverte, sinon la rubrique affichée. */
const HAUT = "([...document.querySelectorAll('.sp-pg')].pop() || document.querySelector('.screen.active'))";
const clic = async (sel) => { const y = await p.evaluate(([h, s]) => { const e = eval(h).querySelector(s); if (e) e.click(); return !!e; }, [HAUT, sel]); if (!y) ok(false, 'bouton absent : ' + sel); await pause(); };
const fiche = async (sel) => { const y = await p.evaluate((s) => { const e = document.querySelector('#sheet:not([hidden]) ' + s); if (e) e.click(); return !!e; }, sel); if (!y) ok(false, 'bouton de fiche absent : ' + sel); await pause(400); };
const onglet = async (id) => { await p.evaluate((x) => document.querySelector(`#tabbar [data-tab="${x}"]`).click(), id); await pause(350); };
const retour = async () => { await p.goBack(); await pause(350); };
const h1 = () => p.evaluate((h) => (eval(h).querySelector(':scope h1')?.innerText || '').replace(/\s+/g, ' '), HAUT);
const nPages = () => p.evaluate(() => document.querySelectorAll('.sp-pg').length);
/** Contrôle l'écran affiché, en garde une image, rend son texte. */
const voir = async (nom) => {
  await pause(150); if (SHOTS) await p.screenshot({ path: `${SHOTS}/${nom}.png` }).catch(() => {});
  const r = await p.evaluate((h) => {
    const A = eval(h), W = document.querySelector('.viewport').clientWidth, out = [], petits = [], cibles = [], vus = e => e.checkVisibility(), simple = A.matches('.sp-pg') || !A.classList.contains('sp-plein');
    const roule = (e) => { for (let q = e.parentElement; q && q !== A; q = q.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(q).overflowX)) return true; return false; };
    for (const e of A.querySelectorAll('*')) { const q = e.getBoundingClientRect(); if (!q.width || !vus(e) || e.closest('svg, .sr')) continue;
      if ((q.right > W + 1 || q.left < -1) && !roule(e)) out.push(String(e.className || e.tagName));
      if ([...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < (simple && !e.closest('.dc-back') ? 12.9 : 11.9)) petits.push(e.textContent.slice(0, 20));
      if (simple && e.matches('button, summary') && (q.height < 43.5 || q.width < 43.5)) cibles.push((e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 20) + Math.round(q.width) + '×' + Math.round(q.height)); }
    return { out, petits, cibles, txt: A.innerText.replace(/[\u00a0\u202f]/g, ' ') };
  }, HAUT);
  const faux = /undefined|NaN|\[object|null/.exec(r.txt);
  const pb = [r.out.length ? 'dépasse : ' + r.out.slice(0, 3) : '', r.petits.length ? 'petit : ' + r.petits[0] : '', r.cibles.length ? 'cible : ' + r.cibles[0] : '', faux ? 'texte : ' + faux[0] : '', r.txt.trim().length < 20 ? 'écran vide' : ''].filter(Boolean);
  ok(!pb.length, `écran ${nom}${pb.length ? ' : ' + pb.join(' ; ') : ''}`); return r.txt;
};

const pro = async () => { await p.waitForFunction(() => window.TempoPlan && window.TempoFichiers && window.TempoRetour, null, { timeout: 60000 }); await pause(800); };
const mode = () => p.evaluate(() => localStorage.getItem('tempo-version'));
const origine = "((h) => TempoLangue.origine(h.querySelector('.mono') || h).trim())";
/** Titres des blocs de l'écran affiché (seulement ceux qu'on voit). */
const titres = () => p.evaluate((o) => [...document.querySelectorAll('.screen.active .sec-h')].filter((h) => h.checkVisibility() && !h.closest('.sp')).map(eval(o)), origine);

// 1. premier lancement en mode pro, puis l'objectif
await p.goto(APP); await p.waitForSelector('.ob-scr', { timeout: 60000 }); await pause(800);
await act('lang', 'fr'); await act('next'); await p.waitForSelector('#ob-prenom'); await pause(400);
await p.fill('#ob-prenom', 'Camille'); await act('next'); await act('brand', 'coros'); await p.click('.ob [data-in="consent"]'); await act('next');
await p.waitForURL(/coros\/callback/, { timeout: 60000 }); await p.click('text=Retour à l’appli');
for (let i = 0; i < 300 && (await step()) !== 'strava'; i++) await p.waitForTimeout(500);
await act('strava', 'later'); await act('next');
for (let i = 0; i < 20; i++) {
  const s = await step(); if (s === 'recap' || !s) break;
  if (s === 'sante') await p.evaluate(() => { for (let k = 0; k < 8; k++) document.querySelector('.ob [data-act="sante"][data-v="non"][aria-pressed="false"]')?.click(); });
  if (await dis()) await p.evaluate(() => { for (const g of document.querySelectorAll('.ob-body [role=radiogroup], .ob-body .ob-grid')) if (!g.querySelector('[aria-checked=true],[aria-pressed=true]')) g.querySelector('[data-act]')?.click(); });
  await pause(200); await act((await dis()) ? 'skip' : 'next');
}
await Promise.all([p.waitForEvent('load'), act('finish')]); await pro();
const sansObjectif = async () => { await p.evaluate(() => { localStorage.setItem('tempo-version', 'modules'); localStorage.setItem('tempo-admin', 'code-admin-e2e-123'); }); await p.reload(); await pret(); for (const id of ['jour', 'plan', 'progres', 'muscu', 'nutrition']) { await onglet(id); await voir('01-sans-objectif-' + id); } await p.evaluate(() => { localStorage.removeItem('tempo-version'); localStorage.removeItem('tempo-admin'); }); await p.reload(); await pro(); };
await sansObjectif();
await p.evaluate(() => document.querySelector('.screen.active [data-goal-open]').click()); await pause(800);
await act('gtype', 'course'); await act('next'); await act('gdist', 'semi'); await p.fill('#ob-gdate', new Date(Date.now() + 63 * 864e5).toISOString().slice(0, 10)); await act('next');
await act('kmvc', 'tempo'); await act('next'); await act('gsess', '5'); await act('gbi', 'non'); for (const d of ['lu', 'me', 'je', 've', 'di']) await act('gday', d);
await act('gpiste', 'non'); await act('glong', 'di'); await act('gdur', '60'); await act('next');
if (await step() === 'volplan') { await act('gvol', 'tempo'); await act('next'); }
await act('gcx', 'non'); await act('next', null, 1500); await p.waitForSelector('#ob-see', { state: 'visible', timeout: 60000 }); await p.evaluate(() => document.querySelector('#ob-see').click()); await pause(1500); await pro();

// 2. l'accès : rien ne la propose sans code, une clé posée à la main ne l'ouvre pas, un mauvais code la referme
ok(await p.evaluate(() => { TempoNav.go('moi'); return !document.querySelector('#s-moi [data-fb="modules"]').checkVisibility() && !window.TempoSimple; }), 'mode pro : la version en test n’est pas proposée');
await p.evaluate(() => localStorage.setItem('tempo-version', 'modules')); await p.reload(); await pro();
ok(await p.evaluate(() => !window.TempoSimple && !document.documentElement.classList.contains('modules') && document.querySelectorAll('#tabbar [data-tab]').length === 5), 'sans code administrateur : le mode pro s’affiche');
await p.evaluate(() => localStorage.setItem('tempo-admin', 'un-mauvais-code-long')); await p.reload();
await p.waitForFunction(() => window.TempoPlan && !localStorage.getItem('tempo-version') && !document.documentElement.classList.contains('modules'), null, { timeout: 60000 }); await pro();
ok(await p.evaluate(() => !localStorage.getItem('tempo-admin') && !window.TempoSimple), 'code refusé par le serveur : retour au mode pro, code effacé');

// 3. tous les titres du mode pro, page par page
const PRO = {}; const note = async (k) => { PRO[k] = (PRO[k] || []).concat(await titres()); };
await p.evaluate(() => TempoNav.go('plan')); await pause(400); await note('plan');
await p.evaluate(() => TempoNav.go('muscu')); await pause(400); await note('muscu');
await p.evaluate(() => TempoNav.go('progres')); await pause(300); for (const g of ['sorties', 'forme', 'evolution', 'allures']) { await p.evaluate((x) => TempoProgres.page(x), g); await pause(200); await note('progres'); }
await p.evaluate(() => TempoProgres.page('plus')); for (const s of ['proj', 'stats', 'prog', 'labo']) { await p.evaluate((x) => TempoProgres.simple.sous(x), s); await pause(150); await note('progres'); }
await p.evaluate(() => TempoNav.go('nutrition')); for (const v of ['jour', 'semaine', 'recettes', 'eau', 'course', 'poids', 'regime']) { await p.evaluate((x) => TempoNutri.simple.vue(x), v); await pause(150); await note('nutrition'); }

// 4. l'administrateur l'ouvre avec son code
await p.evaluate(() => { TempoNav.go('moi'); document.querySelector('#s-moi [data-fb="admin"]').click(); }); await pause(400);
await p.fill('#fb-code', 'code-admin-e2e-123'); await fiche('[data-fb="code"]'); await p.waitForSelector('#sheet [data-fb="modules"]');
ok(await p.evaluate(() => document.querySelector('#s-moi [data-fb="modules"]').checkVisibility()), 'bon code : la version en test est proposée dans Moi');
await Promise.all([p.waitForEvent('load'), fiche('[data-fb="modules"]')]); await pret();
ok((await mode()) === 'modules' && await p.evaluate(() => [...document.querySelectorAll('#tabbar [data-tab]')].map((x) => x.dataset.tab).join() === 'jour,plan,progres,muscu,nutrition'), 'version en modules ouverte : les cinq rubriques');

// 5. les rubriques
const ecrans = () => p.evaluate(() => { const s = document.querySelector('.screen.active'); return +(s.scrollHeight / s.clientHeight).toFixed(2); });
for (const [id, r] of [['jour', /Ma semaine[\s\S]*Le mot du coach/], ['plan', /Semi[\s\S]*Cette semaine[\s\S]*Saison[\s\S]*Réglages/], ['progres', /Niveau[\s\S]*Projection[\s\S]*Volume[\s\S]*Labo/], ['muscu', /Exercices[\s\S]*Zone fragile/], ['nutrition', /Glucides[\s\S]*Recettes/]]) { await onglet(id); const t = await voir('02-' + id); ok(r.test(t), `rubrique ${id} : ses modules`); console.log(`  ${id} : ${await ecrans()} écran`); }

// 6. chaque module : un bloc ouvert au plus, tout ce que le mode pro montre a sa place
const VUS = {}; const L = await p.evaluate(() => Object.entries(TempoSimple.modules.modules).map(([k, m]) => [k, m.id, m.t, !!m.plat]));
for (const [k, id, t, plat] of L) {
  await onglet(id); await p.evaluate((x) => TempoSimple.modules.ouvrir(x), k); await pause(300); const x = await voir('03-' + id + '-' + k);
  const e = await p.evaluate(() => { const s = document.querySelector('.screen.active'); return { t: s.querySelector('.sp-tete .sp-ht').textContent, bl: [...s.querySelectorAll('.md-bl')].filter((h) => h.checkVisibility()).map((h) => [h.getAttribute('aria-expanded'), Math.round(h.getBoundingClientRect().height)]) }; });
  ok(e.t === t && x.trim().length > t.length + 10 && (plat || (e.bl.filter(([o]) => o === 'true').length <= 1 && e.bl.every(([, h]) => h >= 44))), `module ${t} : ${e.bl.length} bloc(s), un seul ouvert`);
  VUS[id] = (VUS[id] || []).concat(await titres());
  if (e.bl.length) { await p.evaluate(() => document.querySelectorAll('.screen.active .md-bl[aria-expanded="false"]').forEach((h) => h.click())); await pause(200); await voir('04-tout-ouvert-' + k); }
  await retour(); ok(await p.evaluate(() => !document.querySelector('.sp-plein, .md-plus, .md-off')), `retour : ${t} revient à la rubrique`);
}
for (const id of Object.keys(PRO)) { const m = [...new Set(PRO[id])].filter((t) => !VUS[id].includes(t)); ok(PRO[id].length > 0 && !m.length, `${id} : les ${new Set(PRO[id]).size} titres du mode pro ont un module${m.length ? ', sauf ' + m.join(' ; ') : ''}`); }

// 7. les gestes : une tuile, un bloc qui se referme, un scénario, la séance, le renfo, un repas
await onglet('progres'); await clic('[data-sp="module"][data-v="projection"]'); const h0 = await p.evaluate(() => document.querySelector('.screen.active .md-bl').getAttribute('aria-expanded')); await clic('.md-bl');
ok(h0 === 'true' && await p.evaluate(() => document.querySelector('.screen.active .md-bl').getAttribute('aria-expanded') === 'false'), 'un bloc se replie au toucher');
await clic('.pr:not(.md-plus) [data-sc]:not([aria-pressed="true"]):not([aria-selected="true"])'); await pause(400); ok(await p.evaluate(() => [...document.querySelectorAll('.screen.active .sec-h')].filter((h) => h.checkVisibility()).every((h) => h.classList.contains('md-bl'))), 'changer de scénario garde le module rangé'); await retour();
await onglet('plan'); await clic('.md-w .t button:last-child'); ok(/Semaine 2/.test(await voir('05-plan-semaine-2')), 'Plan : semaine suivante'); await clic('.md-w .t button:first-child');
const W = await p.evaluate(() => { const S = TempoPlan.simple, U = S.vue(); for (let w = U.now; w <= U.total; w++) { const i = S.semaine(w).jours.findIndex((j) => ['q', 'v'].includes(j.s.f) && !j.passe); if (i >= 0) return { w, i }; } return null; });
await p.evaluate((o) => TempoSimple.page('seance', o), W); await pause(); ok(/Échauffement[\s\S]*Pourquoi cette séance[\s\S]*Réussie si[\s\S]*Tout le détail/.test(await voir('06-seance')), 'Séance : les étapes ouvertes, le reste replié');
await p.evaluate(() => document.querySelectorAll('.sp-pg details').forEach((d) => { d.open = true; })); await voir('07-seance-ouverte'); await retour();
await onglet('jour'); await clic('.md-dispo'); await voir('08-mon-corps'); await clic('.case'); ok(await p.evaluate(() => !document.querySelector('#sheet').hidden), 'Mon corps : une mesure s’explique au toucher'); await retour(); await retour();
await onglet('muscu'); await clic('[data-sp="guide"]'); await voir('09-renfo-guide'); const ex = await h1(); for (let i = 0; i < 8 && (await h1()) === ex; i++) await clic('[data-sp="rf-serie"]'); ok((await h1()) !== ex, 'Renfo guidé : l’exercice suivant'); await retour();
await onglet('nutrition'); const plat = () => p.evaluate(() => document.querySelector('.md-w.rp .n span').textContent), p0 = await plat(); await clic('[data-sp="autre-repas"]'); ok((await plat()) !== p0, 'Nutrition : une autre idée');
await onglet('jour'); await clic('[data-tab="coach"]'); await voir('10-coach'); await onglet('jour');

// 8. Moi, fond Nuit, anglais, puis retour au mode pro
await clic('[data-tab="moi"]'); ok(/Montres et services[\s\S]*Mode de l’appli[\s\S]*Administration/.test(await voir('11-moi')), 'Moi : ses groupes'); await clic('[data-sp="donnees"]'); await voir('12-donnees'); await retour(); await clic('[data-sp="modes"]'); await voir('13-modes'); await retour();
const G = await p.evaluate(() => document.querySelectorAll('#s-moi [data-sp="moi-groupe"]').length);
for (let i = 0; i < G; i++) { await p.evaluate((k) => document.querySelectorAll('#s-moi [data-sp="moi-groupe"]')[k].click(), i); await pause(300); await voir('14-moi-' + i); await retour(); }
await p.emulateMedia({ colorScheme: 'dark' }); await pause(400); for (const id of ['jour', 'plan', 'progres', 'muscu', 'nutrition']) { await onglet(id); await voir('15-nuit-' + id); } await p.emulateMedia({ colorScheme: 'light' });
await p.evaluate(() => { localStorage.setItem('tempo-i18n-collecte', '1'); localStorage.setItem('coach-lang', '"en"'); }); await p.reload(); await pret();
for (const [id, r] of [['jour', /Ma semaine|Mon corps|Ouvrir|Demain/], ['plan', /Saison|Réglages|Cette semaine|Repos|sorties/], ['progres', /Niveau|Où j|Ce que je|Bilan |sorties/], ['muscu', /Exercices|Zone|Commencer|matériel/], ['nutrition', /Mes repas|Recettes|Poids|Semaine/]]) { await onglet(id); const t = await voir('16-en-' + id); ok(!r.test(t), `anglais : ${id}${r.exec(t) ? ' (reste « ' + r.exec(t)[0] + ' »)' : ''}`); }
for (const k of ['forme', 'modes']) { await p.evaluate((x) => TempoSimple.page(x), k); await pause(); await retour(); } await p.evaluate((o) => TempoSimple.page('seance', o), W); await pause(); await retour(); await onglet('jour'); await clic('[data-tab="moi"]'); for (const [k, id] of L) { await onglet(id); await p.evaluate((x) => TempoSimple.modules.ouvrir(x), k); await pause(150); await retour(); }
const manque = await p.evaluate(() => { localStorage.removeItem('tempo-i18n-collecte'); return TempoLangue.manque(); }); const src = readFileSync('app/web/modules.js', 'utf8'), reste = manque.filter((x) => /[a-zà-ÿ]{3}/i.test(x) && ["'", '>'].some((q) => src.includes(q + x + (q === '>' ? '<' : q)))); // les phrases écrites dans modules.js ; le reste vient du mode pro
ok(!reste.length, `anglais : les textes de modules.js sont traduits${reste.length ? ', sauf ' + reste.join(' | ') : ''}`);
await p.evaluate(() => TempoLangue.choisir('fr')); await pause(400); await onglet('jour'); await clic('[data-tab="moi"]'); await clic('[data-sp="modes"]');
await Promise.all([p.waitForEvent('load'), clic('[data-mode="pro"]')]); await pro();
ok(await p.evaluate(() => !window.TempoSimple && !localStorage.getItem('tempo-version')) && (await p.evaluate(() => { TempoNav.go('moi'); return document.querySelector('#s-moi [data-fb="modules"]').checkVisibility(); })), 'retour au mode pro ; la version en test reste proposée à l’administrateur');

ok(!errs.length, 'aucune erreur JavaScript' + (errs.length ? ' : ' + [...new Set(errs)].slice(0, 3).join(' | ') : ''));
await b.close(); console.log(failed ? `${failed} ✗` : 'tout est bon'); process.exit(failed ? 1 : 0);
