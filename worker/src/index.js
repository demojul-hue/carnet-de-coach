/**
 * Tempo (ex « Carnet de coach ») — serveur de synchronisation (Cloudflare Worker), version 3.
 * Il sert aussi l'appli installable (fichiers de dist/app, voir [assets] dans wrangler.toml).
 *
 * Connecteurs directs et officiels :
 *   - Garmin : API personnelle (clé créée dans Garmin Connect, lecture seule) ;
 *   - COROS  : serveur MCP officiel, autorisation OAuth 2.0 (lecture + envoi de séances, expérimental) ;
 *   - Polar  : API AccessLink v3 (OAuth 2.0, lecture seule) ;
 *   - Suunto : Cloud API (OAuth 2.0, lecture seule, réservée aux partenaires de Suunto) ;
 *   - intervals.icu : option.
 *
 * Accès : chaque personne se connecte en reliant sa montre (bouton « Connecter ma COROS » ou clé Garmin
 * collée dans l'appli). Le serveur crée alors une session ; aucun code à saisir. Voir src/session.js.
 *
 * Variables (voir docs/GUIDE.md) :
 *   APP_TOKEN (secret)       option : code d'accès « propriétaire » (ancien mode, clés dans les secrets)
 *   ALLOWED_ORIGIN (texte)   option : autres adresses de l'appli, séparées par des virgules
 *                            (l'appli servie par ce serveur est toujours autorisée)
 *   GARMIN_API_KEY (secret)  option, pour le mode propriétaire uniquement
 *   COROS_REGION (texte)     option : eu, us ou cn si la redirection automatique pose problème
 *   INTERVALS_API_KEY (secret) option
 *   POLAR_CLIENT_ID, POLAR_CLIENT_SECRET (secrets) option : ouvre la connexion Polar
 *   SUUNTO_CLIENT_ID, SUUNTO_CLIENT_SECRET, SUUNTO_SUBSCRIPTION_KEY (secrets) option : ouvre la connexion Suunto
 *   ADMIN_CODE (secret)      option : code (12 caractères au moins) pour lire les retours dans Moi › Admin
 * Liaison KV nommée « KV » : obligatoire (sessions, jetons COROS, clés Garmin).
 */
import { HttpError, kvGet, kvPut, kvDel, rand, safeEqual, DATE_RE, iso, DAY } from './util.js';
import { envoyer, admin, mes } from './feedback.js';
import { nolioActivities, nolioFetch, nolioPush, nolioPlan, cleValide } from './nolio.js';
import { garminActivities, garminFit, garminWellness, garminProfile, garminToken, garminNiveau } from './garmin.js';
import { identify, userEnv, newUid, createSession, deleteSession, createLink, getLink, completeLink, claimLink } from './session.js';
import { corosActivities, corosFit, corosWellness, corosProfile, corosAssessment, corosNiveau, corosLoginUrl, corosCallback, corosConnected, corosDisconnect, corosPushWorkouts, corosQuota, corosRawSample, corosRawHealth, client as coros } from './coros.js';
import { polarConfigure, polarConnected, polarLoginUrl, polarCallback, polarDisconnect, polarActivities, polarFit, polarWellness, polarProfile, polarNiveau } from './polar.js';
import { suuntoConfigure, suuntoConnected, suuntoLoginUrl, suuntoCallback, suuntoDisconnect, suuntoActivities, suuntoFit, suuntoWellness } from './suunto.js';
import { icuActivities, icuFit } from './intervals.js';
import { refreshUser, getProfile, setProfile, createTeam, joinTeam, leaveTeam, teamsOf, getTeam, board, refreshLeague, invitesOf, inviteFriends, answerInvite } from './teams.js';
import { registerOptions, registerVerify, loginOptions, loginVerify, recover, accountInfo, account, rename, setRecovery, getHealth, putHealth, friendsView, friendsOf, friendAction, searchUsers } from './accounts.js';

const VERSION = '3.0.0';

/** Montres reliées par une page d'autorisation OAuth classique : mêmes routes /<marque>/login et /<marque>/callback. */
const OAUTH = {
  polar: { nom: 'Polar', configure: polarConfigure, loginUrl: polarLoginUrl, callback: polarCallback, disconnect: polarDisconnect },
  suunto: { nom: 'Suunto', configure: suuntoConfigure, loginUrl: suuntoLoginUrl, callback: suuntoCallback, disconnect: suuntoDisconnect },
};

function page(msg, ok = true, back) {
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tempo</title>
<meta name="theme-color" content="#EFEDE6"><style>body{font:16px/1.45 'Inter Tight','Helvetica Neue',Helvetica,Arial,sans-serif;background:#EFEDE6;color:#111;margin:0;padding:24px 20px;min-height:90vh;display:flex;flex-direction:column;justify-content:center;box-sizing:border-box}main{width:100%;max-width:420px;margin:0 auto}b.m{font-size:19px;letter-spacing:-.4px}b.m i{color:#D23A14;font-style:normal}h1{font-size:40px;line-height:1;letter-spacing:-1.8px;margin:18px 0 12px;padding-top:18px;border-top:1px solid #111}p{margin:0 0 22px;color:#5E5E5A}a{display:flex;align-items:center;justify-content:space-between;min-height:56px;padding:0 22px;border-radius:999px;background:#111;color:#EFEDE6;text-decoration:none;font-weight:700}@media(prefers-color-scheme:dark){body{background:#0E1118;color:#ECEAE3}h1{border-color:#ECEAE3}p{color:#A1A7B3}a{background:#ECEAE3;color:#0E1118}}</style>
<body><main><b class="m">Tempo<i>.</i></b><h1>${msg}</h1><p>${ok ? 'Reviens dans l’appli : elle se met à jour toute seule.' : 'Reviens dans l’appli et réessaie.'}</p>${back ? `<a href="${back}"><span>Retour à l’appli</span><span aria-hidden="true">→</span></a>` : ''}</main>`,
    { status: ok ? 200 : 400, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url); const origin = request.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGIN || '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);
    // L'appli servie par ce même serveur est toujours autorisée ; ALLOWED_ORIGIN ajoute d'autres adresses.
    const okOrigin = !origin || origin === url.origin || allowed.includes(origin);
    const cors = { 'Access-Control-Allow-Origin': origin && okOrigin ? origin : (allowed[0] || url.origin), 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type, Range', 'Access-Control-Expose-Headers': 'Content-Range, ETag', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
    const reply = (body, status = 200, extra = {}) => new Response(body, { status, headers: { ...cors, 'Cache-Control': 'no-store', ...extra } });
    const json = (o, status = 200) => reply(JSON.stringify(o), status, { 'Content-Type': 'application/json; charset=utf-8' });
    const range = () => {
      const newest = url.searchParams.get('newest') || iso(Date.now() + DAY); const oldest = url.searchParams.get('oldest') || iso(Date.now() - 30 * DAY);
      if (!DATE_RE.test(oldest) || !DATE_RE.test(newest) || oldest > newest) throw new HttpError(400, 'Dates invalides (format AAAA-MM-JJ).');
      return [oldest, newest];
    };
    const body = async () => { try { return await request.json(); } catch (e) { throw new HttpError(400, 'Corps JSON attendu.'); } };
    const post = request.method === 'POST';

    try {
      if (request.method === 'OPTIONS') return reply(null, 204);
      const P = url.pathname;

      // --- présentation : permet à l'appli de savoir qu'elle est servie par un serveur de synchro
      if (P === '/hello') return json({ app: 'carnet-sync', version: VERSION, accounts: !!env.KV, montres: { polar: !!env.KV && polarConfigure(env), suunto: !!env.KV && suuntoConfigure(env) } });

      // --- connexion COROS : pages ouvertes par le navigateur, sans en-tête d'autorisation
      if (P === '/coros/login') {
        if (!env.KV) return page('Ajoute d’abord l’espace de stockage KV au serveur (voir le guide).', false);
        const redirect = url.origin + '/coros/callback';
        if (url.searchParams.has('token')) { // ancien mode propriétaire
          if (!env.APP_TOKEN || !safeEqual(url.searchParams.get('token'), env.APP_TOKEN)) return page('Code d’accès incorrect', false);
          const to = await corosLoginUrl(env, redirect, url.searchParams.has('region') ? url.searchParams.get('region') : undefined);
          await kvPut(env, 'login:' + new URL(to).searchParams.get('state'), { owner: true }, 900);
          return Response.redirect(to, 302);
        }
        const linkId = url.searchParams.get('link'); const link = await getLink(env, linkId);
        if (!link || link.done) return page('Lien de connexion expiré : relance la connexion depuis l’appli.', false);
        const uid = link.uid || newUid();
        const to = await corosLoginUrl(await userEnv(env, uid), redirect, url.searchParams.has('region') ? url.searchParams.get('region') : undefined);
        await kvPut(env, 'login:' + new URL(to).searchParams.get('state'), { uid, link: linkId }, 900);
        return Response.redirect(to, 302);
      }
      if (P === '/coros/callback') {
        if (url.searchParams.get('error')) return page('Autorisation COROS refusée', false);
        const state = url.searchParams.get('state') || ''; const login = await kvGet(env, 'login:' + state);
        if (!login) return page('Lien de connexion expiré : relance la connexion depuis l’appli.', false);
        await kvDel(env, 'login:' + state);
        try {
          if (login.owner) await corosCallback(env, state, url.searchParams.get('code'));
          else { await corosCallback(await userEnv(env, login.uid), state, url.searchParams.get('code')); await completeLink(env, login.link, login.uid); }
        } catch (e) { return page(e.message, false); }
        return page('COROS est connecté', true, url.origin + '/');
      }

      // --- connexion Polar et Suunto : même parcours (lien secret créé par l'appli, page de la marque, retour)
      const om = P.match(/^\/(polar|suunto)\/(login|callback)$/);
      if (om) {
        const M = OAUTH[om[1]], redirect = `${url.origin}/${om[1]}/callback`, q = url.searchParams;
        const expire = () => page('Lien de connexion expiré : relance la connexion depuis l’appli.', false);
        if (!env.KV || !M.configure(env)) return page(`La connexion ${M.nom} n’est pas encore ouverte sur ce serveur.`, false);
        if (om[2] === 'login') {
          const linkId = q.get('link'), link = await getLink(env, linkId); if (!link || link.done) return expire();
          const state = rand(24); await kvPut(env, 'login:' + state, { marque: om[1], uid: link.uid || newUid(), link: linkId }, 900);
          return Response.redirect(M.loginUrl(env, redirect, state), 302);
        }
        if (q.get('error')) return page(`Autorisation ${M.nom} refusée`, false);
        const state = q.get('state') || '', login = await kvGet(env, 'login:' + state); if (!login || login.marque !== om[1]) return expire();
        await kvDel(env, 'login:' + state);
        try { await M.callback(await userEnv(env, login.uid), q.get('code'), redirect, login.uid); await completeLink(env, login.link, login.uid); }
        catch (e) { return page(e.message, false); }
        return page(`${M.nom} est connecté`, true, url.origin + '/');
      }

      if (!okOrigin) return reply('Origine non autorisée : ajoute l’adresse de l’appli dans ALLOWED_ORIGIN.', 403);
      // --- journal d'erreurs anonyme de l'appli : rien n'est stocké (ni KV ni identifiant), une ligne dans les journaux Cloudflare
      if (P === '/err' && post) {
        if (+(request.headers.get('Content-Length') || 0) > 4096) return reply(null, 413);
        let e; try { e = JSON.parse((await request.text()).slice(0, 4096)); } catch { return reply(null, 400); }
        const net = (x, n) => String(x ?? '').replace(/https?:\/\/[^\s)]+/g, (u) => u.replace(/[?#].*$/, '')).replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, '@').slice(0, n);
        console.error(JSON.stringify({ evt: 'app-err', m: net(e.m, 300), s: net(e.s, 900), v: net(e.v, 40), tab: net(e.tab, 30), ua: /iPhone|iPad/.test(request.headers.get('User-Agent') || '') ? 'ios' : /Android/.test(request.headers.get('User-Agent') || '') ? 'android' : 'autre' }));
        return reply(null, 204);
      }
      const who = await identify(request, env);

      // --- retours des utilisateurs (onglet Feedback), avec ou sans compte ; lecture par l'administrateur (code ADMIN_CODE)
      if (P === '/feedback' && post) { if (+(request.headers.get('Content-Length') || 0) > 8192) return reply(null, 413); return json(await envoyer(env, request, who, await body())); }
      if (P === '/feedback/admin' && post) return json(await admin(env, await body()));
      if (P === '/feedback/mes' && post) return json(await mes(env, await body()));

      // --- compte : passkeys (création, connexion), code de secours
      if (P.startsWith('/account/') && ['/account/register/options', '/account/register/verify', '/account/login/options', '/account/login/verify', '/account/recover'].includes(P)) {
        if (!post) return reply('POST attendu', 405);
        if (!env.KV) return reply('Ajoute d’abord l’espace de stockage KV au serveur.', 501);
        if (P === '/account/register/options') return json(await registerOptions(env, request, who, await body()));
        if (P === '/account/register/verify') return json(await registerVerify(env, request, await body()));
        if (P === '/account/login/options') return json(await loginOptions(env, request));
        if (P === '/account/login/verify') return json(await loginVerify(env, request, await body()));
        return json(await recover(env, await body()));
      }

      // --- création de compte et connexion, sans code
      if (P === '/session/link' && post) {
        if (!env.KV) return reply('Ajoute d’abord l’espace de stockage KV au serveur.', 501);
        return json({ link: await createLink(env, who && !who.owner ? who.uid : null) });
      }
      if (P === '/session/claim' && post) { const b = await body(); return json(await claimLink(env, b.link)); }
      if (P === '/garmin/connect' && post) {
        if (!env.KV) return reply('Ajoute d’abord l’espace de stockage KV au serveur.', 501);
        if (who && who.owner) return reply('En mode propriétaire, la clé Garmin se met dans les secrets Cloudflare (GARMIN_API_KEY).', 409);
        const key = String((await body()).key || '').trim();
        if (key.length < 16 || key.length > 400 || /\s/.test(key)) return reply('Clé Garmin invalide : copie-la en entier depuis Garmin Connect.', 400);
        const uid = who ? who.uid : newUid(); const ue = await userEnv(env, uid);
        await kvDel(ue, 'garmin_token');
        await garminToken({ ...ue, GARMIN_API_KEY: key }, true); // vérifie la clé auprès de Garmin
        await kvPut(ue, 'garmin_key', key); await kvDel(ue, 'garmin_refusee');
        return json({ ok: true, token: who ? undefined : await createSession(env, uid) });
      }

      // Nolio : clé personnelle (nolio_sk_…), vérifiée par une lecture avant d'être gardée ; crée la session si besoin
      if (P === '/nolio/connect' && post) {
        if (!env.KV) return reply('Ajoute d’abord l’espace de stockage KV au serveur.', 501);
        const key = String((await body()).key || '').trim();
        if (!cleValide(key)) return reply('Clé Nolio invalide : elle commence par nolio_sk_. Copie-la en entier depuis le portail API de Nolio.', 400);
        const uid = who ? who.uid : newUid(); const ue = who ? who.env : await userEnv(env, uid);
        await nolioFetch({ ...ue, NOLIO_KEY: key }, '/real/trainings/', { params: { limit: 1 } });
        await kvPut(ue, 'nolio_key', key); await kvDel(ue, 'nolio_sports');
        return json({ ok: true, token: who ? undefined : await createSession(env, uid) });
      }

      // --- routes protégées
      if (!who) return reply('Connecte ta montre depuis l’appli (ou vérifie ton code d’accès).', 401);
      const E = who.env; const hasKV = !!env.KV;
      const garmin = !!E.GARMIN_API_KEY, icu = who.owner && !!env.INTERVALS_API_KEY, nolio = !!E.NOLIO_KEY;
      const corosOn = hasKV && (await corosConnected(E)), polarOn = hasKV && (await polarConnected(E)), suuntoOn = hasKV && (await suuntoConnected(E));

      if (P === '/ping') return json({ ok: true, version: VERSION });
      if (P === '/logout' && post) { if (who.token) await deleteSession(env, who.token); return json({ ok: true }); }
      if (P === '/nolio/disconnect' && post) { await kvDel(E, 'nolio_key'); await kvDel(E, 'nolio_sports'); await kvDel(E, 'nolio_planned'); return json({ ok: true }); }
      if (P === '/nolio/plan') {
        if (!nolio) return reply('Nolio n’est pas connecté.', 409);
        const o = url.searchParams.get('oldest'), n = url.searchParams.get('newest');
        if (!DATE_RE.test(o || '') || !DATE_RE.test(n || '')) return reply('Dates attendues (AAAA-MM-JJ).', 400);
        return json(await nolioPlan(E, o, n));
      }
      if (P === '/nolio/workouts' && post) {
        if (!nolio) return reply('Nolio n’est pas connecté.', 409);
        const b = await body(); if (!Array.isArray(b.sessions)) return reply('Liste de séances attendue.', 400);
        return json(await nolioPush(E, b.sessions, b.dryRun !== false));
      }
      if (P === '/garmin/disconnect' && post) { if (!who.owner) { await kvDel(E, 'garmin_key'); await kvDel(E, 'garmin_token'); } return json({ ok: true }); }

      const od = P.match(/^\/(polar|suunto)\/disconnect$/);
      if (od && post) { await OAUTH[od[1]].disconnect(E); return json({ ok: true }); }

      // --- profil, équipes et concours « Most Improved Runner » (comptes connectés par la montre uniquement)
      if (P === '/me' || P.startsWith('/me/') || P === '/teams' || P.startsWith('/teams/') || P === '/friends' || P.startsWith('/friends/') || P.startsWith('/users/') || P === '/account/rename' || P === '/account/recovery') {
        if (who.owner || !hasKV) return reply('Les comptes demandent de connecter ta montre avec le bouton « Connecter ma COROS » ou « Connecter Garmin ».', 409);
        const U = who.uid;
        if (P === '/me' && !post) return json({ id: U, account: await accountInfo(env, U), profile: await getProfile(env, U), teams: await teamsOf(env, U), invites: await invitesOf(env, U), score: await kvGet(E, 'score') });
        if (P === '/me/profile' && post) { const b = await body(); return json(await setProfile(env, U, { photo: b.photo, ...((await account(env, U)) ? {} : { name: b.name }) })); }
        if (P === '/me/score/refresh' && post) {
          const sc = await kvGet(E, 'score');
          if (sc && Date.now() - sc.at < 30 * 60e3) return json(sc); // au plus toutes les 30 minutes
          return json(await refreshUser(env, U));
        }
        // amis et groupes : un compte est nécessaire (pour être trouvé et se reconnecter ailleurs)
        if (!(await account(env, U))) return reply('Crée ton compte (nom d’utilisateur et passkey) pour ajouter des amis et rejoindre des groupes.', 409);
        if (P === '/account/rename' && post) return json(await rename(env, U, (await body()).username));
        if (P === '/account/recovery' && post) return json(await setRecovery(env, U, (await body()).proof));
        if (P === '/me/health' && !post) { const h = await getHealth(env, U); return h ? json(h) : reply('Aucun bilan enregistré.', 404); }
        if (P === '/me/health' && post) return json(await putHealth(env, U, await body()));
        if (P === '/friends' && !post) return json(await friendsView(env, U));
        const fm = P.match(/^\/friends\/(request|accept|decline|cancel|remove)$/);
        if (fm && post) return json(await friendAction(env, U, fm[1], String((await body()).id || '')));
        if (P === '/users/search') return json(await searchUsers(env, U, url.searchParams.get('q')));
        if (P === '/teams' && post) { const t = await createTeam(env, U, (await body()).name); return json({ id: t.id, name: t.name }); }
        if (P === '/teams/join' && post) { const t = await joinTeam(env, U, String((await body()).code || '').trim()); return json({ id: t.id, name: t.name }); }
        if (P === '/teams/leave' && post) { await leaveTeam(env, U, (await body()).id); return json({ ok: true }); }
        if (P === '/teams/preview') { const t = await getTeam(env, url.searchParams.get('code')); if (!t) return reply('Code de groupe inconnu.', 404); return json({ id: t.id, name: t.name, members: t.members.length, member: t.members.includes(U) }); }
        const tm = P.match(/^\/teams\/([A-Za-z0-9_-]{8,24})(\/(invite|accept|decline))?$/);
        if (tm && !tm[2] && !post) return json(await board(env, U, tm[1]));
        if (tm && tm[3] === 'invite' && post) return json(await inviteFriends(env, U, tm[1], (await body()).ids, await friendsOf(env, U)));
        if (tm && (tm[3] === 'accept' || tm[3] === 'decline') && post) { const t = await answerInvite(env, U, tm[1], tm[3] === 'accept'); return json({ ok: true, id: t.id, name: t.name }); }
        return reply('Route inconnue', 404);
      }

      if (P === '/status') {
        const q = corosOn ? await corosQuota(E) : null;
        return json({ version: VERSION, account: who.owner ? 'owner' : 'user', garmin: { configured: garmin, canConnect: hasKV && !who.owner, refusee: garmin ? !!(await kvGet(E, 'garmin_refusee')) : false },
          coros: { configured: hasKV, connected: corosOn, fitLeft: q ? Math.max(0, 50 - q.n) : null },
          polar: { configured: polarConfigure(E), connected: polarOn }, suunto: { configured: suuntoConfigure(E), connected: suuntoOn }, intervals: { configured: icu }, nolio: { configured: hasKV, connected: nolio } });
      }

      // Diagnostic détaillé, utilisé par le bouton « Tester la connexion » de l'appli.
      if (P === '/diag') {
        const out = { version: VERSION, kv: hasKV, checks: [] };
        const check = async (name, fn) => { const t0 = Date.now(); try { const detail = await fn(); out.checks.push({ name, ok: true, ms: Date.now() - t0, detail }); } catch (e) { out.checks.push({ name, ok: false, ms: Date.now() - t0, error: e.message }); } };
        if (garmin) {
          await check('garmin_token', async () => { await garminToken(E, true); return 'jeton obtenu'; });
          await check('garmin_activities', async () => { const a = await garminActivities(E, iso(Date.now() - 14 * DAY), iso(Date.now() + DAY)); return `${a.length} sortie(s) sur 14 jours`; });
        }
        if (corosOn) {
          await check('coros_tools', async () => { const t = await coros.tools(E, true); return `${Object.keys(t).length} outils : ${Object.keys(t).sort().join(', ')}`; });
          await check('coros_activities', async () => { const a = await corosActivities(E, iso(Date.now() - 90 * DAY), iso(Date.now() + DAY)); return `${a.length} sortie(s) sur 90 jours`; });
          await check('coros_raw', async () => corosRawSample(E, 30));
          await check('coros_profile', async () => corosProfile(E));
          await check('coros_health', async () => corosRawHealth(E));
        }
        if (nolio) await check('nolio_activities', async () => { const a = await nolioActivities(E, iso(Date.now() - 30 * DAY), iso(Date.now() + DAY), { other: true }); return `${a.length} séance(s) sur 30 jours`; });
        if (polarOn) await check('polar_activities', async () => { const a = await polarActivities(E, iso(Date.now() - 30 * DAY), iso(Date.now() + DAY), { other: true }); return `${a.length} séance(s) sur 30 jours`; });
        if (suuntoOn) await check('suunto_activities', async () => { const a = await suuntoActivities(E, iso(Date.now() - 30 * DAY), iso(Date.now() + DAY), { other: true }); return `${a.length} séance(s) sur 30 jours`; });
        if (!garmin && !corosOn && !icu && !nolio && !polarOn && !suuntoOn) out.checks.push({ name: 'sources', ok: false, error: 'Aucune montre connectée : relie ta montre depuis Moi.' });
        return json(out);
      }

      if (P === '/activities') {
        const [oldest, newest] = range(); const jobs = []; const errors = [];
        const add = (name, p) => jobs.push(p.catch((e) => { errors.push({ source: name, message: e.message }); return []; }));
        // course à pied, plus le vélo et la natation (charge d'entraînement, plans de triathlon) ; fichiers .fit seulement pour la course
        if (garmin) add('garmin', garminActivities(E, oldest, newest, { other: true }).then((l) => l.map((a) => ({ ...a, fit: a.type === 'Run' }))));
        if (corosOn) add('coros', corosActivities(E, oldest, newest, { other: true }));
        if (polarOn) add('polar', polarActivities(E, oldest, newest, { other: true }));
        if (suuntoOn) add('suunto', suuntoActivities(E, oldest, newest, { other: true }));
        if (icu) add('intervals', icuActivities(E, oldest, newest, { other: true }));
        if (nolio) add('nolio', nolioActivities(E, oldest, newest, { other: true }));
        if (!jobs.length) return reply(who.owner ? 'Aucune source configurée : ajoute GARMIN_API_KEY ou connecte COROS.' : 'Aucune montre connectée : relie ta montre depuis Moi.', 409);
        const activities = (await Promise.all(jobs)).flat().sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)));
        return json({ activities, errors });
      }

      // Santé quotidienne fusionnée par date : VFC, FC de repos, sommeil.
      if (P === '/wellness') {
        const [oldest, newest] = range(); const parts = []; const errors = [];
        // chaque journée garde sa provenance (src) : le moteur adaptatif sait d'où vient chaque mesure
        if (garmin) parts.push(garminWellness(E, oldest, newest).then((r) => ({ ...r, src: 'garmin' })).catch((e) => ({ days: [], src: 'garmin', errors: [{ source: 'garmin', message: e.message }] })));
        if (corosOn) parts.push(corosWellness(E, oldest, newest).then((r) => ({ ...r, src: 'coros' })).catch((e) => ({ days: [], src: 'coros', errors: [{ source: 'coros', message: e.message }] })));
        if (polarOn) parts.push(polarWellness(E, oldest, newest).then((r) => ({ ...r, src: 'polar' })));
        if (suuntoOn) parts.push(suuntoWellness(E, oldest, newest).then((r) => ({ ...r, src: 'suunto' })));
        const map = {};
        for (const r of await Promise.all(parts)) { errors.push(...r.errors); for (const d of r.days) { const o = map[d.date] || {}; map[d.date] = { ...o, ...d, src: [...new Set([...(o.src || []), r.src])] }; } }
        return json({ days: Object.values(map).sort((a, b) => a.date.localeCompare(b.date)), errors });
      }

      if (P === '/profile') {
        const out = {};
        if (garmin) Object.assign(out, { garmin: await garminProfile(E).catch((e) => ({ error: e.message })) });
        if (corosOn) Object.assign(out, { coros: await corosProfile(E).catch((e) => ({ error: e.message })) });
        if (polarOn) Object.assign(out, { polar: await polarProfile(E).catch((e) => ({ error: e.message })) });
        return json(out);
      }

      // niveau calculé par la montre (VO2max, seuil) : chaque marque est facultative, son erreur est renvoyée telle quelle
      if (P === '/niveau-montre') {
        const out = {};
        if (garmin) Object.assign(out, { garmin: await garminNiveau(E).catch((e) => ({ error: e.message })) });
        if (corosOn) Object.assign(out, { coros: await corosNiveau(E).catch((e) => ({ error: e.message })) });
        if (polarOn) Object.assign(out, { polar: await polarNiveau(E).catch((e) => ({ error: e.message })) });
        return json(out);
      }
      if (P === '/assessment') { if (!corosOn) return reply('COROS n’est pas connecté.', 409); return json(await corosAssessment(E)); }
      if (P === '/coros/tools') { if (!corosOn) return reply('COROS n’est pas connecté.', 409); return json(await coros.tools(E, url.searchParams.has('refresh'))); }
      if (P === '/coros/disconnect' && post) { await corosDisconnect(E); return json({ ok: true }); }
      if (P === '/coros/workouts' && post) {
        if (!corosOn) return reply('COROS n’est pas connecté.', 409);
        const b = await body(); if (!Array.isArray(b.sessions)) return reply('Liste de séances attendue.', 400);
        return json(await corosPushWorkouts(E, b.sessions, b.dryRun !== false));
      }

      const m = P.match(/^\/activity\/([^/]+)\/fit$/);
      if (m && request.method === 'GET') {
        const full = decodeURIComponent(m[1]); const [src, ...rest] = full.split(':'); const id = rest.join(':');
        if (!/^[A-Za-z0-9_.-]{1,80}$/.test(id)) return reply('Identifiant invalide', 400);
        let bytes;
        if (src === 'garmin' && garmin) bytes = await garminFit(E, id);
        else if (src === 'coros' && corosOn) bytes = await corosFit(E, id);
        else if (src === 'polar' && polarOn) bytes = await polarFit(E, id);
        else if (src === 'suunto' && suuntoOn) bytes = await suuntoFit(E, id);
        else if (src === 'icu' && icu) bytes = await icuFit(E, id);
        else return reply('Source inconnue ou non configurée', 404);
        return reply(bytes, 200, { 'Content-Type': 'application/vnd.ant.fit' });
      }
      return reply('Route inconnue', 404);
    } catch (e) {
      return reply(e.message || 'Erreur', e.status || 500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
  },
  // Tâche planifiée (wrangler.toml › triggers) : met à jour les scores des coureurs inscrits à une équipe.
  async scheduled(event, env, ctx) {
    if (env.KV) ctx.waitUntil(refreshLeague(env).catch((e) => console.warn('ligue', e.message)));
  },
};
