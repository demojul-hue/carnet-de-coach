// Fait lire à l'appli (version fichier autonome) les exports simulés, avec un objectif de course par profil, et enregistre ce qu'elle calcule.
// Usage : node scripts/audit/run.mjs <dossier des .zip> <dossier de sortie> [profil…]    (après `npm run build`)
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [dir, out, ...only] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const verite = JSON.parse(fs.readFileSync(`${dir}/verite.json`, 'utf8'));
const DAY = 86400000; const iso = (t) => new Date(t).toISOString().slice(0, 10);
// objectif de course de chaque profil : (distance, semaines avant la course, temps visé facultatif)
const OBJ = { debutante: [10000, 12, '1:05:00'], amateur10k: [21097.5, 14, '1:42:00'], marathonien: [42195, 16, '3:28:00'], elite: [42195, 16, '2:30:00'], reprise: [10000, 12, '47:00'], pieges: [10000, 10, '41:00'] };
const b = await chromium.launch();
for (const [id, v] of Object.entries(verite)) {
  if (only.length && !only.includes(id)) continue;
  const P = v.profil; const [dist, sem, cible] = OBJ[id];
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, locale: 'fr-FR' }); const page = await ctx.newPage(); const erreurs = []; page.on('pageerror', (e) => erreurs.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com|open-meteo\.com/, (r) => r.abort());
  const but = { date: iso(Date.now() + sem * 7 * DAY), dist, name: 'Objectif', target: cible, prio: 'A' };
  await page.addInitScript(([g]) => { localStorage.setItem('coach-goals', JSON.stringify([g])); localStorage.setItem('coach-bilan-later', 'true'); }, [but]);
  await page.goto('file://' + process.cwd() + '/dist/carnet-de-coach.html');
  await page.fill('#pName', P.nom); await page.selectOption('#pSex', P.sex); await page.fill('#pAge', String(P.age)); await page.fill('#pHeight', String(P.height)); await page.fill('#pWeight', String(P.weight)); await page.fill('#pRest', String(P.hrRest));
  await page.selectOption('#pMonths', '24');
  await page.setInputFiles('#zipInput', `${dir}/${id}.zip`); await page.waitForTimeout(300); await page.click('#runBtn');
  const t0 = Date.now(); let ok = true;
  try { await page.waitForFunction(() => window.__A && window.__A.plan !== undefined, null, { timeout: 240000 }); } catch { ok = false; }
  if (!ok) { console.log(id, 'ÉCHEC', erreurs.slice(0, 3)); await ctx.close(); continue; }
  await page.waitForTimeout(800);
  const A = await page.evaluate(() => {
    const A = window.__A; const pick = (o, ks) => Object.fromEntries(ks.filter((k) => o && o[k] !== undefined).map((k) => [k, o[k]]));
    const base = pick(A, ['vdot', 'vdotWindow', 'eq', 'paces', 'paceSrc', 'zoneBpm', 'zonePace', 'hrMax', 'hrMaxObs', 'hrMaxPred', 'hrMaxSrc', 'hrRest', 'ctl', 'atl', 'tsb', 'acwr', 'monotony', 'strain', 'km4w', 'km12w', 'wkMax12m', 'wkAvgBest8', 'long8w', 'long25_12w', 'slope', 'cs', 'dprime', 'csLow', 'efNow', 'efYr', 'z4w', 'z12w', 'bf', 'bfTarget', 'wIdeal', 'km12m']);
    base.nRuns = A.runs.length; base.streamed = A.streamed; base.today = A.today; base.vdotRun = A.vdotRun ? { ...pick(A.vdotRun, ['v', 'date', 'perf']) } : null;
    base.records = A.records; base.lv = { vPb: A.lv && A.lv.vPb, pbs: A.lv && Object.fromEntries(Object.entries(A.lv.pbs).map(([k, x]) => [k, { t: x.t, date: x.date, vd: x.vd, name: x.name }])) };
    base.proj = A.proj; base.pb = A.pb; base.lab = A.lab ? pick(A.lab, ['nextMax', 'decNow', 'tsbBest', 'heat', 'exp', 'spikeCats', 'cadEasy']) : null;
    base.levers = (A._levers || []).map((l) => ({ t: l.t, a: l.a && l.a[0] }));
    base.months = (A.months || []).map((m) => ({ t: m.t, km: Math.round(m.km), vd: m.vd && Math.round(m.vd * 10) / 10, n: m.n }));
    const P = A.plan; base.plan = P ? { nRuns: P.nRuns, mains: P.mains.map((g) => ({ t: g.t, dist: g.dist, goalT: g.goalT, status: g.status, tReal: g.tReal, tAmb: g.tAmb, tPru: g.tPru, pb: g.pb && g.pb.t })), W: P.W.map((w) => ({ t: w.t, phase: w.phase, deload: !!w.deload, total: Math.round(w.total * 10) / 10, km: w.km, days: w.days.map((d) => ({ k: d.k, title: d.title, det: d.det, km: d.km, z: d.z, piste: !!d.piste })) })), bilanLog: P.bilanLog } : null;
    base.plan && (base.plan.paces = P.W[0].pc);
    return base;
  });
  fs.writeFileSync(`${out}/${id}.json`, JSON.stringify({ A, verite: v, erreurs, secondes: Math.round((Date.now() - t0) / 1000) }, null, 1));
  console.log(id, 'ok', Math.round((Date.now() - t0) / 1000) + ' s', 'VDOT', A.vdot && A.vdot.toFixed(1), 'semaines', A.plan ? A.plan.W.length : '-', erreurs.length ? 'ERREURS ' + erreurs.slice(0, 2) : '');
  await ctx.close();
}
await b.close();
