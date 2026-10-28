// Comptes : nom d'utilisateur unique + passkeys (WebAuthn), code de secours, amis.
//
// Un compte reprend l'espace de la personne déjà créé par la connexion de sa montre (session de l'appareil) :
// rien n'est perdu. Les passkeys se synchronisent entre appareils (trousseau iCloud, Gestionnaire Google) ; sur un
// autre écosystème, le navigateur propose la connexion par QR code avec le téléphone. Le code de secours, affiché
// une seule fois, permet de récupérer le compte et d'enregistrer une nouvelle passkey.
//
// Clés KV : acct:<uid> {username, created} · uname:<minuscules> → uid · cred:<id> {uid, publicKey, counter, transports}
//           creds:<uid> [ids] · recov:<empreinte> → uid · dir [{id, name}] · wa:<flux> défi en cours (5 min)
//           friends:<uid> [uids] · freq-in:<uid> [uids] · freq-out:<uid> [uids] · health:<uid> bilan de santé chiffré
//
// Code de secours : créé par le téléphone, jamais envoyé. Le serveur ne reçoit que son empreinte (preuve = SHA-256 du
// code) et garde l'empreinte de la preuve. Le même code chiffre, sur le téléphone, la clé du bilan de santé : le
// serveur stocke un bloc illisible pour lui (et pour l'administrateur). Les anciens comptes gardent le code créé par
// le serveur jusqu'à leur premier nouveau code.
import { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } from '@simplewebauthn/server';
import { HttpError, kvGet, kvPut, kvDel, rand, sha256b64url } from './util.js';
import { createSession, newUid } from './session.js';
import { getProfile, setProfile } from './teams.js';
export { dirSet };

const USER_RE = /^[a-z0-9][a-z0-9._-]{2,23}$/;
const enc = new TextEncoder();
const b64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));

export async function account(env, uid) { return uid ? kvGet(env, 'acct:' + uid) : null; }
function rp(request) { const u = new URL(request.url); return { rpID: u.hostname, origin: u.origin }; }
export function normUser(u) { return String(u || '').trim().toLowerCase(); }

async function dirSet(env, uid, name) {
  const d = (await kvGet(env, 'dir')) || []; const i = d.findIndex((x) => x.id === uid);
  if (i >= 0) d[i].name = name; else d.push({ id: uid, name });
  await kvPut(env, 'dir', d);
}
const PROOF_RE = /^[A-Za-z0-9_-]{43}$/;
/** Enregistre l'empreinte d'un code de secours créé par le téléphone (et oublie l'ancien). */
async function setRecoveryProof(env, uid, proof) {
  if (!PROOF_RE.test(String(proof || ''))) throw new HttpError(400, 'Code de secours invalide.');
  const old = await kvGet(env, 'recovh:' + uid); if (old) await kvDel(env, 'recov:' + old);
  const h = await sha256b64url(proof); await kvPut(env, 'recov:' + h, uid); await kvPut(env, 'recovh:' + uid, h);
}
export async function setRecovery(env, uid, proof) {
  if (!(await account(env, uid))) throw new HttpError(409, 'Crée d’abord ton compte.');
  await setRecoveryProof(env, uid, proof); return { ok: true };
}
async function newRecovery(env, uid, old) {
  if (old) await kvDel(env, 'recov:' + old);
  const code = Array.from({ length: 4 }, () => rand(4).replace(/[-_]/g, 'x').slice(0, 5).toUpperCase()).join('-');
  const h = await sha256b64url(code.replace(/-/g, ''));
  await kvPut(env, 'recov:' + h, uid); await kvPut(env, 'recovh:' + uid, h);
  return code;
}

/* ---------- création du compte (ou ajout d'une passkey à un compte existant) */
export async function registerOptions(env, request, who, body) {
  const { rpID } = rp(request);
  let uid = who && !who.owner ? who.uid : null; const acct = await account(env, uid);
  let username = acct ? acct.username : String(body.username || '').trim();
  if (!acct) {
    const low = normUser(username);
    if (!USER_RE.test(low)) throw new HttpError(400, 'Nom d’utilisateur : 3 à 24 caractères, lettres, chiffres, point, tiret ou soulignement.');
    const taken = await kvGet(env, 'uname:' + low);
    if (taken && taken !== uid) throw new HttpError(409, 'Ce nom d’utilisateur est déjà pris.');
    if (!uid) uid = newUid();
  }
  const existing = (await kvGet(env, 'creds:' + uid)) || [];
  const options = await generateRegistrationOptions({
    rpName: 'Carnet de coach', rpID, userName: username, userID: enc.encode(uid), attestationType: 'none',
    excludeCredentials: existing.map((id) => ({ id })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
  });
  const flow = rand(18);
  await kvPut(env, 'wa:' + flow, { kind: 'reg', uid, username, challenge: options.challenge, fresh: !acct, hadSession: !!(who && !who.owner) }, 300);
  return { options, flow };
}
export async function registerVerify(env, request, body) {
  const st = await kvGet(env, 'wa:' + String(body.flow || '')); if (!st || st.kind !== 'reg') throw new HttpError(400, 'Demande expirée : recommence.');
  await kvDel(env, 'wa:' + body.flow);
  const { rpID, origin } = rp(request);
  let v; try { v = await verifyRegistrationResponse({ response: body.response, expectedChallenge: st.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: false }); }
  catch (e) { throw new HttpError(400, 'Passkey refusée : ' + e.message); }
  if (!v.verified) throw new HttpError(400, 'Passkey refusée.');
  const c = v.registrationInfo.credential;
  if (st.fresh) { // le nom a pu être pris entre-temps
    const low = normUser(st.username); const taken = await kvGet(env, 'uname:' + low);
    if (taken && taken !== st.uid) throw new HttpError(409, 'Ce nom d’utilisateur est déjà pris.');
    await kvPut(env, 'uname:' + low, st.uid);
    await kvPut(env, 'acct:' + st.uid, { username: st.username, created: Date.now() });
    await setProfile(env, st.uid, { name: st.username });
    await dirSet(env, st.uid, st.username);
  }
  await kvPut(env, 'cred:' + c.id, { uid: st.uid, publicKey: b64u(c.publicKey), counter: c.counter, transports: c.transports || [] });
  await kvPut(env, 'creds:' + st.uid, [...((await kvGet(env, 'creds:' + st.uid)) || []), c.id]);
  const out = { ok: true, username: st.username };
  if (st.fresh) { if (body.recovery) { await setRecoveryProof(env, st.uid, body.recovery); out.recoverySet = true; } else out.recovery = await newRecovery(env, st.uid); }
  if (!st.hadSession) out.token = await createSession(env, st.uid);
  return out;
}

/* ---------- connexion */
export async function loginOptions(env, request) {
  const { rpID } = rp(request);
  const options = await generateAuthenticationOptions({ rpID, userVerification: 'preferred' });
  const flow = rand(18); await kvPut(env, 'wa:' + flow, { kind: 'auth', challenge: options.challenge }, 300);
  return { options, flow };
}
export async function loginVerify(env, request, body) {
  const st = await kvGet(env, 'wa:' + String(body.flow || '')); if (!st || st.kind !== 'auth') throw new HttpError(400, 'Demande expirée : recommence.');
  await kvDel(env, 'wa:' + body.flow);
  const cred = await kvGet(env, 'cred:' + String((body.response || {}).id || ''));
  if (!cred) throw new HttpError(404, 'Passkey inconnue : ce compte n’existe plus, ou la passkey a été créée sur un autre serveur.');
  const { rpID, origin } = rp(request);
  let v; try { v = await verifyAuthenticationResponse({ response: body.response, expectedChallenge: st.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: false,
    credential: { id: body.response.id, publicKey: unb64u(cred.publicKey), counter: cred.counter, transports: cred.transports } }); }
  catch (e) { throw new HttpError(401, 'Connexion refusée : ' + e.message); }
  if (!v.verified) throw new HttpError(401, 'Connexion refusée.');
  await kvPut(env, 'cred:' + body.response.id, { ...cred, counter: v.authenticationInfo.newCounter });
  const acct = await account(env, cred.uid);
  return { token: await createSession(env, cred.uid), username: acct && acct.username };
}
export async function recover(env, body) {
  body = body || {};
  // nouveau format : le téléphone envoie la preuve (empreinte du code) et l'empreinte du code suivant
  if (body.proof) {
    const uid = await kvGet(env, 'recov:' + (await sha256b64url(String(body.proof))));
    if (!uid) throw new HttpError(404, 'Code de secours inconnu.');
    const acct = await account(env, uid);
    if (body.next) await setRecoveryProof(env, uid, body.next); else await kvDel(env, 'recov:' + (await sha256b64url(String(body.proof))));
    return { token: await createSession(env, uid), username: acct && acct.username, rotated: !!body.next };
  }
  const h = await sha256b64url(String(body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
  const uid = await kvGet(env, 'recov:' + h); if (!uid) throw new HttpError(404, 'Code de secours inconnu.');
  const acct = await account(env, uid);
  if (body.next) { await setRecoveryProof(env, uid, body.next); return { token: await createSession(env, uid), username: acct && acct.username, rotated: true }; }
  return { token: await createSession(env, uid), username: acct && acct.username, recovery: await newRecovery(env, uid, h) };
}
/* ---------- bilan de santé : bloc chiffré par le téléphone, le serveur ne fait que le garder */
const B64U = /^[A-Za-z0-9_-]+$/;
export async function getHealth(env, uid) { return (await kvGet(env, 'health:' + uid)) || null; }
export async function putHealth(env, uid, blob) {
  if (!(await account(env, uid))) throw new HttpError(409, 'Crée d’abord ton compte.');
  const ok = blob && blob.v === 1 && ['iv', 'ct'].every((k) => B64U.test(String(blob[k] || ''))) && blob.wrap && ['salt', 'iv', 'ct'].every((k) => B64U.test(String(blob.wrap[k] || '')));
  if (!ok) throw new HttpError(400, 'Bilan : format chiffré attendu.');
  if (JSON.stringify(blob).length > 200000) throw new HttpError(413, 'Bilan trop volumineux.');
  const out = { v: 1, iv: blob.iv, ct: blob.ct, wrap: { salt: blob.wrap.salt, iv: blob.wrap.iv, ct: blob.wrap.ct, it: +blob.wrap.it || 310000 }, at: Date.now() };
  await kvPut(env, 'health:' + uid, out); return { ok: true, at: out.at };
}
export async function accountInfo(env, uid) {
  const a = await account(env, uid); if (!a) return null;
  return { username: a.username, passkeys: ((await kvGet(env, 'creds:' + uid)) || []).length, created: a.created };
}

/* ---------- amis */
const L = async (env, k) => (await kvGet(env, k)) || [];
const put = (env, k, v) => kvPut(env, k, [...new Set(v)]);
async function card(env, id) { const p = await getProfile(env, id); const a = await account(env, id); return { id, name: (a && a.username) || p.name || 'Coureur', photo: p.photo || null }; }
export async function friendsOf(env, uid) { return L(env, 'friends:' + uid); }
export async function areFriends(env, a, b) { return (await L(env, 'friends:' + a)).includes(b); }
export async function friendsView(env, uid) {
  const [f, i, o] = await Promise.all([L(env, 'friends:' + uid), L(env, 'freq-in:' + uid), L(env, 'freq-out:' + uid)]);
  return { friends: await Promise.all(f.map((x) => card(env, x))), incoming: await Promise.all(i.map((x) => card(env, x))), outgoing: await Promise.all(o.map((x) => card(env, x))) };
}
export async function searchUsers(env, uid, q) {
  q = normUser(q); if (q.length < 2) return [];
  const [d, f, i, o] = await Promise.all([L(env, 'dir'), L(env, 'friends:' + uid), L(env, 'freq-in:' + uid), L(env, 'freq-out:' + uid)]);
  const hits = d.filter((x) => x.id !== uid && normUser(x.name).includes(q)).sort((a, b) => normUser(a.name).indexOf(q) - normUser(b.name).indexOf(q)).slice(0, 10);
  return Promise.all(hits.map(async (x) => ({ ...(await card(env, x.id)), status: f.includes(x.id) ? 'ami' : o.includes(x.id) ? 'demandé' : i.includes(x.id) ? 'te demande' : null })));
}
async function link(env, a, b) {
  await put(env, 'friends:' + a, [...(await L(env, 'friends:' + a)), b]); await put(env, 'friends:' + b, [...(await L(env, 'friends:' + b)), a]);
  for (const [x, y] of [[a, b], [b, a]]) { await put(env, 'freq-in:' + x, (await L(env, 'freq-in:' + x)).filter((z) => z !== y)); await put(env, 'freq-out:' + x, (await L(env, 'freq-out:' + x)).filter((z) => z !== y)); }
}
export async function friendAction(env, uid, action, other) {
  if (!other || other === uid || !(await account(env, other))) throw new HttpError(404, 'Coureur introuvable.');
  const inc = await L(env, 'freq-in:' + uid);
  if (action === 'request') {
    if (await areFriends(env, uid, other)) return { status: 'ami' };
    if (inc.includes(other)) { await link(env, uid, other); return { status: 'ami' }; } // il t'avait déjà demandé
    const out = await L(env, 'freq-out:' + uid); if (out.length >= 50) throw new HttpError(409, 'Trop de demandes en attente.');
    await put(env, 'freq-out:' + uid, [...out, other]); await put(env, 'freq-in:' + other, [...(await L(env, 'freq-in:' + other)), uid]);
    return { status: 'demandé' };
  }
  if (action === 'accept') { if (!inc.includes(other)) throw new HttpError(404, 'Aucune demande de ce coureur.'); await link(env, uid, other); return { status: 'ami' }; }
  if (action === 'decline' || action === 'cancel') {
    const [me, them] = action === 'decline' ? [uid, other] : [other, uid]; // decline : demande reçue ; cancel : demande envoyée
    await put(env, 'freq-in:' + me, (await L(env, 'freq-in:' + me)).filter((z) => z !== them)); await put(env, 'freq-out:' + them, (await L(env, 'freq-out:' + them)).filter((z) => z !== me));
    return { status: null };
  }
  if (action === 'remove') {
    await put(env, 'friends:' + uid, (await L(env, 'friends:' + uid)).filter((z) => z !== other)); await put(env, 'friends:' + other, (await L(env, 'friends:' + other)).filter((z) => z !== uid));
    return { status: null };
  }
  throw new HttpError(400, 'Action inconnue.');
}
export { b64u, unb64u };
/** Changer de nom d'utilisateur (unique). */
export async function rename(env, uid, username) {
  const a = await account(env, uid); if (!a) throw new HttpError(409, 'Crée d’abord ton compte.');
  username = String(username || '').trim(); const low = normUser(username);
  if (!USER_RE.test(low)) throw new HttpError(400, 'Nom d’utilisateur : 3 à 24 caractères, lettres, chiffres, point, tiret ou soulignement.');
  const taken = await kvGet(env, 'uname:' + low); if (taken && taken !== uid) throw new HttpError(409, 'Ce nom d’utilisateur est déjà pris.');
  await kvDel(env, 'uname:' + normUser(a.username)); await kvPut(env, 'uname:' + low, uid);
  await kvPut(env, 'acct:' + uid, { ...a, username }); await setProfile(env, uid, { name: username }); await dirSet(env, uid, username);
  return { username };
}
