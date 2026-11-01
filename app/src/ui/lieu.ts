// Reprise (pause, douleur) et voyage (altitude, décalage horaire) : état gardé sur le téléphone, appliqué au plan par
// objectifs.ts (buildPlan), carte d'explication dans le plan et bandeau sur la page Aujourd'hui.
// Altitude : position récente (départ de la dernière sortie de la montre, ou position du téléphone si elle est déjà
// autorisée), arrondie à 0,1°, envoyée à Open-Meteo qui renvoie l'altitude du terrain. Rien n'est envoyé au serveur Tempo.
import { cite } from '../core/sources';
import { DAY, HOOKS, esc, store } from '../core/util';
import { etatReprise, type Douleur, type Etat } from '../core/reprise';
import { resumeLieu, type Lieu } from '../core/altitude';

const K_DOUL = 'coach-douleur', K_LIEU = 'coach-lieu', K_TZ = 'coach-tz', K_TZS = 'coach-tzshift';
type A = { today: number; runs: { date: number; pos?: [number, number] | null }[]; other?: { date: number; pos?: [number, number] | null }[]; plan?: { reprise?: Etat; lieu?: Lieu } | null };

export const douleur = (): Douleur | null => { const d = store.get(K_DOUL) as Douleur | null; return d && typeof d.niveau === 'number' && /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d : null; };
export function lieu(): Lieu {
  const l = (store.get(K_LIEU) as { alt?: number; depuis?: number; manuel?: boolean } | null) || {};
  const tz = store.get(K_TZS) as { h: number; depuis: number } | null;
  return { alt: Number.isFinite(l.alt) ? l.alt! : null, depuis: Number.isFinite(l.depuis) ? l.depuis! : null, tz: tz && Number.isFinite(tz.h) ? tz : null };
}
export function etat(A: A): Etat {
  const dates = [...A.runs.map((r) => r.date), ...(A.other || []).map((o) => o.date)];
  return etatReprise(dates, A.today, douleur());
}
const refresh = () => { try { (window as unknown as { __refreshPlan?: () => void }).__refreshPlan?.(); } catch (e) { console.error(e); } };

/* ---------------- décalage horaire : le fuseau du téléphone change de 3 h ou plus */
(function fuseau() {
  try {
    const off = -new Date().getTimezoneOffset(); const prev = store.get(K_TZ) as { off: number } | null;
    if (prev && Number.isFinite(prev.off) && Math.abs(off - prev.off) >= 180) store.set(K_TZS, { h: Math.round(((off - prev.off) / 60) * 4) / 4, depuis: Date.now() });
    if (!prev || prev.off !== off) store.set(K_TZ, { off });
  } catch { /* stockage indisponible */ }
})();

/* ---------------- altitude du lieu */
let enCours = false;
async function altitudeDe(p: [number, number]): Promise<number | null> {
  const r = await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${p[0].toFixed(1)}&longitude=${p[1].toFixed(1)}`);
  if (!r.ok) return null; const j = (await r.json()) as { elevation?: number[] }; const e = j.elevation?.[0];
  return Number.isFinite(e) ? Math.round(e!) : null;
}
async function positionAutorisee(): Promise<[number, number] | null> {
  try {
    const perm = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
    if (!perm || perm.state !== 'granted') return null;
    return await new Promise((ok) => navigator.geolocation.getCurrentPosition((p) => ok([p.coords.latitude, p.coords.longitude]), () => ok(null), { maximumAge: 6 * 3600e3, timeout: 10000 }));
  } catch { return null; }
}
/** Met à jour l'altitude : départ d'une sortie des 3 derniers jours, sinon position du téléphone déjà autorisée. */
export async function majLieu(A: A, demander = false): Promise<boolean> {
  if (enCours || !navigator.onLine) return false; enCours = true;
  try {
    const prev = (store.get(K_LIEU) as { alt?: number; depuis?: number; at?: number; manuel?: boolean } | null) || {};
    if (prev.manuel && !demander) return false;
    if (!demander && prev.at && Date.now() - prev.at < 3 * 3600e3) return false;
    const recent = [...A.runs, ...(A.other || [])].filter((r) => r.pos && r.date > A.today - 3 * DAY).sort((a, b) => b.date - a.date)[0];
    let p: [number, number] | null = recent?.pos ?? null; let quand = recent?.date ?? Date.now();
    if (demander) { p = await new Promise((ok) => navigator.geolocation ? navigator.geolocation.getCurrentPosition((x) => ok([x.coords.latitude, x.coords.longitude]), () => ok(null), { maximumAge: 3600e3, timeout: 15000 }) : ok(null)); quand = Date.now(); }
    else { const q = await positionAutorisee(); if (q) { p = q; quand = Date.now(); } }
    if (!p) { store.set(K_LIEU, { ...prev, at: Date.now() }); return false; }
    const alt = await altitudeDe(p); if (alt == null) return false;
    const change = !Number.isFinite(prev.alt) || Math.abs(alt - prev.alt!) >= 400;
    store.set(K_LIEU, { alt, depuis: change ? quand : prev.depuis ?? quand, at: Date.now(), manuel: false });
    return change || alt !== prev.alt;
  } catch { return false; } finally { enCours = false; }
}

/* ---------------- cartes */
const ZONES = ['pied', 'cheville', 'tendon d’Achille', 'mollet', 'tibia', 'genou', 'cuisse', 'hanche', 'dos', 'autre'];
export function repriseCardHtml(P: { reprise?: Etat; lieu?: Lieu } | null, today: number): string {
  const e = P?.reprise; const d = douleur();
  const head = '<h3>Douleur, pause ou voyage</h3>';
  let corps = '';
  if (e?.mode === 'reprise') corps += `<p><span class="chip warn">reprise</span> <span>${`${Math.round(e.pause)} jours sans entraînement : semaine ${e.semaine + 1} sur ${e.semaines} de reprise, à ${Math.round(e.facteur * 100)} % du volume prévu et sans séance dure.`}</span> ${cite('mujika2000')}</p><p class="small muted"><span>Durées et pourcentages de reprise : règle de terrain.</span></p>`;
  if (d && (e?.mode === 'douleur' || e?.mode === 'arret')) corps += `<p><span class="chip ${d.niveau >= 5 ? 'bad' : 'warn'}">douleur</span> <b>${esc(d.zone)}</b> <span>${`à ${d.niveau} sur 10.`}</span> <span>${d.niveau >= 5 ? 'Plus de course pour l’instant : vélo ou natation faciles si ça ne fait pas mal. Si la douleur ne baisse pas en quelques jours, fais-toi examiner.' : 'Footings seulement, à 70 % du volume. Arrête si la douleur dépasse 3 sur 10 ou si tu boites le lendemain.'}</span> ${cite('silbernagel2007')}</p>`;
  if (d && e?.perimee) corps += `<p><span>Douleur signalée il y a plus de 4 semaines :</span> <b>${esc(d.zone)}</b> <span>Elle n’est plus prise en compte. Touche « C’est passé » ou « Ça a changé ».</span></p>`;
  const L = P?.lieu ? resumeLieu(P.lieu, today) : null;
  if (L) corps += `<p><span class="chip info">${L.titre === 'En altitude' ? 'altitude' : 'voyage'}</span> ${L.texte.map((t) => `<span>${esc(t)}</span>`).join(' ')} ${cite('wehrlin2006', 'bartsch2008', 'waterhouse2007')}</p>`;
  const form = `<div class="dl-form" hidden><label><span class="small muted">Où ?</span><select data-dl-zone>${ZONES.map((z) => `<option value="${esc(z)}"${d?.zone === z ? ' selected' : ''}>${esc(z)}</option>`).join('')}</select></label>
    <label><span class="small muted">Intensité : <b data-dl-val>${d?.niveau ?? 3}</b> sur 10</span><input type="range" min="1" max="10" step="1" value="${d?.niveau ?? 3}" data-dl-niv></label>
    <p class="small muted"><span>1 à 4 : gêne, la course reste possible en facile. 5 et plus : douleur qui change ta foulée, on arrête la course.</span></p>
    <button type="button" class="btn" data-dl-save>Enregistrer</button></div>`;
  const alt = (store.get(K_LIEU) as { alt?: number; manuel?: boolean } | null) || {};
  const outils = `<div class="dl-act">${d ? '<button type="button" class="btn ghost" data-dl-fin>C’est passé</button><button type="button" class="btn ghost" data-dl-open>Ça a changé</button>' : '<button type="button" class="btn ghost" data-dl-open>Signaler une douleur</button>'}<button type="button" class="btn ghost" data-lieu-pos>Mettre à jour mon altitude</button></div>
    <details class="small"><summary>Altitude à la main</summary><div class="dl-alt"><label><span class="small muted">Altitude (m)</span><input type="number" inputmode="numeric" min="0" max="6000" value="${Number.isFinite(alt.alt) ? alt.alt : ''}" data-lieu-alt></label><button type="button" class="btn ghost" data-lieu-save>Enregistrer</button></div></details>`;
  return `<div class="card dlcard" id="dlCard">${head}${corps || '<p class="small muted"><span>Rien à signaler : le plan suit son cours.</span> <span>Une douleur, une pause de deux semaines ou un séjour en altitude adaptent le plan tout seuls.</span></p>'}${form}${outils}</div>`;
}
/** Bandeau de la page Aujourd'hui (seulement s'il y a quelque chose). */
export function bandeauHtml(P: { reprise?: Etat; lieu?: Lieu } | null, today: number): string {
  const e = P?.reprise; const L = P?.lieu ? resumeLieu(P.lieu, today) : null; const out: string[] = [];
  if (e?.mode === 'reprise') out.push(`<span>${`Reprise : semaine ${e.semaine + 1} sur ${e.semaines}, ${Math.round(e.facteur * 100)} % du volume, sans séance dure.`}</span>`);
  if (e?.mode === 'douleur' || e?.mode === 'arret') out.push(`<span>${e.mode === 'arret' ? 'Douleur signalée : pas de course pour l’instant.' : 'Douleur signalée : footings seulement.'}</span>`);
  if (L) out.push(`<span>${esc(L.texte[0])}</span>`);
  return out.length ? `<div class="card dlband" data-gotab="plan">${out.join(' ')} <button type="button" class="ac-link" data-gotab="plan">Voir le plan</button></div>` : '';
}

document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement; const card = t.closest('#dlCard'); if (!card) return;
  if (t.closest('[data-dl-open]')) { const f = card.querySelector('.dl-form') as HTMLElement; f.hidden = !f.hidden; }
  if (t.closest('[data-dl-fin]')) { store.set(K_DOUL, null); refresh(); }
  if (t.closest('[data-dl-save]')) {
    const zone = (card.querySelector('[data-dl-zone]') as HTMLSelectElement).value; const niveau = +(card.querySelector('[data-dl-niv]') as HTMLInputElement).value;
    store.set(K_DOUL, { date: new Date().toISOString().slice(0, 10), zone, niveau }); refresh();
  }
  if (t.closest('[data-lieu-save]')) { const v = +(card.querySelector('[data-lieu-alt]') as HTMLInputElement).value; const prev = (store.get(K_LIEU) as { alt?: number; depuis?: number } | null) || {};
    if (Number.isFinite(v) && v >= 0 && v <= 6000) { store.set(K_LIEU, { alt: Math.round(v), depuis: Number.isFinite(prev.alt) && Math.abs(prev.alt! - v) < 400 ? prev.depuis : Date.now(), at: Date.now(), manuel: true }); refresh(); } }
  if (t.closest('[data-lieu-pos]')) { const b = t.closest('[data-lieu-pos]') as HTMLButtonElement; b.disabled = true; const A = (window as unknown as { __A?: A }).__A;
    if (A) majLieu(A, true).then(() => { b.disabled = false; refresh(); }); }
});
document.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.matches?.('#dlCard [data-dl-niv]')) { const v = t.closest('#dlCard')!.querySelector('[data-dl-val]'); if (v) v.textContent = t.value; } });
// à chaque calcul : altitude mise à jour en arrière-plan (au plus toutes les 3 h), plan recalculé si elle change
(HOOKS.render as Array<(A: never) => void>).push((A: never) => { majLieu(A as A).then((ch) => { if (ch) refresh(); }); });
