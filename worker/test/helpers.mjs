// Outils de test : faux espace KV et faux réseau (aucun appel réel à Garmin ou COROS).
export function fakeKV() {
  const m = new Map();
  return { m, async get(k) { return m.has(k) ? m.get(k) : null; }, async put(k, v) { m.set(k, v); }, async delete(k) { m.delete(k); } };
}
export function jwt(expSec) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${b({ alg: 'none' })}.${b({ exp: expSec, scope: 'CONNECT_READ' })}.sig`;
}
/** Remplace fetch : routes = [[méthode, motif, gestionnaire(req, url, body)]]. Journal des appels dans calls. */
export function mockFetch(routes) {
  const calls = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url); const method = (init.method || 'GET').toUpperCase();
    const body = init.body == null ? null : typeof init.body === 'string' ? init.body : init.body.toString();
    const headers = new Headers(init.headers || {});
    calls.push({ method, url: url.toString(), body, headers });
    for (const [m, re, fn] of routes) if (m === method && (typeof re === 'string' ? url.toString().startsWith(re) : re.test(url.toString()))) return fn({ method, headers, body }, url, body);
    return new Response('not mocked: ' + method + ' ' + url, { status: 599 });
  };
  return { calls, restore: () => { globalThis.fetch = orig; } };
}
export const json = (o, status = 200, headers = {}) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', ...headers } });
export const sse = (o, headers = {}) => new Response(`event: message\ndata: ${JSON.stringify(o)}\n\n`, { status: 200, headers: { 'Content-Type': 'text/event-stream', ...headers } });
/** Petit zip (méthode deflate) contenant un fichier. */
export async function makeZip(name, data) {
  const raw = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  const nb = Buffer.from(name);
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(raw.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nb.length, 26);
  const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(8, 10); cd.writeUInt32LE(raw.length, 20); cd.writeUInt32LE(data.length, 24); cd.writeUInt16LE(nb.length, 28); cd.writeUInt32LE(0, 42);
  const localLen = 30 + nb.length + raw.length;
  const eocd = Buffer.alloc(22); eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(1, 8); eocd.writeUInt16LE(1, 10); eocd.writeUInt32LE(46 + nb.length, 12); eocd.writeUInt32LE(localLen, 16);
  return Buffer.concat([lh, nb, Buffer.from(raw), cd, nb, eocd]);
}
