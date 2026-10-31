// Bilan de santé chiffré sur le téléphone, gardé avec le compte sur le serveur.
//
// Clé du bilan (AES-GCM 256) : créée sur le téléphone, gardée sur le téléphone. Pour la retrouver sur un autre
// téléphone, elle est aussi « emballée » avec le code de secours (PBKDF2-SHA-256, 310 000 tours) : le serveur garde
// ce paquet et le bilan chiffré, mais jamais la clé ni le code. Seule l'empreinte SHA-256 du code lui est envoyée,
// pour vérifier une récupération de compte : elle ne permet pas de retrouver la clé (sel et dérivation différents).
import { store } from '../core/util';
import { getAnswers, saveAnswers, onBilanChange } from '../ui/bilan';
import { api, post } from './social/api';
import { hasAccess } from './sync';

const enc = new TextEncoder(), dec = new TextDecoder();
const b64u = (b: ArrayBuffer | Uint8Array) => { const u = b instanceof Uint8Array ? b : new Uint8Array(b); let s = ''; u.forEach((x) => { s += String.fromCharCode(x); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
const rnd = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const KEY = 'coach-hk';        // clé du bilan, sur ce téléphone seulement
const PENDING = 'coach-hk-wrap'; // code de secours dont l'emballage n'est pas encore envoyé

/* ---------- code de secours */
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans 0/O ni 1/I
/** Nouveau code de secours : 20 caractères (100 bits), en 5 groupes de 4. */
export function newRecoveryCode() { const r = rnd(20); return Array.from(r, (x) => ALPHA[x % 32]).join('').replace(/(.{4})(?=.)/g, '$1-'); }
export const normCode = (c: string) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
/** Empreinte envoyée au serveur (preuve), jamais le code. */
export async function proofOf(code: string) { return b64u(await crypto.subtle.digest('SHA-256', enc.encode(normCode(code)))); }

/* ---------- clé du bilan */
async function dataKey(create = true): Promise<Uint8Array | null> {
  const k = store.get(KEY) as string | null; if (k) return unb64u(k);
  if (!create) return null; const raw = rnd(32); store.set(KEY, b64u(raw)); return raw;
}
async function aes(raw: Uint8Array) { return crypto.subtle.importKey('raw', raw as BufferSource, 'AES-GCM', false, ['encrypt', 'decrypt']); }
async function kek(code: string, salt: Uint8Array, it: number) {
  const base = await crypto.subtle.importKey('raw', enc.encode(normCode(code)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: it }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export interface Wrap { salt: string; iv: string; ct: string; it: number }
async function wrapWith(code: string, raw: Uint8Array): Promise<Wrap> {
  const salt = rnd(16), iv = rnd(12), it = 310000;
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, await kek(code, salt, it), raw as BufferSource);
  return { salt: b64u(salt), iv: b64u(iv), ct: b64u(ct), it };
}
async function unwrap(code: string, w: Wrap): Promise<Uint8Array> {
  const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(w.iv) as BufferSource }, await kek(code, unb64u(w.salt), w.it || 310000), unb64u(w.ct) as BufferSource);
  return new Uint8Array(raw);
}
export interface Blob { v: 1; iv: string; ct: string; wrap: Wrap; at?: number }

/** Contenu synchronisé : le bilan et le profil du coureur. */
function payload() { return { anam: getAnswers(), profile: store.get('coach-profile') || null, checks: store.get('coach-checks') || [], nutri: store.get('coach-nutri') || null }; }
function restore(p: { anam?: Record<string, unknown>; profile?: Record<string, string> | null; checks?: unknown[]; nutri?: unknown }) {
  if (p.nutri) store.set('coach-nutri', p.nutri);
  if (p.profile) { store.set('coach-profile', p.profile); for (const [k, v] of Object.entries(p.profile)) { const el = document.getElementById(k) as HTMLInputElement | null; if (el && v != null && !el.value) el.value = String(v); } }
  if (p.checks) store.set('coach-checks', p.checks);
  if (p.anam) saveAnswers(p.anam, { silent: false });
}

let lastWrap: Wrap | null = null;
/** Chiffre et envoie le bilan. Le code de secours n'est nécessaire que pour (re)faire l'emballage de la clé. */
export async function pushHealth(code?: string): Promise<'ok' | 'need-code' | 'offline'> {
  if (!hasAccess()) return 'offline';
  const raw = await dataKey(true); if (!raw) return 'need-code';
  const pend = store.get(PENDING) as string | null; code = code || pend || undefined;
  let wrap = lastWrap;
  if (code) wrap = await wrapWith(code, raw);
  if (!wrap) { try { const cur = await api<Blob>('/me/health'); wrap = cur.wrap; } catch { return 'need-code'; } }
  const iv = rnd(12); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, await aes(raw), enc.encode(JSON.stringify(payload())) as BufferSource);
  try { await post('/me/health', { v: 1, iv: b64u(iv), ct: b64u(ct), wrap }); } catch (e) { console.warn('bilan : envoi impossible', e); return 'offline'; }
  lastWrap = wrap; if (pend) store.set(PENDING, null);
  return 'ok';
}
/** Récupère le bilan du serveur. Sans la clé sur ce téléphone, il faut le code de secours. */
export async function pullHealth(code?: string): Promise<'ok' | 'none' | 'need-code' | 'bad-code' | 'offline'> {
  let b: Blob; try { b = await api<Blob>('/me/health'); } catch (e) { return (e as { status?: number }).status === 404 ? 'none' : 'offline'; }
  let raw = await dataKey(false);
  if (!raw) { if (!code) return 'need-code'; try { raw = await unwrap(code, b.wrap); } catch { return 'bad-code'; } store.set(KEY, b64u(raw)); }
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(b.iv) as BufferSource }, await aes(raw), unb64u(b.ct) as BufferSource);
    lastWrap = b.wrap; restore(JSON.parse(dec.decode(pt))); return 'ok';
  } catch {
    if (!code) return 'need-code';
    try { raw = await unwrap(code, b.wrap); store.set(KEY, b64u(raw)); return pullHealth(); } catch { return 'bad-code'; }
  }
}
/** Nouveau code de secours : l'emballage de la clé suit (envoyé tout de suite, ou à la prochaine connexion). */
export async function rekey(code: string) { store.set(PENDING, code); await dataKey(true); lastWrap = null; return pushHealth(code); }
export const hasHealthKey = () => !!store.get(KEY);

// chaque modification du bilan part chiffrée vers le serveur (si le compte existe)
let t = 0;
onBilanChange(() => { clearTimeout(t); t = window.setTimeout(() => { if (hasAccess()) pushHealth().catch(() => {}); }, 800); });
