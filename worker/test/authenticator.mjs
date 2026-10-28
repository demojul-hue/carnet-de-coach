// Authentificateur WebAuthn logiciel pour les tests : vraie clé P-256, vraies signatures, attestation « none ».
import { webcrypto as C } from 'node:crypto';
const b64u = (b) => Buffer.from(b).toString('base64url');
const cat = (...a) => Buffer.concat(a.map((x) => Buffer.from(x)));
// CBOR minimal : entiers, chaînes, octets, tableaux, dictionnaires
function cbor(v) {
  const head = (major, n) => n < 24 ? Buffer.from([major << 5 | n]) : n < 256 ? Buffer.from([major << 5 | 24, n]) : (() => { const b = Buffer.alloc(3); b[0] = major << 5 | 25; b.writeUInt16BE(n, 1); return b; })();
  if (typeof v === 'number') return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (typeof v === 'string') { const b = Buffer.from(v); return cat(head(3, b.length), b); }
  if (v instanceof Uint8Array) return cat(head(2, v.length), v);
  if (v instanceof Map) return cat(head(5, v.size), ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)]));
  return cat(head(5, Object.keys(v).length), ...Object.entries(v).flatMap(([k, x]) => [cbor(k), cbor(x)]));
}
const sha = async (b) => new Uint8Array(await C.subtle.digest('SHA-256', b));
function der(raw) { // signature brute r||s → DER
  const int = (x) => { let i = 0; while (i < x.length - 1 && x[i] === 0) i++; x = x.subarray(i); return x[0] & 0x80 ? cat([0], x) : Buffer.from(x); };
  const r = int(raw.subarray(0, 32)), s = int(raw.subarray(32));
  return cat([0x30, r.length + s.length + 4, 0x02, r.length], r, [0x02, s.length], s);
}
export class Authenticator {
  constructor(origin) { this.origin = origin; this.rpID = new URL(origin).hostname; this.creds = []; }
  async create(options) {
    const kp = await C.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
    const jwk = await C.subtle.exportKey('jwk', kp.publicKey); const id = C.getRandomValues(new Uint8Array(16));
    const cose = cbor(new Map([[1, 2], [3, -7], [-1, 1], [-2, new Uint8Array(Buffer.from(jwk.x, 'base64url'))], [-3, new Uint8Array(Buffer.from(jwk.y, 'base64url'))]]));
    const len = Buffer.alloc(2); len.writeUInt16BE(id.length);
    const authData = cat(await sha(Buffer.from(options.rp.id)), [0x45], [0, 0, 0, 0], Buffer.alloc(16), len, id, cose);
    const clientData = Buffer.from(JSON.stringify({ type: 'webauthn.create', challenge: options.challenge, origin: this.origin, crossOrigin: false }));
    this.creds.push({ id, key: kp.privateKey, user: options.user.id, count: 0 });
    return { id: b64u(id), rawId: b64u(id), type: 'public-key', clientExtensionResults: {}, authenticatorAttachment: 'platform',
      response: { clientDataJSON: b64u(clientData), attestationObject: b64u(cbor({ fmt: 'none', attStmt: {}, authData: new Uint8Array(authData) })), transports: ['internal'] } };
  }
  async get(options, which = 0) {
    const c = this.creds[which]; c.count++; const cnt = Buffer.alloc(4); cnt.writeUInt32BE(c.count);
    const authData = cat(await sha(Buffer.from(options.rpId)), [0x05], cnt);
    const clientData = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: options.challenge, origin: this.origin, crossOrigin: false }));
    const sig = new Uint8Array(await C.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, c.key, cat(authData, await sha(clientData))));
    return { id: b64u(c.id), rawId: b64u(c.id), type: 'public-key', clientExtensionResults: {}, authenticatorAttachment: 'platform',
      response: { clientDataJSON: b64u(clientData), authenticatorData: b64u(authData), signature: b64u(der(sig)), userHandle: c.user } };
  }
}
