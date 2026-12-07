// Retours des utilisateurs (onglet Feedback) : gardés sur le serveur, lus par l'administrateur dans Moi › Admin.
// Une seule clé KV « feedback » (liste, du plus récent au plus ancien, 300 au plus) : 1 écriture par retour.
// Rien n'identifie la personne au-delà de ce qu'elle choisit d'écrire, de son nom d'utilisateur Tempo s'il existe
// et des infos techniques utiles pour corriger (version, écran, appareil, langue). Pas d'adresse IP gardée :
// le compteur anti-abus (10 retours par jour) utilise une empreinte de l'IP et du jour, effacée après 24 h.
import { HttpError, kvGet, kvPut, safeEqual, sha256b64url, rand } from './util.js';

const KEY = 'feedback';
const MAX = 300;
const TYPES = ['bug', 'idee', 'autre'];
const STATUTS = ['nouveau', 'vu', 'corrige'];
const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n);

export function estAdmin(env, code) {
  const c = String(code || '');
  return c.length >= 12 && [env.ADMIN_CODE, env.APP_TOKEN].some((s) => s && s.length >= 12 && safeEqual(c, s));
}

export async function envoyer(env, request, who, b) {
  const msg = txt(b && b.msg, 2000);
  if (msg.length < 3) throw new HttpError(400, 'Écris quelques mots.');
  const ip = request.headers.get('CF-Connecting-IP') || '';
  const rk = 'fbr:' + (await sha256b64url(ip + ':' + new Date().toISOString().slice(0, 10)));
  const n = (await kvGet(env, rk)) || 0;
  if (n >= 10) throw new HttpError(429, 'Beaucoup de retours aujourd’hui : réessaie demain.');
  await kvPut(env, rk, n + 1, 86400);
  const item = {
    id: rand(9), at: Date.now(), statut: 'nouveau',
    type: TYPES.includes(b.type) ? b.type : 'autre', msg,
    contact: txt(b.contact, 120),
    ecran: txt(b.ecran, 40), version: txt(b.version, 40), appareil: txt(b.appareil, 200), lang: txt(b.lang, 8),
    compte: who && !who.owner ? who.uid : who && who.owner ? 'propriétaire' : null,
  };
  const L = (await kvGet(env, KEY)) || [];
  L.unshift(item);
  await kvPut(env, KEY, L.slice(0, MAX));
  return { ok: true, id: item.id };
}

export async function admin(env, b) {
  if (!estAdmin(env, b && b.code)) throw new HttpError(403, 'Code administrateur incorrect.');
  const L = (await kvGet(env, KEY)) || [];
  if (b.action === 'statut') {
    const it = L.find((x) => x.id === b.id); if (!it) throw new HttpError(404, 'Retour introuvable.');
    if (!STATUTS.includes(b.statut)) throw new HttpError(400, 'Statut inconnu.');
    it.statut = b.statut; await kvPut(env, KEY, L);
  } else if (b.action === 'effacer') {
    const i = L.findIndex((x) => x.id === b.id); if (i < 0) throw new HttpError(404, 'Retour introuvable.');
    L.splice(i, 1); await kvPut(env, KEY, L);
  }
  return { items: L, nouveaux: L.filter((x) => x.statut === 'nouveau').length };
}
