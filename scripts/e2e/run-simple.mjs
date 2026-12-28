// Mode simplifié, de bout en bout : choisi au premier lancement, montre COROS, objectif, puis chaque écran et chaque action
// (séance faite, déplacée, ressenti, renfo, repas), les pages complètes du mode pro, l'aller-retour avec le mode pro, l'adresse
// /simplifie, l'anglais et le fond Nuit. E2E=simple bash scripts/e2e/all.sh [dossier-captures]. Chaque écran est contrôlé : rien ne
// dépasse à 360 px, textes ≥ 13 px et cibles ≥ 44 px dans les écrans simples, ni « undefined » ni « NaN ».
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const APP = process.env.APP_URL || 'http://localhost:8787/';
const SHOTS = process.argv[2]; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let failed = 0; const errs = [];
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) { failed++; if (process.env.GITHUB_ACTIONS) console.log(`::error title=e2e simple::${String(m).slice(0, 200)}`); } };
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
    const A = eval(h), W = document.querySelector('.viewport').clientWidth, out = [], petits = [], cibles = [], simple = A.matches('.sp-pg') || !A.classList.contains('sp-plein');
    const roule = (e) => { for (let q = e.parentElement; q && q !== A; q = q.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(q).overflowX)) return true; return false; };
    for (const e of A.querySelectorAll('*')) { const q = e.getBoundingClientRect(); if (!q.width || e.closest('svg, .sr')) continue;
      if ((q.right > W + 1 || q.left < -1) && !roule(e)) out.push(String(e.className || e.tagName));
      if ([...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < (simple ? 12.9 : 11.9)) petits.push(e.textContent.slice(0, 20));
      if (simple && e.matches('button') && !e.closest('.sp-sem') && (q.height < 43.5 || q.width < 43.5)) cibles.push((e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 20) + Math.round(q.width) + '×' + Math.round(q.height)); }
    return { out, petits, cibles, txt: A.innerText.replace(/[\u00a0\u202f]/g, ' ') };
  }, HAUT);
  const faux = /undefined|NaN|\[object|null/.exec(r.txt);
  const pb = [r.out.length ? 'dépasse : ' + r.out.slice(0, 3) : '', r.petits.length ? 'petit : ' + r.petits[0] : '', r.cibles.length ? 'cible : ' + r.cibles[0] : '', faux ? 'texte : ' + faux[0] : '', r.txt.trim().length < 20 ? 'écran vide' : ''].filter(Boolean);
  ok(!pb.length, `écran ${nom}${pb.length ? ' : ' + pb.join(' ; ') : ''}`); return r.txt;
};

// 1. premier lancement : le mode pro par défaut, le mode simplifié proposé à l'écran du prénom
await p.goto(APP); await p.waitForSelector('.ob-scr', { timeout: 60000 }); await pause(800);
await act('lang', 'fr'); await act('next'); await p.waitForSelector('.ob [data-mode="simplifie"]'); await pause(400);
if (SHOTS) await p.screenshot({ path: `${SHOTS}/00-prenom.png` });
ok(await p.evaluate(() => [...document.querySelectorAll('.ob .ob-deb')].every((e) => { const q = e.getBoundingClientRect(); return q.bottom <= innerHeight && q.height >= 44; }) && document.querySelector('.ob [data-mode]').getAttribute('aria-pressed') === 'false' && !localStorage.getItem('tempo-version')), 'premier lancement : mode pro par défaut, modes simplifié et débutant proposés sans défiler');
const mode = () => p.evaluate(() => localStorage.getItem('tempo-version')), touche = () => p.evaluate(() => document.querySelector('.ob [data-mode]').click());
await touche(); const m1 = await mode(); await touche(); const m2 = await mode(); await touche();
ok(m1 === 'simplifie' && m2 === null && (await mode()) === 'simplifie', 'mode simplifié : une touche le choisit, une autre l’annule');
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
await Promise.all([p.waitForEvent('load'), act('finish')]); await pret();
ok(await p.evaluate(() => [...document.querySelectorAll('#tabbar [data-tab]')].map((x) => x.dataset.tab).join() === 'jour,plan,progres'), 'à la fin des questions : mode simplifié, trois rubriques');
ok(/Choisir mon objectif/.test(await voir('01-jour-sans-objectif')), 'sans objectif : un seul bouton, choisir son objectif');
await onglet('plan'); ok(/Choisis ton objectif/.test(await voir('02-plan-sans-objectif')), 'Plan sans objectif : même invitation'); await onglet('jour');

// 2. objectif : les mêmes questions que dans le mode pro
await clic('[data-goal-open]'); await pause(800);
await act('gtype', 'course'); await act('next'); await act('gdist', 'semi'); await p.fill('#ob-gdate', new Date(Date.now() + 63 * 864e5).toISOString().slice(0, 10)); await act('next');
await act('kmvc', 'tempo'); await act('next'); await act('gsess', '5'); await act('gbi', 'non'); for (const d of ['lu', 'me', 'je', 've', 'di']) await act('gday', d);
await act('gpiste', 'non'); await act('glong', 'di'); await act('gdur', '60'); await act('next');
if (await step() === 'volplan') { await act('gvol', 'tempo'); await act('next'); }
await act('gcx', 'non'); await act('next', null, 1500); await p.waitForSelector('#ob-see', { state: 'visible', timeout: 60000 }); await p.evaluate(() => document.querySelector('#ob-see').click()); await pause(1500); await pret();

// 3. Plan
const tp = await voir('03-plan'); ok(/^Plan/.test(tp.trim()) && /Semi/.test(tp) && /à viser/.test(tp) && /Cette semaine/.test(tp) && (await p.evaluate(() => document.querySelectorAll('#s-plan .sp-js li').length)) === 7, 'Plan : la course, le temps à viser, les sept jours');
await clic('.sp-sh .sp-fl:last-child'); ok(/Semaine 2/.test(await voir('04-plan-semaine-2')), 'Plan : semaine suivante');
await clic('.sp-sem button'); ok(/Cette semaine/.test(await voir('05-plan-semaine-1')), 'Plan : une barre ouvre sa semaine');
const W = await p.evaluate(() => { const S = TempoPlan.simple, U = S.vue(); let dur = null, libre = null; for (let w = U.now; w <= U.total && !dur; w++) { const J = S.semaine(w).jours; const i = J.findIndex((j) => ['q', 'v'].includes(j.s.f) && j.bouge && !j.passe); if (i >= 0) { const k = J.findIndex((j, x) => x !== i && j.bouge && j.s.f === 'r'); if (k >= 0) { dur = [w, i]; libre = k; } } } S.semaine(U.now); return { now: U.now, today: U.today, dur, libre }; });
ok(!!W.dur, 'le plan contient une séance dure déplaçable');
await p.evaluate(([w, i]) => TempoSimple.page('seance', { w, i }), W.dur); await pause();
const ts = await voir('06-seance'); ok(/Échauffement/.test(ts) && /Pourquoi cette séance/.test(ts), 'Séance : les étapes et le pourquoi');
await clic('[data-sp="pourquoi"]'); ok(await p.evaluate(() => { const s = document.querySelector('#sheet'); return !s.hidden && !!s.querySelector('details.sp-plus') && s.querySelector('.sp-gd').textContent.length > 20; }), 'Pourquoi : une explication, le détail replié'); await fiche('.sheet-x');
const t0 = await p.evaluate(([w, i]) => TempoPlan.simple.jour(w, i).s.t, W.dur);
await clic('[data-sp="deplacer"]'); await fiche(`[data-sp="deplacer-a"][data-k="${W.libre}"]`);
ok((await nPages()) === 0 && await p.evaluate(([w, k, t]) => TempoPlan.simple.jour(w, k).s.t === t, [W.dur[0], W.libre, t0]), `Déplacer : « ${t0} » change de jour, la page se ferme`);

// 4. Aujourd'hui : la séance, puis faite et annulée ; ressenti ; bouton retour du téléphone
await onglet('jour'); const tj = await voir('07-jour'); ok(/Renfo/.test(tj) && /Repas/.test(tj) && /Tout voir/.test(tj), 'Aujourd’hui : la séance, Renfo, Repas');
await clic('[data-sp="forme"]'); ok(/Pourquoi \d+/.test(await voir('08-forme')), 'Forme du jour : la note et ce qui la fait'); await clic('.case'); ok(await p.evaluate(() => !document.querySelector('#sheet').hidden), 'Forme du jour : une mesure s’explique au toucher'); await retour(); ok((await nPages()) === 1, 'retour : ferme la fiche d’abord'); await retour(); ok((await nPages()) === 0, 'retour : puis la page');
const course = await p.evaluate(() => { const s = TempoPlan.simple.jour(TempoPlan.NOW, TempoPlan.TODAY); return s.s.f !== 'r' && !s.s.cancel && !TempoVrai.faite; });
await p.evaluate(() => TempoSimple.page('seance', { w: TempoPlan.NOW, i: TempoPlan.TODAY })); await pause(); await voir('09-seance-du-jour');
if (course) {
  await clic('[data-sp="faite"]'); ok(await p.evaluate(() => TempoPlan.simple.jour(TempoPlan.NOW, TempoPlan.TODAY).s.manual === true) && /Annuler « faite »/.test(await voir('10-faite')), 'Séance faite : notée'); await clic('[data-sp="faite"]');
  ok(await p.evaluate(() => !TempoPlan.simple.jour(TempoPlan.NOW, TempoPlan.TODAY).s.manual), 'Séance faite : annulée');
}
await retour();
const jr = await p.evaluate(() => { const S = TempoPlan.simple; for (let i = TempoPlan.TODAY; i >= 0; i--) if (S.jour(TempoPlan.NOW, i).sentir) return i; return -1; });
if (jr >= 0) {
  await p.evaluate((i) => TempoSimple.page('ressenti', { w: TempoPlan.NOW, i }), jr); await pause(); await voir('11-ressenti');
  await clic('[data-sp="question"][data-v="mal"]'); ok(/Où as-tu mal/.test(await h1()), 'Ressenti : où as-tu mal'); await clic('[data-sp="question"]'); ok(/À quel point/.test(await h1()), 'Ressenti : à quel point'); await voir('12-douleur');
  await clic('[data-sp="sentir"]:last-child, li:last-child [data-sp="sentir"]'); await pause(400);
  ok((await nPages()) === 0 && await p.evaluate((i) => !!TempoPlan.simple.jour(TempoPlan.NOW, i).s.feel?.pain?.on, jr), 'Ressenti : gardé, la semaine s’adapte'); await voir('13-apres-douleur');
}

// 5. Progrès, une sortie
await onglet('progres'); const tg = await voir('14-progres'); ok(/tu courrais en/.test(tg) && /Dernières sorties/.test(tg), 'Progrès : un temps de course, la courbe, les sorties');
const a10 = await p.evaluate(() => document.querySelector('.sp-tps').textContent); await clic('.sp-ch button:first-child'); ok(await p.evaluate((x) => document.querySelector('.sp-tps').textContent !== x, a10), 'Progrès : le temps change avec la distance');
await clic('[data-sp="sortie"]'); await voir('15-sortie'); await retour();
await p.evaluate(() => TempoSimple.page('sortie', { i: (TempoVrai.analyses || TempoVrai.debrief).findIndex((x) => x.date) })); await pause(); await voir('15-sortie-course'); await clic('[data-analyse]'); await pause(500); await voir('16-sortie-detail'); await retour();

// 6. tout le mode pro est là : chaque rubrique et chaque page s'ouvre en entier, « retour » revient à la face simple
const pleins = [['jour', 'jour', '[data-sp="plein"][data-v="jour"]', /Ton corps aujourd'hui/], ['plan', 'plan', '[data-sp="plein"][data-v="plan"]', /Réglages du plan/], ...[['sorties', /Bilan complet/], ['forme', /VDOT/], ['allures', /Tes zones/], ['evolution', /évolution/], ['plus', /Projections/]].map(([k, r]) => ['progres-' + k, 'progres', `[data-sp="plein"][data-p="${k}"]`, r])];
for (const [nom, id, sel, r] of pleins) { await onglet(id); await clic(sel); await pause(400); const t = await voir('17-tout-' + nom); ok(r.test(t), `tout voir : ${nom}`); await retour(); ok(await p.evaluate(() => !document.querySelector('.sp-plein')), `retour : ${nom} revient à l’écran simple`); }
await onglet('jour'); await clic('[data-tab="coach"]'); await voir('18-coach'); await onglet('jour');

// 7. Renfo jusqu'au bout, Repas et ses pages
await clic('[data-tab="muscu"]'); const tr0 = await h1(); await voir('19-renfo'); await clic('[data-sp="rf-autre"]'); ok((await h1()) !== tr0, 'Renfo : un exercice se remplace');
await clic('[data-sp="rf-fiche"]'); await pause(400); ok(await p.evaluate(() => !document.querySelector('#sheet').hidden || !!document.querySelector('.mu-ov')), 'Renfo : la fiche de l’exercice s’ouvre'); await retour();
for (let i = 0; i < 60 && !/Séance terminée/.test(await h1()); i++) await p.evaluate(() => document.querySelector('#s-muscu [data-sp="rf-serie"]').click());
ok(/Séance terminée/.test(await h1()), 'Renfo : la séance se finit, série après série'); await voir('20-renfo-fini'); await clic('[data-sp="plein"]'); await pause(400); ok(/Ton matériel/.test(await voir('21-tous-les-exercices')), 'Renfo : tous les exercices'); await onglet('jour');
await clic('[data-tab="nutrition"]'); await voir('22-repas'); const plat = () => p.evaluate(() => document.querySelector('.sp-re-l .n').textContent), p0 = await plat(); await clic('[data-sp="autre-repas"]'); ok((await plat()) !== p0, 'Repas : une autre idée au toucher');
for (const v of ['recettes', 'semaine', 'eau', 'course', 'poids', 'regime']) { await clic(`[data-sp="plein"][data-p="${v}"]`); await pause(300); await voir('23-repas-' + v); await retour(); }

// 8. Moi : chaque groupe du mode pro, fond Nuit, anglais, mode pro et retour
await onglet('jour'); await clic('[data-tab="moi"]'); const tm = await voir('24-moi'); ok(/Montres et services/.test(tm) && /COROS/.test(tm) && /Passer au mode pro/.test(tm) && /Mode débutant/.test(tm), 'Moi : montre, réglages, les deux autres modes');
const G = await p.evaluate(() => document.querySelectorAll('#s-moi [data-sp="moi-groupe"]').length);
for (let i = 0; i < G; i++) { await p.evaluate((k) => document.querySelectorAll('#s-moi [data-sp="moi-groupe"]')[k].click(), i); await pause(300); await voir('25-moi-' + i); await retour(); }
await p.emulateMedia({ colorScheme: 'dark' }); await pause(400); ok(await p.evaluate(() => document.querySelector('.viewport').dataset.bg === 'nuit'), 'fond Nuit avec le téléphone'); await onglet('jour'); await voir('26-nuit-jour'); await onglet('plan'); await voir('27-nuit-plan'); await p.emulateMedia({ colorScheme: 'light' });
await p.evaluate(() => TempoLangue.choisir('en')); await pause(500);
for (const [id, r, fr] of [['jour', /Strength/, /Demain|Repas|Séance|Tout voir/], ['plan', /This week/, /Semaine|Cette|Changer|Repos/], ['progres', /Latest runs/, /Dernières|Aujourd|Mon /]]) { await onglet(id); const t = await voir('28-en-' + id); ok(r.test(t) && !fr.test(t), `anglais : ${id}${fr.exec(t) ? ' (reste « ' + fr.exec(t)[0] + ' »)' : ''}`); }
await p.evaluate(() => TempoLangue.choisir('fr')); await pause(400); await onglet('jour'); await clic('[data-tab="moi"]');
const prof = await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('tempo-profil')).O.g));
await Promise.all([p.waitForEvent('load'), clic('[data-mode="pro"]')]); await p.waitForFunction(() => window.TempoPlan && window.TempoFichiers, null, { timeout: 60000 }); await pause(800);
ok(await p.evaluate((g) => !window.TempoSimple && document.querySelectorAll('#tabbar [data-tab]').length === 5 && !localStorage.getItem('tempo-version') && JSON.stringify(JSON.parse(localStorage.getItem('tempo-profil')).O.g) === g, prof), 'Passer au mode pro : cinq rubriques, même objectif');
await p.evaluate(() => TempoNav.go('moi')); await pause(400); if (SHOTS) await p.screenshot({ path: `${SHOTS}/29-moi-pro.png` });
await Promise.all([p.waitForEvent('load'), p.evaluate(() => document.querySelector('#s-moi [data-mode="simplifie"]').click())]); await pret(); ok(await p.evaluate(() => !!window.TempoSimple), 'Moi (mode pro) › Mode simplifié : retour au mode simplifié');
await p.evaluate(() => localStorage.removeItem('tempo-version')); await p.goto(APP + 'simplifie'); await pret(); ok((await mode()) === 'simplifie' && await p.evaluate(() => location.pathname === '/'), 'adresse /simplifie : ouvre le mode simplifié');

ok(!errs.length, 'aucune erreur JavaScript' + (errs.length ? ' : ' + [...new Set(errs)].slice(0, 3).join(' | ') : ''));
await b.close(); console.log(failed ? `${failed} ✗` : 'tout est bon'); process.exit(failed ? 1 : 0);
