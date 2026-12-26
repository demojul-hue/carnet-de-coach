// Personnes sans montre et sécurité (audit par profils du 26 déc. 2026) : profil et plan posés sur le téléphone, sans refaire
// l'onboarding. Version simplifiée. Appelé par run-simple.mjs ; seul, contre serve.sh : node scripts/e2e/sans-montre.mjs [dossier-captures]
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const J = ['di', 'lu', 'ma', 'me', 'je', 've', 'sa'];
/** Profil enregistré, sans plan ; santé : clés « oui ». */
const profil = (oui = [], g = null) => {
  const refs = Object.fromEntries(['800', '1500', '3000', '5k', '10k', 'semi', 'mara', 'autre'].map((k) => [k, { time: '', year: '', dist: '', dplus: '', touched: false }]));
  const sante = Object.fromEntries(['coeur', 'poitrine', 'malaise', 'chronique', 'traitement', 'blessure', 'grossesse', 'encadre'].map((k) => [k, oui.includes(k) ? 'oui' : 'non']));
  return { v: 2, at: Date.now(), EP: null, O: { lang: 'fr', prenom: 'Nadia', brand: 'none', stravaState: 'none', sexe: 'f', jj: '14', mm: '03', aaaa: '1981', taille: '164', poids: '64', ed: { kmv: true }, sports: ['aucun'], h: '0', cur: 'occ', dur: '5p', km: '10', kmv: 12, refs, sante, santeAccord: null, fc: 'montre', g } };
};
/** Objectif sans course, 3 sorties, dont une aujourd'hui. */
const objectif = () => { const d = new Date().getDay(), days = [J[d], J[(d + 2) % 7], J[(d + 4) % 7]]; return { autres: [], type: 'progres', name: '', lieu: '', cx: 'non', cxSports: [], piste: 'non', pisteDays: [], dist: '5k', km: '', dplus: '', date: '', target: '', sessions: '3', bi: 'non', days, long: days[1], dur: '45', vol: 'tempo' }; };

export async function sansMontre({ newPhone, ok, APP, shot = async () => {} }) {
  const jour = (p) => p.evaluate(() => document.querySelector('#s-jour').innerText.replace(/\s+/g, ' '));
  const va = async (p, t) => { await p.evaluate((x) => window.TempoNav.go(x), t); await p.waitForTimeout(900); };
  const clic = async (p, sel, ms = 700) => { await p.evaluate((s) => { const e = document.querySelector(s); if (!e) throw new Error('absent : ' + s); e.click(); }, sel); await p.waitForTimeout(ms); };
  const pret = async (p) => { await p.waitForFunction(() => !window.__e2eAvant && window.TempoVrai && window.TempoPlan && document.querySelector('.screen.active'), null, { timeout: 60000 }); await p.waitForTimeout(1200); };
  const recharge = async (p, fn) => { await p.evaluate(() => { window.__e2eAvant = 1; }); await fn(); await p.waitForTimeout(500); await pret(p); };
  const ouvre = async (P) => {
    const p = await newPhone(); await p.goto(APP, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForFunction(() => window.TempoPlan, null, { timeout: 60000 });
    await p.evaluate((x) => localStorage.setItem('tempo-profil', JSON.stringify(x)), P);
    await recharge(p, () => p.reload({ waitUntil: 'domcontentloaded' })); return p;
  };
  const planFait = (p) => recharge(p, () => p.evaluate(() => { window.TempoOnboarding.majPlan(); }));
  const noter = async (p, min, km) => { await p.fill('#sm-f [name=min]', min); await p.fill('#sm-f [name=km]', km); await recharge(p, () => p.evaluate(() => document.querySelector('#sm-f [type=submit]').click())); };

  // 1. sans objectif
  let p = await ouvre(profil());
  await va(p, 'progres');
  const pg = await p.evaluate(() => document.querySelector('#s-progres').innerText);
  ok(!/54,8|En progrès/.test(pg) && /sorties mesurées/.test(pg), 'sans montre : Progrès n’affiche aucun niveau d’exemple');
  await va(p, 'jour');
  ok(!/3 étapes passées/.test(await jour(p)), 'sans montre : plus de « 3 étapes passées » en dur');
  await clic(p, '#s-jour [data-strava]'); ok(await p.evaluate(() => !!document.querySelector('#sheet:not([hidden]) #st-zip')), 'sans montre : « Importer ton historique Strava » ouvre l’import');
  await clic(p, '#sheet-close');
  await clic(p, '.ck[data-ck=fatigue]'); await recharge(p, () => p.reload({ waitUntil: 'domcontentloaded' }));
  ok(await p.evaluate(() => document.querySelector('.ck[data-ck=fatigue]').getAttribute('aria-checked') === 'true' && document.querySelector('#ck-dit').textContent.length > 20), 'ressenti du matin : gardé après rechargement, avec un conseil');
  await clic(p, '#s-jour .empty-card [data-sortie]'); await clic(p, '#sm-f [type=submit]');
  ok(/durée/.test(await p.evaluate(() => document.querySelector('#sm-err').textContent)), 'sortie à la main : la durée manquante est dite');
  await noter(p, '32', '4,5');
  ok(/1 sortie .*32 min 4,5 km/.test(await jour(p)), 'sortie à la main : gardée et listée dans Aujourd’hui'); await shot(p, 'sm-sortie');
  ok(await p.evaluate(() => !window.TEMPO_A && window.TempoDonnees.etat().sorties === 0), 'sortie à la main : jamais comptée dans le niveau');
  await clic(p, '#s-jour [data-ob-goto=montre]', 1200);
  ok(await p.evaluate(() => document.querySelector('.ob-scr')?.dataset.step) === 'montre', 'sans montre : « Relier une montre » ouvre l’étape de la montre');
  await p.context().close();

  // 2. avec un plan : séance faite, puis douleur, sans recharger
  p = await ouvre(profil([], objectif())); await planFait(p);
  const pl = await p.evaluate(() => { const P = window.TempoPlan, d = P.W[P.NOW].days[P.TODAY]; return { f: d.f, km: d.km, c: '' }; });
  await va(p, 'plan'); await clic(p, '#wk-plus', 900); pl.c = await p.evaluate(() => document.querySelector('#sheet-b').innerText.replace(/\s+/g, ' ').replace(/^.*?sorties? /, '')); await clic(p, '#sheet-close');
  ok(pl.f !== 'r' && !/VO2|marathon/i.test(pl.c) && pl.c.length > 20, `phrase du coach écrite d’après la semaine (${pl.c.slice(0, 60)}…)`);
  const li = `#days > li:nth-child(${(new Date().getDay() + 6) % 7 + 1})`;
  await va(p, 'plan'); await clic(p, li + ' .dc', 900); await clic(p, li + ' [data-act=done]', 1200); await va(p, 'jour');
  const k = await p.evaluate(() => window.TempoVrai.semaineKm);
  ok(k.nFait === 1 && Math.abs(k.fait - pl.km) < 0.05 && /faite/i.test(await jour(p)), `« Séance faite » : ${k.fait} km comptés, Aujourd’hui à jour sans recharger`);
  await va(p, 'plan'); await clic(p, li + ' .dc', 900); await clic(p, li + ' [data-act=undo]', 1200);
  await clic(p, li + ' .dc', 900); await clic(p, li + ' [data-act=sig][data-v=pain]', 200);
  await p.evaluate((s) => { document.querySelector(s + ' .pain-r').value = 7; }, li); await clic(p, li + ' [data-act=save]', 1200); await va(p, 'jour');
  ok(/Repos/.test(await p.evaluate(() => document.querySelector('#card-today .card-t').textContent)) && /Douleur à 7\/10/.test(await jour(p)), 'douleur 7/10 notée dans Plan : Aujourd’hui passe au repos sans recharger'); await shot(p, 'sm-douleur');
  const W = await p.evaluate(() => { const P = window.TempoPlan; return JSON.parse(localStorage.getItem('tempo-profil')).EP.log[P.NOW].flatMap((l) => l.changes).every((c) => (c.s.km || 0) <= (c.before.km || 0) + 0.01); });
  ok(W, 'adaptation : aucune sortie rallongée');
  await p.context().close();

  // 3. problème cardiaque : avis visible, accord en deux temps, retirable
  p = await ouvre(profil(['coeur'], objectif())); await planFait(p); await va(p, 'jour');
  ok(/Avis médical attendu/.test(await jour(p)), 'problème cardiaque : avis médical visible sur Aujourd’hui'); await shot(p, 'sm-coeur');
  await clic(p, '#s-jour [data-sante-ouvre]');
  ok(await p.evaluate(() => !JSON.parse(localStorage.getItem('tempo-profil')).O.santeAccord && !!document.querySelector('#sheet:not([hidden]) [data-sante-ok]')), 'accord du médecin : une confirmation est demandée');
  await clic(p, '#sheet-close'); await va(p, 'plan'); await clic(p, '#s-plan [data-sante-ouvre]');
  await recharge(p, () => p.evaluate(() => document.querySelector('[data-sante-ok]').click()));
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('tempo-profil')).O.santeAccord > 0 && !document.querySelector('.sante-j') && !!document.querySelector('[data-sante-retire]')), 'accord confirmé : plan complet, retrait possible dans Plan');
  await recharge(p, () => p.evaluate(() => document.querySelector('[data-sante-retire]').click()));
  ok(await p.evaluate(() => !JSON.parse(localStorage.getItem('tempo-profil')).O.santeAccord && JSON.parse(localStorage.getItem('tempo-profil')).EP.sante.bloque && !!document.querySelector('.sante-j') && !document.querySelector('[data-sante-retire]')), 'accord retiré : l’avis médical revient, sur Aujourd’hui et dans le plan');
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)), 'sans montre et santé : rien ne dépasse à 360 px');
  await p.context().close();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const b = await chromium.launch(), D = process.argv[2]; let ko = 0;
  await sansMontre({ APP: process.env.APP_URL || 'http://localhost:8787/', ok: (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) ko++; },
    shot: async (p, n) => { if (D) await p.screenshot({ path: `${D}/${n}.png` }); },
    newPhone: async () => { const c = await b.newContext({ viewport: { width: 360, height: 780 }, locale: 'fr-FR', deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), p = await c.newPage(); p.on('pageerror', (e) => { ko++; console.log('✗ erreur de la page : ' + e.message); }); await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort()); return p; } });
  await b.close(); process.exit(ko ? 1 : 0);
}
