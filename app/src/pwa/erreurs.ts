// Journal d'erreurs anonyme de l'appli installée : une erreur JavaScript non rattrapée est envoyée au serveur (route /err), qui
// l'écrit seulement dans ses journaux Cloudflare. Pas de compte, pas de jeton, pas de données d'entraînement : message, début de la
// pile d'appels (adresses sans paramètres), version, onglet ouvert. Au plus 5 erreurs différentes par session.
// Désactivable dans la page Moi (réglage « coach-err-off »), et jamais depuis le fichier autonome (pas de serveur).

const vues = new Set<string>(); let n = 0;
const ok = () => location.protocol === 'https:' || /^localhost$/.test(location.hostname);
const off = () => { try { return localStorage.getItem('coach-err-off') === 'true'; } catch { return false; } };
const propre = (x: unknown, max: number) => String(x ?? '').replace(/https?:\/\/[^\s)]+/g, (u) => u.replace(/[?#].*$/, '')).slice(0, max);

function envoyer(m: unknown, s: unknown) {
  if (!ok() || off() || n >= 5) return;
  const msg = propre(m, 300); if (!msg || /ResizeObserver loop|Script error\.?$/i.test(msg)) return; // bruit des navigateurs, extensions
  const cle = msg.slice(0, 120); if (vues.has(cle)) return; vues.add(cle); n++;
  const v = document.querySelector('meta[name="carnet-version"]')?.getAttribute('content') || '';
  const tab = document.querySelector('#lanes button[aria-selected="true"]')?.getAttribute('aria-controls') || '';
  const body = JSON.stringify({ m: msg, s: propre(s, 900).split('\n').slice(0, 6).join('\n'), v, tab });
  try { if (!navigator.sendBeacon?.(new URL('err', location.href).href, new Blob([body], { type: 'text/plain' }))) fetch('err', { method: 'POST', body, keepalive: true }).catch(() => {}); } catch { /* journal facultatif */ }
}
addEventListener('error', (e) => { if (e.error || e.message) envoyer(e.message || e.error, e.error?.stack); });
addEventListener('unhandledrejection', (e) => { const r = e.reason as { message?: string; stack?: string } | string; if (typeof r === 'object' && r && 'status' in r) return; envoyer(typeof r === 'string' ? r : r?.message, typeof r === 'object' ? r?.stack : ''); });
