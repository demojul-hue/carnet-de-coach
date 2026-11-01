// Fait passer chaque coureur simulé dans l'appli (fichier autonome, Chromium), avec un objectif, un mode de plan et parfois un bilan,
// puis enregistre tout ce que le coach calcule et affiche : niveau, allures, zones, charge, plan complet, séances lues, textes de
// chaque onglet (à 360 px). Les contrôles de cohérence sont faits ensuite par checks.mjs.
// Usage : node scripts/audit/coherence.mjs <dossier population> <dossier de sortie> [parallèle = 3] [id…]   (après `npm run build`)
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [dir, out, par = '3', ...only] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const verite = JSON.parse(fs.readFileSync(`${dir}/verite.json`, 'utf8'));
const DAY = 86400000; const iso = (t) => new Date(t).toISOString().slice(0, 10);
const ONGLETS = ['forme', 'plan', 'objectifs', 'renfo', 'nutrition', 'evolution', 'progresser', 'projections', 'stats', 'labo', 'details', 'reference', 'sport'];
// bilans types : quelques coureurs en ont un (douleur, vie chargée, signaux de manque d'énergie)
const BILANS = [
  null,
  { 'inj.pain': 3, 'inj.painZone': 'genou', 'life.stress': 4, 'life.kids': true },
  null,
  { 'en.fatigue': true, 'en.ill': true, 'en.weightLoss': true },
  null,
  { 'hist.years': '0', 'life.night': true },
];

const b = await chromium.launch();
async function un(id, k) {
  const v = verite[id]; const P = v.profil; const o = v.objectif; const mode = k % 2 ? 'dynamic' : 'static'; const bilan = BILANS[k % BILANS.length];
  const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, locale: 'fr-FR' }); const page = await ctx.newPage();
  const erreurs = []; page.on('pageerror', (e) => erreurs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) erreurs.push(m.text().slice(0, 300)); });
  await page.route(/fonts\.(googleapis|gstatic)\.com|open-meteo\.com|openstreetmap\.org/, (r) => r.abort());
  const but = { date: iso(Date.now() + o.sem * 7 * DAY), dist: o.dist, name: 'Objectif', target: o.cible, prio: 'A' };
  await page.addInitScript(([g, mode, bilan]) => {
    localStorage.setItem('coach-goals', JSON.stringify([g])); localStorage.setItem('coach-bilan-later', 'true'); localStorage.setItem('coach-plan-mode', JSON.stringify(mode));
    if (bilan) localStorage.setItem('coach-anam', JSON.stringify({ ...bilan, _done: true, _at: Date.now() }));
  }, [but, mode, bilan]);
  await page.goto('file://' + process.cwd() + '/dist/carnet-de-coach.html');
  await page.fill('#pName', P.nom); await page.selectOption('#pSex', P.sex); await page.fill('#pAge', String(P.age)); await page.fill('#pHeight', String(P.height)); await page.fill('#pWeight', String(P.weight)); await page.fill('#pRest', String(P.hrRest));
  await page.selectOption('#pMonths', '24');
  await page.setInputFiles('#zipInput', `${dir}/${id}.zip`); await page.waitForTimeout(300); await page.click('#runBtn');
  const t0 = Date.now();
  try { await page.waitForFunction(() => window.__A && window.__A.plan !== undefined, null, { timeout: 300000 }); } catch { console.log(id, 'ÉCHEC', erreurs.slice(0, 3)); await ctx.close(); return; }
  await page.waitForTimeout(1500); await page.click('.bsheet-x').catch(() => {});
  // textes de chaque onglet (tout déplié), débordement à 360 px
  const pages = {};
  for (const tab of ONGLETS) {
    const ok = await page.evaluate((t) => { const b = document.querySelector(`#lanes button[aria-controls="${t}"]`); if (!b) return false; b.click(); return true; }, tab); if (!ok) continue;
    await page.waitForTimeout(600);
    pages[tab] = await page.evaluate((t) => { const s = document.getElementById(t); if (!s) return null; s.querySelectorAll('details').forEach((d) => (d.open = true)); s.querySelectorAll('.low').forEach((x) => x.classList.remove('low'));
      // débordement réel : élément qui sort de l'écran sans conteneur défilant (overflow auto, scroll ou hidden) au-dessus de lui
      const defile = (e) => { for (let x = e.parentElement; x && x !== s; x = x.parentElement) { const o = getComputedStyle(x).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return true; } return false; };
      const over = [...s.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > innerWidth + 1 && !e.closest('svg') && !defile(e); }).slice(0, 5).map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')} « ${(e.textContent || '').trim().slice(0, 30)} »`);
      // graphiques aux coordonnées NaN : on note le conteneur
      const nan = [...s.querySelectorAll('svg *')].filter((e) => [...e.attributes].some((a) => /NaN/.test(a.value))).slice(0, 3).map((e) => (e.closest('[id]') || {}).id || e.tagName);
      return { texte: s.innerText, over, nan }; }, tab);
  }
  const A = await page.evaluate(() => {
    const A = window.__A; const pick = (o, ks) => Object.fromEntries(ks.filter((k) => o && o[k] !== undefined).map((k) => [k, o[k]]));
    const base = pick(A, ['vdot', 'vdotDecote', 'eq', 'paces', 'zoneBpm', 'hrMax', 'hrMaxSrc', 'hrRest', 'ctl', 'atl', 'tsb', 'acwr', 'monotony', 'km4w', 'km12w', 'wkAvgBest8', 'long8w', 'efNow', 'marDef', 'today', 'pb', 'records']);
    base.proj = A.proj; base.nRuns = A.runs.length;
    base.runs = A.runs.slice(-60).map((r) => pick(r, ['date', 'name', 'km', 'mov', 'hrAvg', 'hrMax', 'z', 'splits', 'dec', 'steady', 'cadFade', 'hrr', 'mms', 'elev', 'vd', 'ef', 'reps', 'outlier', 'trimp', 'perf']));
    const P = A.plan;
    base.plan = P ? { dynamic: !!P.dynamic, nRuns: P.nRuns, log: (P.log || []).map((l) => ({ rule: l.rule, date: l.date, reason: l.reason })), bilanLog: (P.bilanLog || []).length, flags: P.flags,
      mains: (P.mains || []).map((g) => ({ t: g.t, dist: g.dist, goalT: g.goalT, status: g.status, tReal: g.tReal })),
      W: P.W.map((w) => ({ t: w.t, phase: w.phase, deload: !!w.deload, total: w.total, km: w.km, pc: w.pc, days: w.days.map((d) => ({ k: d.k, title: d.title, det: d.det, km: d.km, z: d.z, dbl: d.dbl || 0, adj: (d.adj || []).map((a) => a.rule) })) })) } : null;
    base.debrief = [...document.querySelectorAll('#ac-debrief .dbf')].map((d) => ({ nom: d.querySelector('summary b')?.textContent, verdict: d.querySelector('summary .chip')?.textContent, texte: d.innerText.slice(0, 600) }));
    return base;
  });
  fs.writeFileSync(`${out}/${id}.json`, JSON.stringify({ id, mode, bilan, A, pages, erreurs, secondes: Math.round((Date.now() - t0) / 1000) }));
  console.log(id, mode, bilan ? 'bilan' : '', Math.round((Date.now() - t0) / 1000) + ' s', 'VDOT', A.vdot && A.vdot.toFixed(1), 'vrai', v.profil.vdot[1], 'semaines', A.plan ? A.plan.W.length : '-', erreurs.length ? 'ERREURS ' + erreurs.slice(0, 2).join(' | ') : '');
  await ctx.close();
}
const ids = Object.keys(verite).filter((id) => !only.length || only.includes(id)); let i = 0;
await Promise.all(Array.from({ length: +par }, async () => { while (i < ids.length) { const k = i++; await un(ids[k], k).catch((e) => console.log(ids[k], 'PLANTAGE', e.message.slice(0, 200))); } }));
await b.close();
