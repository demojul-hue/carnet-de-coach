// Version débutant : la voix de la séance, le signal sonore, la vibration et l'écran gardé allumé.
import { LANGUE } from './textes.ts';

let ctx: AudioContext | null = null;
/** À appeler depuis un geste (toucher) : sans cela, l'iPhone refuse le son. */
export function preparer() { try { ctx ??= new AudioContext(); void ctx.resume(); } catch { /* pas de son : l'écran et la vibration restent */ } }
export function bip(n = 1) {
  if (!ctx) return;
  try { for (let k = 0; k < n; k++) { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + k * 0.28; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.22); } } catch { /* */ }
}
export const vibrer = (m: number | number[]) => { try { navigator.vibrate?.(m); } catch { /* */ } };
export const voixDispo = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
export function dire(txt: string) {
  if (!voixDispo()) return;
  try {
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = LANGUE === 'en' ? 'en-GB' : 'fr-FR';
    const v = speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith(LANGUE)); if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch { /* */ }
}
export const taire = () => { try { speechSynthesis.cancel(); } catch { /* */ } };

let verrou: { release(): Promise<void> } | null = null;
/** Garde l'écran allumé ; faux si le téléphone ne le permet pas (la personne doit alors le régler elle-même). */
export async function ecranAllume(): Promise<boolean> {
  try { verrou = await (navigator as unknown as { wakeLock: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock.request('screen'); return true; } catch { return false; }
}
export function ecranLibre() { void verrou?.release().catch(() => {}); verrou = null; }
