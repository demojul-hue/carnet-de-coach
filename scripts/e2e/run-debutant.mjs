// Version débutant, de bout en bout : entrée depuis la version de base, questions, séance guidée jouée en accéléré (horloge
// simulée), ressenti, douleur, santé, semaine refaite, long arrêt, fin du programme, retour à la version de base.
// E2E=debutant bash scripts/e2e/all.sh [dossier-captures]. Chaque écran est contrôlé : rien ne dépasse, textes ≥ 15 px, cibles ≥ 44 px,
// aucun mot de coureur hors de la page « Les mots des coureurs ».
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const APP = process.env.APP_URL || 'http://localhost:8787/';
const SHOTS = process.argv[2]; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let failed = 0; const errs = [];
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) { failed++; if (process.env.GITHUB_ACTIONS) console.log(`::error title=e2e débutant::${String(m).slice(0, 200)}`); } };
const b = await chromium.launch(); const LUNDI = new Date(2027, 0, 4, 9, 0, 0), DAY = 864e5;
const tel = async ({ locale = 'fr-FR', width = 360, height = 780, nuit = false, t = LUNDI } = {}) => {
  const ctx = await b.newContext({ viewport: { width, height }, locale, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce', colorScheme: nuit ? 'dark' : 'light' });
  // la voix : ce qui est dit est noté, rien n'est joué
  await ctx.addInitScript(() => { window.__dit = []; const s = { cancel() {}, speak(u) { window.__dit.push(u.text); }, getVoices: () => [] }; Object.defineProperty(window, 'speechSynthesis', { value: s, configurable: true }); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await p.clock.install({ time: t }); return p;
};
const vus = new Map();
const MOTS = /\b(VDOT|VMA|VO2|allures?|fractionn|seuil|footing|cardio\b|bpm|dénivelé|D\+|charge|min\/km|affûtage|endurance|spécifique|undefined|NaN|\[object)/i;
/** Contrôle l'écran affiché, et en garde une image. */
const voir = async (p, nom) => {
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/${nom}.png` }).catch(() => {});
  const r = await p.evaluate(() => {
    const A = document.querySelector('#app'), W = innerWidth, out = [], petits = [], cibles = [];
    for (const e of A.querySelectorAll('*')) { const q = e.getBoundingClientRect(); if (!q.width || e.closest('.sr')) continue; if (q.right > W + 1 || q.left < -1) out.push(e.className || e.tagName);
      if ([...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14.9) petits.push(e.textContent.slice(0, 20));
      if (e.matches('button,a.b1,input') && (q.height < 43 || q.width < 40)) cibles.push((e.textContent || e.id).slice(0, 20) + Math.round(q.width) + '×' + Math.round(q.height)); }
    return { out, petits, cibles, x: A.scrollWidth > A.clientWidth + 1, txt: A.innerText.replace(/\u00a0/g, ' '), haut: A.scrollHeight };
  });
  const mots = /mots/.test(nom) ? null : MOTS.exec(r.txt); const pb = [r.x || r.out.length ? 'dépasse : ' + r.out.slice(0, 3) : '', r.petits.length ? 'petit : ' + r.petits[0] : '', r.cibles.length ? 'cible : ' + r.cibles[0] : '', mots ? 'mot : ' + mots[0] : ''].filter(Boolean);
  vus.set(nom, { mots: r.txt.split(/\s+/).length, haut: r.haut }); if (pb.length) ok(false, `écran ${nom} : ${pb.join(' ; ')}`); return r.txt;
};
const clic = async (p, sel) => { await p.waitForSelector(sel, { state: 'attached', timeout: 15000 }); await p.evaluate((s) => document.querySelector(s).click(), sel); await p.clock.runFor(60); await p.waitForTimeout(60); };
const a = (x, v) => `[data-a="${x}"]${v != null ? `[data-v="${v}"]` : ''}`;
const h1 = (p) => p.evaluate(() => (document.querySelector('h1')?.innerText || '').replace(/\u00a0/g, ' '));
const etat = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('tempo-debutant')));
const va = async (p) => { await p.goto(APP + 'debutant'); await p.waitForSelector('h1'); await p.clock.runFor(300); };
const R = (x = {}) => ({ prenom: 'Nadia', but: '30min', niveau: 0, jours: [0, 2, 5], sante: [], accord: null, cree: +LUNDI, voix: true, ...x });
const E = (x = {}, r = {}) => ({ v: 1, R: R(r), F: [], refaites: [], ancre: { semaine: 0, n: 0 }, douleur: null, entretien: false, repris: null, ...x });
const F = (n, der, x = {}) => Array.from({ length: n }, (_, i) => ({ id: 'd-' + i, date: der - (n - 1 - i) * 2 * DAY, min: 32, long: 1 + Math.floor(i / 3), compte: true, ressenti: 'bien', ...x }));
const pose = async (p, e) => { await va(p); await p.evaluate((x) => localStorage.setItem('tempo-debutant', JSON.stringify(x)), e); await p.reload(); await p.waitForSelector('h1'); await p.clock.runFor(300); };

// 1. depuis la version de base, au premier lancement
let p = await tel();
await p.goto(APP); await p.clock.runFor(4000); await p.waitForSelector('[data-act="lang"][data-v="fr"]', { timeout: 60000 }); await p.evaluate(() => document.querySelector('[data-act="lang"][data-v="fr"]').click()); await p.clock.runFor(1000); await p.evaluate(() => document.querySelector('[data-act="next"]').click()); await p.clock.runFor(2000); await p.waitForSelector('.ob [data-debutant]', { timeout: 20000 });
if (SHOTS) await p.screenshot({ path: `${SHOTS}/00-base-premier-ecran.png` });
ok(await p.evaluate(() => { const q = document.querySelector('.ob [data-debutant]').getBoundingClientRect(); return q.bottom <= innerHeight && q.height >= 44; }), 'version de base : « Je n’ai jamais couru » visible dès le deuxième écran, sans défiler');
await p.evaluate(() => document.querySelector('.ob [data-debutant]').click()); await p.waitForURL(/debutant/); await p.waitForSelector('h1'); await p.clock.runFor(300);
await voir(p, '01-bienvenue'); await clic(p, a('q-suite'));
await voir(p, '02-prenom'); await p.fill('#q-prenom', 'Nadia'); await clic(p, a('q-suite'));
ok(await p.evaluate(() => document.querySelector('[data-a="q-suite"]').disabled), 'question sans réponse : on ne peut pas continuer');
await clic(p, a('niveau', 4)); ok(/version complète/.test(await voir(p, '03-niveau-trop-fort')), 'plus de 30 minutes : la version complète est proposée'); await clic(p, a('niveau', 0)); await voir(p, '03-niveau'); await clic(p, a('q-suite'));
await clic(p, a('but', '30min')); await voir(p, '04-but'); await clic(p, a('q-suite'));
await clic(p, a('jour7', 1)); ok(await p.evaluate(() => [...document.querySelectorAll('.j7 [aria-pressed="true"]')].map((x) => x.dataset.v).join() === '1,5'), 'jours : un jour voisin remplace l’autre, il reste toujours un repos');
await clic(p, a('jour7', 0)); await clic(p, a('jour7', 2)); await voir(p, '05-jours'); await clic(p, a('q-suite'));
await p.goBack(); await p.waitForTimeout(150); ok(/Quels jours/.test(await h1(p)), 'retour du téléphone : question précédente, réponses gardées'); await clic(p, a('q-suite'));
await clic(p, a('rien')); await voir(p, '06-sante'); await clic(p, a('q-suite'));
ok(/Nadia, ton programme/.test(await voir(p, '07-pret')), 'programme prêt en cinq questions'); await clic(p, a('q-suite'));
let t = await voir(p, '10-aujourdhui'); ok(/Cours 1 minute, marche 2 minutes/.test(t) && /8 fois/.test(t) && /32 minutes/.test(t), 'Aujourd’hui : la séance en une phrase');

// 2. séance guidée, jouée en entier
await clic(p, a('avant')); await voir(p, '11-avant'); await clic(p, a('go')); await p.clock.runFor(1000);
ok(/^Marche/.test(await h1(p)) && await p.evaluate(() => /Commence par marcher 5 minutes/.test(window.__dit.join())), 'séance : on commence par marcher, la voix le dit'); await voir(p, '12-seance-marche');
await p.clock.runFor(299e3); await p.clock.runFor(2000); ok(/^Cours/.test(await h1(p)) && await p.evaluate(() => { const d = window.__dit.join('|'); return /Dans dix secondes, tu cours/.test(d) && /Cours doucement, 1 minute\. Tu dois pouvoir parler/.test(d); }), 'séance : « dans dix secondes », puis « cours », à voix haute');
await voir(p, '13-seance-course');
await clic(p, a('g-pause')); const r0 = await p.evaluate(() => document.querySelector('.g-t').textContent); await p.clock.runFor(120e3); ok(await p.evaluate((x) => document.querySelector('.g-t').textContent === x, r0), `pause : le temps ne bouge plus (${r0})`); await voir(p, '14-pause'); await clic(p, a('g-pause'));
await p.reload(); await p.waitForSelector('.g'); await p.clock.runFor(500); ok(/^Cours/.test(await h1(p)), 'page rechargée en pleine séance : elle reprend au même endroit');
await p.goBack().catch(() => {}); await p.clock.runFor(300); await p.waitForTimeout(150); ok(/Tu t’arrêtes là/.test(await h1(p)), 'retour du téléphone pendant la séance : une question d’abord'); await voir(p, '15-arret'); await clic(p, a('g-non'));
await p.clock.fastForward(8 * 60e3); await p.clock.runFor(1000); const m = await p.evaluate(() => document.querySelectorAll('.g .bande .ok').length); ok(m >= 5, `téléphone endormi huit minutes : la séance est au bon endroit (${m} étapes passées)`);
for (let i = 0; i < 40 && await p.$('.g'); i++) await p.clock.runFor(60e3);
ok(/Bravo/.test(await h1(p)) && await p.evaluate(() => /C’est fini. Bravo/.test(window.__dit.join())), 'fin de séance : bravo, et la question « c’était comment ? »'); await voir(p, '16-effort');
await clic(p, a('effort', 'bien')); await voir(p, '17-mal'); await clic(p, a('mal', 'raide')); t = await voir(p, '18-fin-seance'); ok(/première séance est faite/.test(t) && /32 min dehors/.test(t) && /mercredi/.test(t), 'bilan : première séance faite, prochaine mercredi');
await clic(p, a('apres-ok')); t = await voir(p, '19-repos'); ok(/Repose-toi/.test(t) && /mercredi/i.test(t) && !/Je préfère la faire/.test(t), 'après la séance : repos, et pas de deuxième séance le même jour');
{ const e = await etat(p); ok(e.F.length === 1 && e.F[0].compte && e.F[0].long === 1 && e.F[0].min === 32, 'séance gardée sur le téléphone');
  const d = await p.evaluate(() => new Promise((r) => { const q = indexedDB.open('carnet-coach', 1); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('data'); g.onsuccess = () => r(g.result); }; })); ok(d?.manuel?.length === 1 && d.manuel[0].min === 32 && d.manuel[0].rpe === 3, 'séance recopiée dans les sorties de la version de base'); }
await clic(p, a('onglet', 'programme')); t = await voir(p, '20-programme'); ok(/Semaine 1 sur 10/.test(t) && /1 sur 3/.test(t), 'Programme : dix semaines, où j’en suis');
await clic(p, a('onglet', 'apprendre')); await voir(p, '21-apprendre');
for (const id of await p.evaluate(() => [...document.querySelectorAll('[data-a="article"]')].map((x) => x.dataset.id))) { await clic(p, `[data-a="article"][data-id="${id}"]`); await p.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; })); await voir(p, 'art-' + id); await p.goBack(); await p.waitForTimeout(120); }
for (const v of ['alerte', 'mots', 'appli', 'sources']) { await clic(p, a('page', v)); await voir(p, 'page-' + v); await p.goBack(); await p.waitForTimeout(120); }
ok(await p.evaluate(() => !!document.querySelector('[data-onglet="apprendre"]')), 'Apprendre : quinze réponses et quatre pages ouvertes, retour à la liste');
// réglages
await clic(p, a('page', 'reglages')); await voir(p, '30-reglages'); await clic(p, a('page', 'jours')); await clic(p, a('jour7', 0)); await voir(p, '31-jours'); await clic(p, a('jours-ok')); await p.waitForTimeout(150); ok((await etat(p)).R.jours.length === 2, 'jours changés');
await clic(p, a('page', 'avis')); await p.route('**/feedback', (r) => r.fulfill({ json: { ok: true, id: 'x', cle: 'y' } })); await p.fill('#av', 'Tout est clair'); await voir(p, '32-avis'); await clic(p, a('avis')); await p.waitForTimeout(300); ok(/Merci/.test(await voir(p, '33-merci')), 'avis envoyé'); await p.goBack(); await p.waitForTimeout(120);
{ const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }).catch(() => null), clic(p, a('exporter'))]); ok(!!dl && /^tempo-/.test(dl.suggestedFilename()), 'copie des données téléchargée'); }
for (const v of ['sante', 'complete', 'zero']) { await clic(p, a('page', v)); await voir(p, '34-' + v); await p.goBack(); await p.waitForTimeout(120); }
// retour à la version de base, puis de nouveau ici
await clic(p, a('page', 'complete')); await clic(p, a('complete')); await p.waitForFunction(() => location.pathname === '/'); await p.clock.runFor(4000); await p.waitForSelector('.ob', { timeout: 60000 });
ok(await p.evaluate(() => !localStorage.getItem('tempo-version') && !!localStorage.getItem('tempo-debutant')), 'version complète ouverte, programme débutant gardé');
await va(p); ok((await etat(p)).F.length === 1 && !/jamais couru/.test(await h1(p)), 'retour à la version débutant : rien de perdu'); await p.goto(APP); await p.waitForURL(/debutant/); ok(true, 'relance de l’appli : la version débutant s’ouvre toute seule');
await p.context().close();

// 3. les autres situations
p = await tel({ t: new Date(+LUNDI + 21 * DAY) });
await pose(p, E({ F: F(4, +LUNDI + 2 * DAY) })); t = await voir(p, '40-long-arret'); ok(/Content de te revoir/.test(t) && /semaine 1/.test(t), 'trois semaines d’arrêt : on propose de reprendre plus bas'); await clic(p, a('reculer')); ok(/Cours 1 minute/.test(await h1(p)), 'reprise acceptée : semaine 1, la question ne revient pas');
await pose(p, E({ F: F(4, +LUNDI + 16 * DAY) })); t = await voir(p, '41-retard'); ok(/Elle t’attendait/.test(t), 'séance en retard : elle attendait');
await clic(p, a('deja')); await clic(p, a('effort', 'dur')); await clic(p, a('mal', 'non')); t = await voir(p, '42-trop-dur'); ok(/On refait la semaine/.test(t), 'trop dur : refaire la semaine'); await clic(p, a('refaire-ok')); ok((await etat(p)).refaites.join() === '1' && /Repose-toi/.test(await h1(p)), 'semaine refaite ajoutée au programme');
await clic(p, a('onglet', 'programme')); await voir(p, '43-programme-refait'); await clic(p, a('refaire')); await voir(p, '44-refaire'); await p.goBack(); await p.waitForTimeout(100); await clic(p, a('page', 'journal')); await voir(p, '45-journal'); await clic(p, '[data-a="effacer"]'); ok((await etat(p)).F.length === 4, 'séance effacée du journal');
await pose(p, E({ F: F(2, +LUNDI + 19 * DAY) })); await clic(p, a('deja')); await clic(p, a('effort', 'bien')); await clic(p, a('mal', 'oui')); await voir(p, '46-mal'); await clic(p, a('apres-ok')); t = await voir(p, '47-douleur'); ok(/laisse passer la douleur/.test(t) && !/Commencer/.test(t), 'douleur précise : plus de séance'); await clic(p, a('plusmal')); ok(!/douleur/.test(await h1(p)), '« Je n’ai plus mal » : le programme reprend');
await pose(p, E({ F: F(2, +LUNDI + 12 * DAY), douleur: +LUNDI + 12 * DAY })); ok(/médecin ou à un kiné/.test(await voir(p, '48-douleur-longue')), 'douleur de plus d’une semaine : voir un professionnel');
await pose(p, E({}, { sante: ['poitrine'] })); t = await voir(p, '49-medecin'); ok(/Vois d’abord un médecin/.test(t) && !(await p.$(a('avant'))), 'douleur à la poitrine : aucune séance'); await clic(p, a('accord')); ok(!!(await p.$(a('avant'))), 'accord du médecin : le programme commence');
await pose(p, E({}, { sante: ['grossesse'] })); t = await voir(p, '50-marche'); ok(/Marche 30 minutes/.test(t), 'grossesse : marche seule'); await clic(p, a('avant')); await clic(p, a('go')); await p.clock.runFor(400e3); await clic(p, a('g-stop')); await clic(p, a('g-mal')); t = await voir(p, '51-alerte'); ok(/112/.test(t), '« Je ne me sens pas bien » : quand demander de l’aide'); await clic(p, a('apres-ok')); ok(/Vois d’abord un médecin/.test(await h1(p)), 'après un malaise : plus de séance avant un médecin');
await pose(p, E({ F: F(3, +LUNDI + 19 * DAY).slice(0, 1).map((f) => ({ ...f, date: +LUNDI + 19 * DAY })) })); await clic(p, a('avant')); await clic(p, a('go')); await p.clock.runFor(500e3); await clic(p, a('g-stop')); await clic(p, a('g-oui')); await clic(p, a('effort', 'dur')); await clic(p, a('mal', 'non')); t = await voir(p, '52-arretee'); { const e = await etat(p); ok(e.F.length === 2 && !e.F[1].compte && /Tu referas cette séance/.test(t), 'séance arrêtée tôt : gardée, et refaite la prochaine fois'); }
await pose(p, E({ F: F(30, +LUNDI + 19 * DAY, { long: 30 }) })); t = await voir(p, '53-fini'); ok(/Tu l’as fait/.test(t) && /1 minute/.test(t) && /30 minutes/.test(t), 'fin du programme'); await clic(p, a('onglet', 'programme')); await voir(p, '54-programme-fini'); await clic(p, a('onglet', 'jour')); await clic(p, a('entretien')); ok(/Cours 30 minutes/.test(await h1(p)), 'continuer après la fin : 30 minutes');
await p.context().close();

// 4. anglais, nuit, petit écran
p = await tel({ locale: 'en-GB', width: 320, height: 568, nuit: true }); await va(p); const FR = /[éèêàçù]|\b(séance|semaine|courir|marche|aujourd|jour|ton)\b/i, enFr = [];
const en = async (n) => { const x = await voir(p, 'en-' + n); const k = FR.exec(x.replace(/FR\s*EN/, '')); if (k && !/sources|art-|alerte/.test(n)) enFr.push(n + ':' + k[0]); };
await en('01'); await clic(p, a('q-suite')); await en('02'); await clic(p, a('q-suite')); await clic(p, a('niveau', 1)); await en('03'); await clic(p, a('q-suite')); await clic(p, a('but', '5k')); await en('04'); await clic(p, a('q-suite')); await en('05'); await clic(p, a('q-suite')); await clic(p, a('rien')); await en('06'); await clic(p, a('q-suite')); await en('07'); await clic(p, a('q-suite')); await en('10');
await clic(p, a('avant')); await en('11'); await clic(p, a('go')); await p.clock.runFor(302e3); await en('13'); ok(await p.evaluate(() => /Run gently/.test(window.__dit.join())), 'anglais : la voix parle anglais'); await clic(p, a('g-stop')); await en('15'); await clic(p, a('g-oui')); await en('16'); await clic(p, a('effort', 'facile')); await en('17'); await clic(p, a('mal', 'non')); await en('18'); await clic(p, a('apres-ok')); await en('19');
await clic(p, a('onglet', 'programme')); await en('20'); await clic(p, a('onglet', 'apprendre')); await en('21'); await clic(p, a('page', 'reglages')); await en('30'); ok(!enFr.length, `anglais : aucun écran en français (${enFr.join(', ')})`);
await clic(p, a('page', 'zero')); await clic(p, a('zero')); await p.waitForTimeout(200); ok(!(await etat(p)) && /Never run/.test(await h1(p)), 'tout recommencer : retour à la première question');
await p.context().close();

const jour = vus.get('10-aujourdhui'); console.log('mots par écran :', [...vus].filter(([k]) => /^\d/.test(k)).map(([k, v]) => `${k} ${v.mots}`).join(' · '));
ok(jour.haut <= 980, `Aujourd’hui : ${jour.haut} px pour un écran de 780, ${jour.mots} mots`);
ok(!errs.length, 'aucune erreur JavaScript' + (errs.length ? ' : ' + errs.slice(0, 3).join(' | ') : ''));
await b.close(); console.log(failed ? `\n${failed} contrôle(s) en échec` : '\nTout est vert.'); process.exit(failed ? 1 : 0);
