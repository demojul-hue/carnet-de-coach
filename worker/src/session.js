// Comptes sans mot de passe : la connexion de la montre crée l'accès.
//
// Pourquoi un « lien » plutôt qu'un cookie : sur iPhone, une appli installée ouvre la page d'autorisation
// COROS dans une fenêtre à part, qui ne partage pas ses cookies avec l'appli. L'appli crée donc un lien
// secret avant de partir, la page de retour COROS y dépose le jeton de session, et l'appli le récupère
// en revenant (POST /session/claim). Seule l'appli qui a créé le lien le connaît.
//
// Données de chaque personne : clés KV préfixées « u:<id>: ». Les connecteurs Garmin et COROS reçoivent
// un env dont le KV est préfixé : ils n'ont pas besoin de savoir qu'il y a plusieurs personnes.
import { HttpError, kvGet, kvPut, kvDel, rand, sha256b64url, safeEqual } from './util.js';

const SESSION_TTL = 400 * 86400; // ~13 mois, prolongé à chaque utilisation
const LINK_TTL = 15 * 60;
export const LINK_RE = /^[A-Za-z0-9_-]{20,64}$/;

export function prefixedKV(kv, prefix) {
  return {
    get: (k, t) => kv.get(prefix + k, t),
    put: (k, v, o) => kv.put(prefix + k, v, o),
    delete: (k) => kv.delete(prefix + k),
  };
}

/** Environnement d'une personne : son espace KV et sa clé Garmin. */
export async function userEnv(env, uid) {
  const ue = { ...env, KV: prefixedKV(env.KV, `u:${uid}:`) };
  ue.GARMIN_API_KEY = (await kvGet(ue, 'garmin_key')) || '';
  ue.NOLIO_KEY = (await kvGet(ue, 'nolio_key')) || '';
  return ue;
}

const bearer = (request) => (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();

/**
 * Identifie l'appelant :
 *  - code d'accès APP_TOKEN (mode « propriétaire », clés dans les secrets Cloudflare) ;
 *  - jeton de session obtenu en connectant une montre.
 */
export async function identify(request, env) {
  const tok = bearer(request);
  if (!tok) return null;
  if (env.APP_TOKEN && env.APP_TOKEN.length >= 12 && safeEqual(tok, env.APP_TOKEN)) return { uid: 'owner', owner: true, env: { ...env, NOLIO_KEY: env.NOLIO_API_KEY || (env.KV ? (await kvGet(env, 'nolio_key')) || '' : '') } };
  if (!env.KV || tok.length < 30) return null;
  const key = 'sess:' + (await sha256b64url(tok));
  const s = await kvGet(env, key);
  if (!s || !s.uid) return null;
  if (!s.seen || Date.now() - s.seen > 7 * 86400e3) await kvPut(env, key, { ...s, seen: Date.now() }, SESSION_TTL);
  return { uid: s.uid, owner: false, env: await userEnv(env, s.uid), token: tok };
}

export async function createSession(env, uid) {
  const token = rand(32);
  await kvPut(env, 'sess:' + (await sha256b64url(token)), { uid, at: Date.now(), seen: Date.now() }, SESSION_TTL);
  return token;
}
export async function deleteSession(env, token) { if (token) await kvDel(env, 'sess:' + (await sha256b64url(token))); }
export const newUid = () => rand(12);

/* ---------- liens de connexion */
export async function createLink(env, uid) {
  const id = rand(24);
  await kvPut(env, 'link:' + id, { uid: uid || null, done: false }, LINK_TTL);
  return id;
}
export async function getLink(env, id) {
  if (!LINK_RE.test(String(id || ''))) return null;
  return kvGet(env, 'link:' + id);
}
/** Appelé au retour de COROS : attribue un compte au lien et y dépose un jeton de session. */
export async function completeLink(env, id, uid) {
  const l = await getLink(env, id); if (!l) throw new HttpError(400, 'Lien de connexion expiré : relance la connexion depuis l’appli.');
  const token = await createSession(env, uid);
  await kvPut(env, 'link:' + id, { ...l, uid, done: true, token }, LINK_TTL);
  return token;
}
/** Appelé par l'appli : récupère le jeton une seule fois. */
export async function claimLink(env, id) {
  const l = await getLink(env, id);
  if (!l) return { status: 'expired' };
  if (!l.done) return { status: 'pending' };
  await kvDel(env, 'link:' + id);
  return { status: 'ok', token: l.token };
}
