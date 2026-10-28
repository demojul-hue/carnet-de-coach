/**
 * Carnet de coach — serveur de synchronisation (Cloudflare Worker), version 3.
 * Il sert aussi l'appli installable (fichiers de dist/app, voir [assets] dans wrangler.toml).
 *
 * Connecteurs directs et officiels :
 *   - Garmin : API personnelle (clé créée dans Garmin Connect, lecture seule) ;
 *   - COROS  : serveur MCP officiel, autorisation OAuth 2.0 (lecture + envoi de séances, expérimental) ;
 *   - intervals.icu : option.
 *
 * Variables (voir docs/GUIDE.md) :
 *   APP_TOKEN (secret)       code d'accès de l'appli, 20 caractères ou plus
 *   ALLOWED_ORIGIN (texte)   option : autres adresses de l'appli, séparées par des virgules
 *                            (l'appli servie par ce serveur est toujours autorisée)
 *   GARMIN_API_KEY (secret)  option
 *   COROS_REGION (texte)     option : eu, us ou cn si la redirection automatique pose problème
 *   INTERVALS_API_KEY (secret) option
 * Liaison KV nommée « KV » : obligatoire pour COROS, conseillée pour Garmin.
 */
import { HttpError, kvGet, safeEqual, DATE_RE, iso, DAY } from './util.js';
import { garminActivities, garminFit, garminWellness, garminProfile, garminToken } from './garmin.js';
import { corosActivities, corosFit, corosWellness, corosProfile, corosAssessment, corosLoginUrl, corosCallback, corosConnected, corosDisconnect, corosPushWorkouts, corosQuota, client as coros } from './coros.js';
import { icuActivities, icuFit } from './intervals.js';

const VERSION = '3.0.0';

function page(msg, ok = true) {
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Carnet de coach</title>
<body style="font-family:system-ui,sans-serif;background:#0E1B2C;color:#EAF0F8;display:grid;place-items:center;min-height:90vh;margin:0;padding:16px;text-align:center">
<div><div style="font-size:52px;line-height:1">${ok ? '✓' : '✕'}</div><h1 style="font-size:22px;font-weight:600">${msg}</h1><p style="color:#9FB0C6">Tu peux fermer cette page et revenir à l’appli.</p></div>`,
    { status: ok ? 200 : 400, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url); const origin = request.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGIN || '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);
    // L'appli servie par ce même serveur est toujours autorisée ; ALLOWED_ORIGIN ajoute d'autres adresses.
    const okOrigin = !origin || origin === url.origin || allowed.includes(origin);
    const cors = { 'Access-Control-Allow-Origin': origin && okOrigin ? origin : (allowed[0] || '*'), 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
    const reply = (body, status = 200, extra = {}) => new Response(body, { status, headers: { ...cors, 'Cache-Control': 'no-store', ...extra } });
    const json = (o, status = 200) => reply(JSON.stringify(o), status, { 'Content-Type': 'application/json; charset=utf-8' });
    const range = () => {
      const newest = url.searchParams.get('newest') || iso(Date.now() + DAY); const oldest = url.searchParams.get('oldest') || iso(Date.now() - 30 * DAY);
      if (!DATE_RE.test(oldest) || !DATE_RE.test(newest) || oldest > newest) throw new HttpError(400, 'Dates invalides (format AAAA-MM-JJ).');
      return [oldest, newest];
    };

    try {
      if (request.method === 'OPTIONS') return reply(null, 204);
      if (!env.APP_TOKEN || env.APP_TOKEN.length < 12) return reply('Serveur mal configuré : APP_TOKEN manquant ou trop court (12 caractères minimum).', 500);
      const hasCoros = !!env.KV;

      // --- connexion COROS : pages ouvertes par le navigateur, sans en-tête d'autorisation
      if (url.pathname === '/coros/login') {
        if (!safeEqual(url.searchParams.get('token'), env.APP_TOKEN)) return page('Code d’accès incorrect', false);
        if (!hasCoros) return page('Ajoute d’abord l’espace de stockage KV au serveur (voir le guide).', false);
        return Response.redirect(await corosLoginUrl(env, url.origin + '/coros/callback'), 302);
      }
      if (url.pathname === '/coros/callback') {
        if (url.searchParams.get('error')) return page('Autorisation COROS refusée', false);
        try { await corosCallback(env, url.searchParams.get('state') || '', url.searchParams.get('code')); }
        catch (e) { return page(e.message, false); }
        return page('COROS est connecté');
      }

      // --- routes protégées
      if (!okOrigin) return reply('Origine non autorisée : ajoute l’adresse de l’appli dans ALLOWED_ORIGIN.', 403);
      if (!safeEqual((request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''), env.APP_TOKEN)) return reply('Code d’accès refusé', 401);
      const garmin = !!env.GARMIN_API_KEY, icu = !!env.INTERVALS_API_KEY;
      const corosOn = hasCoros && (await corosConnected(env));

      if (url.pathname === '/ping') return json({ ok: true, version: VERSION });

      if (url.pathname === '/status') {
        const q = corosOn ? await corosQuota(env) : null;
        return json({ version: VERSION, garmin: { configured: garmin }, coros: { configured: hasCoros, connected: corosOn, fitLeft: q ? Math.max(0, 50 - q.n) : null }, intervals: { configured: icu } });
      }

      // Diagnostic détaillé, utilisé par le bouton « Tester la connexion » de l'appli.
      if (url.pathname === '/diag') {
        const out = { version: VERSION, kv: hasCoros, checks: [] };
        const check = async (name, fn) => { const t0 = Date.now(); try { const detail = await fn(); out.checks.push({ name, ok: true, ms: Date.now() - t0, detail }); } catch (e) { out.checks.push({ name, ok: false, ms: Date.now() - t0, error: e.message }); } };
        if (garmin) {
          await check('garmin_token', async () => { await garminToken(env, true); return 'jeton obtenu'; });
          await check('garmin_activities', async () => { const a = await garminActivities(env, iso(Date.now() - 14 * DAY), iso(Date.now() + DAY)); return `${a.length} sortie(s) sur 14 jours`; });
        }
        if (corosOn) {
          await check('coros_tools', async () => { const t = await coros.tools(env, true); return `${Object.keys(t).length} outils : ${Object.keys(t).sort().join(', ')}`; });
          await check('coros_activities', async () => { const a = await corosActivities(env, iso(Date.now() - 14 * DAY), iso(Date.now() + DAY)); return `${a.length} sortie(s) sur 14 jours`; });
        }
        if (!garmin && !corosOn && !icu) out.checks.push({ name: 'sources', ok: false, error: 'Aucune source : ajoute GARMIN_API_KEY ou connecte COROS.' });
        return json(out);
      }

      if (url.pathname === '/activities') {
        const [oldest, newest] = range(); const jobs = []; const errors = [];
        const add = (name, p) => jobs.push(p.catch((e) => { errors.push({ source: name, message: e.message }); return []; }));
        if (garmin) add('garmin', garminActivities(env, oldest, newest).then((l) => l.map((a) => ({ ...a, fit: true }))));
        if (corosOn) add('coros', corosActivities(env, oldest, newest));
        if (icu) add('intervals', icuActivities(env, oldest, newest));
        if (!jobs.length) return reply('Aucune source configurée : ajoute GARMIN_API_KEY ou connecte COROS.', 409);
        const activities = (await Promise.all(jobs)).flat().sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)));
        return json({ activities, errors });
      }

      // Santé quotidienne fusionnée par date : VFC, FC de repos, sommeil.
      if (url.pathname === '/wellness') {
        const [oldest, newest] = range(); const parts = []; const errors = [];
        if (garmin) parts.push(garminWellness(env, oldest, newest).catch((e) => ({ days: [], errors: [{ source: 'garmin', message: e.message }] })));
        if (corosOn) parts.push(corosWellness(env, oldest, newest).catch((e) => ({ days: [], errors: [{ source: 'coros', message: e.message }] })));
        const map = {};
        for (const r of await Promise.all(parts)) { errors.push(...r.errors); for (const d of r.days) map[d.date] = { ...map[d.date], ...d }; }
        return json({ days: Object.values(map).sort((a, b) => a.date.localeCompare(b.date)), errors });
      }

      if (url.pathname === '/profile') {
        const out = {};
        if (garmin) Object.assign(out, { garmin: await garminProfile(env) });
        if (corosOn) Object.assign(out, { coros: await corosProfile(env).catch((e) => ({ error: e.message })) });
        return json(out);
      }

      if (url.pathname === '/assessment') {
        if (!corosOn) return reply('COROS n’est pas connecté.', 409);
        return json(await corosAssessment(env));
      }

      if (url.pathname === '/coros/tools') { if (!corosOn) return reply('COROS n’est pas connecté.', 409); return json(await coros.tools(env, url.searchParams.has('refresh'))); }

      if (url.pathname === '/coros/disconnect' && request.method === 'POST') { await corosDisconnect(env); return json({ ok: true }); }

      if (url.pathname === '/coros/workouts' && request.method === 'POST') {
        if (!corosOn) return reply('COROS n’est pas connecté.', 409);
        let body; try { body = await request.json(); } catch (e) { return reply('Corps JSON attendu.', 400); }
        if (!Array.isArray(body.sessions)) return reply('Liste de séances attendue.', 400);
        return json(await corosPushWorkouts(env, body.sessions, body.dryRun !== false));
      }

      const m = url.pathname.match(/^\/activity\/([^/]+)\/fit$/);
      if (m && request.method === 'GET') {
        const full = decodeURIComponent(m[1]); const [src, ...rest] = full.split(':'); const id = rest.join(':');
        if (!/^[A-Za-z0-9_.-]{1,80}$/.test(id)) return reply('Identifiant invalide', 400);
        let bytes;
        if (src === 'garmin' && garmin) bytes = await garminFit(env, id);
        else if (src === 'coros' && corosOn) bytes = await corosFit(env, id);
        else if (src === 'icu' && icu) bytes = await icuFit(env, id);
        else return reply('Source inconnue ou non configurée', 404);
        return reply(bytes, 200, { 'Content-Type': 'application/vnd.ant.fit' });
      }
      return reply('Route inconnue', 404);
    } catch (e) {
      return reply(e.message || 'Erreur', e.status || 500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
  },
};
