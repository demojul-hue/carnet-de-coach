// La voix de la séance guidée : synthèse vocale du téléphone (aucun serveur), dans la langue de l'appli.
// Chaque morceau de phrase est traduit (i18n) puis lu ; bips et vibrations pour le minuteur ; écran gardé allumé.
import { LANG, store } from '../../core/util';
import { trStr, i18nMask } from '../i18n';

const LANGS: Record<string, string> = { fr: 'fr-FR', en: 'en-GB', pt: 'pt-PT' };
export type Mode = 'complet' | 'essentiel' | 'bips';
let mode: Mode = 'complet';
export const setMode = (m: Mode) => { mode = m; if (m === 'bips') coupe(); };
export const voixDispo = () => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

let voix: SpeechSynthesisVoice | null = null;
function choisir() {
  if (!voixDispo()) return; const vs = speechSynthesis.getVoices(); const l = LANGS[LANG] || 'fr-FR';
  voix = vs.find((v) => v.lang === l && v.localService) || vs.find((v) => v.lang === l) || vs.find((v) => v.lang.slice(0, 2) === LANG) || null;
}
if (voixDispo()) { choisir(); speechSynthesis.addEventListener?.('voiceschanged', choisir); }

/** Texte lu, traduit morceau par morceau ; nombres à la virgule en français, au point ailleurs. */
export function texte(parts: string[]): string {
  return parts.filter(Boolean).map((p) => { let t = trStr(p).trim(); if (LANG !== 'fr') t = t.replace(/(\d),(\d)/g, '$1.$2'); return /[.!?:…]$/.test(t) ? t : t + '.'; }).join(' ');
}
const journal = () => ((window as unknown as { __voix?: string[] }).__voix ??= []); // ce qui a été dit (parcours e2e, écran)
export let derniere = '';

/** Dit les morceaux ; la promesse se résout à la fin de la phrase (ou au bout d'un délai si la voix ne répond pas). */
export function dire(parts: string[], o: { essentiel?: boolean; coupe?: boolean } = {}): Promise<void> {
  const t = texte(parts); derniere = t; const cles = ((window as unknown as { __voixCles?: Set<string> }).__voixCles ??= new Set()); for (const x of parts) if (/\p{L}/u.test(x)) cles.add(i18nMask(x.trim()).k); const j = journal(); j.push(t); if (j.length > 300) j.shift();
  if (mode === 'bips' || (mode === 'essentiel' && !o.essentiel) || !voixDispo()) return Promise.resolve();
  return new Promise((ok) => {
    let fini = false; const fin = () => { if (!fini) { fini = true; ok(); } };
    try {
      if (o.coupe) speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(t); u.lang = LANGS[LANG] || 'fr-FR'; if (voix) u.voice = voix; u.rate = 1.03;
      u.onend = fin; u.onerror = fin; speechSynthesis.speak(u);
    } catch { fin(); }
    setTimeout(fin, 1500 + t.length * 75);
  });
}
export function coupe() { try { if (voixDispo()) speechSynthesis.cancel(); } catch { /* rien */ } }

let ctx: AudioContext | null = null;
/** À appeler sur un appui (iOS ne laisse parler et sonner qu'après un geste). */
export function deverrouiller() {
  try { const A = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; ctx ??= new A(); void ctx.resume(); } catch { /* son indisponible */ }
  try { if (voixDispo()) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch { /* rien */ }
  choisir();
}
export function bip(f = 880, d = 0.14) {
  try { if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(0.22, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d); o.start(); o.stop(ctx.currentTime + d + 0.02); } catch { /* son indisponible */ }
}
export const vibre = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* pas de vibreur */ } };

let verrou: { release: () => Promise<void> } | null = null;
export async function eveil(on: boolean) {
  const wl = (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock;
  if (on && wl && !verrou) { try { verrou = await wl.request('screen'); } catch { /* refusé : l'écran peut s'éteindre */ } }
  if (!on && verrou) { await verrou.release().catch(() => {}); verrou = null; }
}

// Réglages de la voix pendant une séance guidée (gardés sur le téléphone ; clé reprise de l'ancienne muscu pour ne rien perdre).
export interface Reglages { voix: Mode; compter: boolean }
const KR = 'coach-muscu-voix';
export const lireReglages = (): Reglages => ({ voix: 'complet', compter: false, ...(store.get(KR) || {}) });
export const ecrireReglages = (r: Reglages) => store.set(KR, r);
