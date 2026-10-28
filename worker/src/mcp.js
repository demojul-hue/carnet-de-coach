// Client MCP minimal (JSON-RPC 2.0 sur HTTP) compatible avec le mode « sans session » de COROS
// et avec l'ancien mode à en-tête Mcp-Session-Id. Les redirections régionales sont suivies sans
// perdre la méthode POST, et l'adresse finale est mémorisée.
import { HttpError, kvGet, kvPut, kvDel } from './util.js';

export const PROTOCOL = '2025-06-18';

export async function readRpc(r, id) {
  const ct = r.headers.get('Content-Type') || ''; const txt = await r.text();
  if (ct.includes('text/event-stream') || /^(event|data):/m.test(txt.slice(0, 200))) {
    let last = null;
    for (const line of txt.split(/\r?\n/)) {
      if (!line.startsWith('data:')) continue;
      try { const m = JSON.parse(line.slice(5).trim()); if (m.id === id) return m; last = m; } catch (e) { /* ligne partielle */ }
    }
    if (last) return last;
    throw new HttpError(502, 'Réponse du serveur MCP sans résultat');
  }
  if (!txt) return {};
  try { return JSON.parse(txt); } catch (e) { throw new HttpError(502, 'Réponse du serveur MCP illisible'); }
}

/**
 * Crée un client lié à un fournisseur.
 * opts: { name, url(env) → adresse MCP de départ, token(env, force) → jeton d'accès, onAuthFail(env) }
 */
export function mcpClient(opts) {
  const K = (k) => `${opts.name}_${k}`;
  async function post(env, url, body, tok, sess) {
    let target = url;
    for (let hop = 0; hop < 4; hop++) {
      const r = await fetch(target, { method: 'POST', redirect: 'manual', headers: {
        Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream',
        'MCP-Protocol-Version': PROTOCOL, ...(sess ? { 'Mcp-Session-Id': sess } : {}) }, body: JSON.stringify(body) });
      if ([301, 302, 303, 307, 308].includes(r.status) && r.headers.get('Location')) {
        target = new URL(r.headers.get('Location'), target).toString(); await kvPut(env, K('mcp_url'), target, 30 * 86400); continue;
      }
      return { r, url: target };
    }
    throw new HttpError(502, 'Trop de redirections du serveur MCP');
  }
  async function endpoint(env) { return (await kvGet(env, K('mcp_url'))) || opts.url(env); }

  async function call(env, method, params, attempt = 0) {
    let tok = await opts.token(env, attempt > 0); const url = await endpoint(env);
    let sess = await kvGet(env, K('mcp_session'));
    const id = Math.floor(Math.random() * 1e9);
    let { r } = await post(env, url, { jsonrpc: '2.0', id, method, params }, tok, sess);
    // Serveurs à session : une première requête peut exiger « initialize ».
    if ((r.status === 400 || r.status === 404) && attempt === 0) {
      await kvDel(env, K('mcp_session'));
      const init = await post(env, url, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: 'carnet-de-coach', version: '3.0' } } }, tok, null);
      if (init.r.ok) {
        await readRpc(init.r, 1); sess = init.r.headers.get('Mcp-Session-Id');
        if (sess) await kvPut(env, K('mcp_session'), sess, 3600);
        await post(env, url, { jsonrpc: '2.0', method: 'notifications/initialized', params: {} }, tok, sess);
        return call(env, method, params, 1);
      }
      r = init.r;
    }
    if (r.status === 401) {
      if (attempt === 0) return call(env, method, params, 1);
      if (opts.onAuthFail) await opts.onAuthFail(env);
      throw new HttpError(409, `${opts.label} a refusé l’accès : reconnecte ${opts.label} depuis l’appli.`);
    }
    if (r.status === 429) throw new HttpError(429, `${opts.label} limite le nombre de requêtes : réessaie plus tard.`);
    if (!r.ok) throw new HttpError(502, `Le serveur ${opts.label} répond ${r.status}`);
    const m = await readRpc(r, id);
    if (m.error) throw new HttpError(502, `${opts.label} : ${m.error.message || 'erreur'}`, m.error);
    return m.result;
  }

  async function tools(env, refresh = false) {
    if (!refresh) { const c = await kvGet(env, K('tools')); if (c) return c; }
    const all = {}; let cursor;
    for (let i = 0; i < 10; i++) {
      const res = await call(env, 'tools/list', cursor ? { cursor } : {});
      for (const t of (res && res.tools) || []) all[t.name] = { schema: t.inputSchema || { type: 'object', properties: {} }, description: t.description || '' };
      cursor = res && res.nextCursor; if (!cursor) break;
    }
    await kvPut(env, K('tools'), all, 86400);
    return all;
  }
  async function tool(env, name, args) {
    const res = await call(env, 'tools/call', { name, arguments: args || {} });
    if (res && res.isError) throw new HttpError(502, `${opts.label} : ${payloadText(res) || 'l’outil ' + name + ' a échoué'}`);
    return res;
  }
  return { call, tools, tool, endpoint, reset: async (env) => { await kvDel(env, K('mcp_session')); await kvDel(env, K('tools')); } };
}

/** Contenu structuré si présent, sinon JSON dans le texte, sinon texte brut. */
export function payload(result) {
  if (result && result.structuredContent) return result.structuredContent;
  for (const c of (result && result.content) || []) if (c.type === 'text') {
    try { const v = JSON.parse(c.text); if (v && typeof v === 'object') return v; } catch (e) { /* texte */ }
  }
  return { _text: payloadText(result) };
}
// COROS renvoie parfois son texte encodé une seconde fois en chaîne JSON ("Sport Records…\n…") : on le décode.
function unquote(t) {
  t = String(t ?? '');
  if (/^\s*"/.test(t)) { try { const v = JSON.parse(t); if (typeof v === 'string') return v; } catch (e) { /* tel quel */ } }
  return t;
}
export function payloadText(result) {
  return ((result && result.content) || []).filter((c) => c.type === 'text').map((c) => unquote(c.text)).join('\n');
}
