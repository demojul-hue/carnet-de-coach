// Comptes, amis et groupes : appels au serveur et types partagés par les écrans Svelte.
import { startAuthentication, startRegistration, browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { store } from '../../core/util';
import { newRecoveryCode, proofOf, rekey, pullHealth } from '../health';
import { authH, hasAccess, refreshStatus, runSync, srvBase, syncCfg, updateSyncUi } from '../sync';

export type FriendStatus = 'ami' | 'demandé' | 'te demande' | null;
export interface Card { id: string; name: string; photo: string | null; status?: FriendStatus }
export interface Account { username: string; passkeys: number; created: number }
export interface TeamRef { id: string; name: string; members: number; owner: boolean }
export interface Invite { id: string; name: string; members: number; from: string }
export interface Me { id: string; account: Account | null; profile: { name: string; photo: string | null }; teams: TeamRef[]; invites: Invite[]; score: { at: number } | null }
export interface Friends { friends: Card[]; incoming: Card[]; outgoing: Card[] }
export interface Prog { start: number; end: number; pct: number; eligible: boolean; nStart: number; nEnd: number }
export interface Month { key: string; km: number; days: number; longest: number; n: number }
export interface Member { id: string; me: boolean; name: string; photo: string | null; rolling: Prog | null; season: Prog | null; at: number | null; runs: number; month: Month | null; prevMonth: Month | null }
export interface Archive { frozen: number; podium: { rank: number; id: string; name: string; photo: string | null; pct: number }[] }
export interface Board {
  id: string; name: string; owner: boolean; members: Member[]; year: number; invited: { id: string; name: string }[]; month: string; prevMonth: string;
  order: Record<'rolling' | 'season' | 'km' | 'days' | 'longest' | 'kmPrev' | 'daysPrev' | 'longestPrev', string[]>; archives: Record<string, Archive>;
}

export class ApiError extends Error { constructor(message: string, public status: number) { super(message); } }

export async function api<T = any>(path: string, opts: RequestInit = {}): Promise<T> {
  const base = srvBase(); if (!base) throw new ApiError('Ouvre l’appli depuis l’adresse de ton serveur.', 0);
  let r: Response;
  try { r = await fetch(base + path, { ...opts, headers: authH(opts.body ? { 'Content-Type': 'application/json' } : {}), cache: 'no-store' }); }
  catch { throw new ApiError('Serveur injoignable : vérifie ta connexion internet.', 0); }
  if (!r.ok) throw new ApiError((await r.text().catch(() => '')) || `erreur ${r.status}`, r.status);
  return r.json() as Promise<T>;
}
export const post = <T = any>(path: string, body?: unknown) => api<T>(path, { method: 'POST', body: JSON.stringify(body || {}) });

/** Session reçue du serveur (création de compte, connexion, code de secours) : elle remplace celle du téléphone. */
function useToken(token: string) {
  const c = syncCfg(); const had = c.token; c.token = token; if (!c.url) c.url = srvBase(); store.set('coach-sync', c);
  refreshStatus(); updateSyncUi(); window.dispatchEvent(new Event('carnet-session')); if (had !== token) runSync(true);
}

export const passkeysOk = () => typeof window !== 'undefined' && window.isSecureContext && browserSupportsWebAuthn();
/** Message lisible pour une passkey annulée ou refusée par le téléphone. */
export function errText(e: unknown): string {
  const err = e as { name?: string; message?: string; code?: string };
  if (err && (err.name === 'NotAllowedError' || err.code === 'ERROR_CEREMONY_ABORTED')) return 'Opération annulée, ou délai dépassé.';
  if (err && err.name === 'InvalidStateError') return 'Ce téléphone a déjà une passkey pour ce compte.';
  return (err && err.message) || String(e);
}

export interface Created { username: string; recovery?: string }
/** Crée le compte (ou ajoute une passkey au compte de ce téléphone). À la création, le code de secours est créé ici,
 *  sur le téléphone : le serveur n'en reçoit que l'empreinte. */
export async function createAccount(username?: string): Promise<Created> {
  const o = await post<{ options: any; flow: string; fresh?: boolean }>('/account/register/options', { username });
  const response = await startRegistration({ optionsJSON: o.options });
  const code = username ? newRecoveryCode() : null;
  const r = await post<Created & { token?: string; recoverySet?: boolean }>('/account/register/verify', { flow: o.flow, response, ...(code ? { recovery: await proofOf(code) } : {}) });
  if (r.token) useToken(r.token);
  if (r.recoverySet && code) { await rekey(code).catch(() => {}); return { username: r.username, recovery: code }; }
  return r;
}
export async function loginPasskey(): Promise<string> {
  const o = await post<{ options: any; flow: string }>('/account/login/options');
  const response = await startAuthentication({ optionsJSON: o.options });
  const r = await post<{ token: string; username: string }>('/account/login/verify', { flow: o.flow, response });
  useToken(r.token); return r.username;
}
/** Récupère le compte avec le code de secours : un nouveau code est créé ici, et le bilan de santé suit. */
export async function recoverAccount(code: string): Promise<{ username: string; recovery: string }> {
  const next = newRecoveryCode(); const nextProof = await proofOf(next);
  let r: { token: string; username: string; recovery?: string };
  try { r = await post('/account/recover', { proof: await proofOf(code), next: nextProof }); }
  catch (e) { if ((e as ApiError).status !== 404) throw e; r = await post('/account/recover', { code, next: nextProof }); } // code créé par l'ancien serveur
  useToken(r.token);
  await pullHealth(code).catch(() => 'offline'); await rekey(next).catch(() => {});
  return { username: r.username, recovery: next };
}
/** Compte sans code de secours créé par le téléphone (comptes d'avant) : on en crée un, et le bilan suit. */
export async function renewRecovery(): Promise<string> {
  const code = newRecoveryCode(); await post('/account/recovery', { proof: await proofOf(code) }); await rekey(code); return code;
}
export { hasAccess };

/** Photo recadrée en carré et réduite sur le téléphone avant l'envoi (≈ 10 Ko). */
export async function squarePhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const s = Math.min(img.naturalWidth, img.naturalHeight); const c = document.createElement('canvas'); c.width = c.height = 192;
    c.getContext('2d')!.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 192, 192);
    for (const q of [0.82, 0.7, 0.55]) { const d = c.toDataURL('image/jpeg', q); if (d.length < 85000) return d; }
    throw new Error('Photo trop lourde.');
  } finally { URL.revokeObjectURL(url); }
}
export const initials = (n: string) => String(n || '?').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

/** Confirmation sans boîte de dialogue bloquante : deuxième appui dans les 4 secondes. */
export function twoTap() { let at = 0, key = ''; return (k: string) => { if (key === k && Date.now() - at < 4000) { at = 0; key = ''; return true; } key = k; at = Date.now(); return false; }; }
