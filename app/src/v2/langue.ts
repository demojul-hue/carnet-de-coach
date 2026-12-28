// Tempo V2 : traduction anglaise et portugaise. Les écrans sont écrits en français ; chaque texte affiché est traduit
// à la volée avec i18n/en.json et i18n/pt.json (clé = phrase française, nombres et dates masqués en {0}, {1}…).
// Une phrase absente du dictionnaire est découpée à ses séparateurs (« · », « – », « : »…) et chaque morceau est
// traduit à part : les écrans du prototype assemblent souvent plusieurs morceaux (« Lundi · footing »).
// Collecte des phrases manquantes : localStorage « tempo-i18n-collecte » = 1, puis window.__manque (scripts/i18n).
import { LOCS, MON, MONL } from '../core/util';

type Lang = 'fr' | 'en' | 'pt';
const DICT: Record<string, Record<string, string>> = (window as any).TEMPO_I18N || {};
const lire = (): Lang => { try { const s = JSON.parse(localStorage.getItem('coach-lang') || 'null'); if (s === 'fr' || s === 'en' || s === 'pt') return s; } catch { /* */ }
  const n = ((navigator.language || 'fr') + '').slice(0, 2).toLowerCase(); return n === 'en' || n === 'pt' ? n : 'fr'; };
export let LANG: Lang = lire();

const MON_ALL = [...new Set([...MON.fr, ...MON.en, ...MON.pt, ...MONL.fr, ...MONL.en, ...MONL.pt])].sort((a, b) => b.length - a.length).map((m) => m.replace(/\./g, '\\.'));
const MASK_RE = new RegExp(`(?<![\\p{L}\\d])(?:\\d{1,2} (?:${MON_ALL.join('|')})(?: \\d{2,4})?|(?:${MON_ALL.join('|')}) \\d{4})(?![\\p{L}])|[+−-]?\\d+(?:[\\u202f\\u00a0]\\d{3})*(?:[.,:]\\d+)*`, 'gu');
export function masque(s: string): { k: string; vals: string[] } {
  const vals: string[] = [];
  const k = s.replace(MASK_RE, (m) => { vals.push(m); return '{' + (vals.length - 1) + '}'; }).replace(/(\{\d+\})[\u202f\u00a0 ]?%/g, '$1 %');
  return { k, vals };
}
// mois et jours dans les valeurs masquées (« 3 déc. » → « 3 Dec »)
const JOURS_FR = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const JOURS: Record<string, string[]> = { en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], pt: ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado', 'domingo'] };
function moisVers(v: string, l: Lang): string {
  if (l === 'fr') return v;
  MONL.fr.forEach((m, i) => { v = v.replace(new RegExp(`(?<![\\p{L}])${m}(?![\\p{L}])`, 'u'), (MONL as any)[l][i]); });
  MON.fr.forEach((m, i) => { v = v.replace(new RegExp(`(?<![\\p{L}])${m.replace(/\./g, '\\.')}(?![\\p{L}])`, 'u'), (MON as any)[l][i]); });
  return v;
}
const MANQUE = new Set<string>();
(window as any).__manque = MANQUE;
const COLLECTE = (() => { try { return localStorage.getItem('tempo-i18n-collecte') === '1'; } catch { return false; } })();

function exact(core: string, D: Record<string, string>): string | null {
  const { k, vals } = masque(core);
  let t = D[k];
  if (t == null) {
    // jour de la semaine seul ou en tête (« Jeudi 3 décembre »)
    const j = JOURS_FR.indexOf(k.toLowerCase()); if (j >= 0) t = (JOURS as any)[LANG][j];
    else { const m = /^(\p{L}+)(\s.*)$/u.exec(k); const j2 = m ? JOURS_FR.indexOf(m[1].toLowerCase()) : -1; if (j2 >= 0) { const reste = D[m![2].trim()]; t = (JOURS as any)[LANG][j2] + (reste != null ? ' ' + reste : m![2]); } }
  }
  if (t == null) return null;
  return t.replace(/\{(\d+)\}/g, (_, i) => moisVers(vals[+i] ?? '', LANG));
}
const SEP = /(\s+[·–—|→]\s+|\s:\s|\s\/\s|,\s|\.\s+|\s\+\s)/;
function morceaux(core: string, D: Record<string, string>, prof = 0): string {
  const t = exact(core, D); if (t != null) return t;
  // rien que des nombres et des dates (« 17 août ») : seuls les mois changent
  const mq = masque(core); if (!/\p{L}/u.test(mq.k.replace(/\{\d+\}/g, ''))) return moisVers(core, LANG);
  if (prof < 3 && SEP.test(core)) {
    const parts = core.split(SEP);
    if (parts.length > 1) return parts.map((p, i) => (i % 2 ? p : p.trim() && /\p{L}/u.test(p) ? morceaux(p.trim(), D, prof + 1).padStart(p.length - p.trimStart().length + morceaux(p.trim(), D, prof + 1).length, ' ') : p)).join('');
  }
  // fin de phrase : « … . » ou « … ? » gardés autour du morceau
  const m = /^(.*?)([.!?…]+)$/.exec(core); if (m && m[1]) { const t2 = exact(m[1], D); if (t2 != null) return t2 + m[2]; }
  if (COLLECTE && /\p{L}{2}/u.test(core)) MANQUE.add(masque(core).k);
  return core;
}
export function tr(src: string): string {
  if (LANG === 'fr') return src;
  const D = DICT[LANG]; if (!D) return src;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(src)!; const core = m[2].replace(/\s+/g, ' ');
  if (!core || !/\p{L}/u.test(core)) return src;
  return m[1] + morceaux(core, D) + m[3];
}

const ORIG = new WeakMap<Node, string>(), LAST = new WeakMap<Node, string>();
const saute = (el: Element | null) => !el || !!el.closest('script,style,textarea,[translate="no"]');
function trNode(n: Text) {
  if (saute(n.parentElement)) return;
  let src = ORIG.get(n); if (src == null || LAST.get(n) !== n.data) { src = n.data; ORIG.set(n, src); }
  const out = tr(src); if (out !== n.data) n.data = out; LAST.set(n, out);
}
const ATTRS = ['placeholder', 'aria-label', 'title'];
function trAttrs(el: Element) {
  for (const a of ATTRS) {
    if (!el.hasAttribute(a)) continue; const key = 'data-i18n-' + a; const cur = el.getAttribute(a)!;
    let src = el.getAttribute(key); const last = (el as any).__i18n?.[a];
    if (src == null || cur !== last) { src = cur; el.setAttribute(key, src); }
    const out = tr(src); ((el as any).__i18n ||= {})[a] = out; if (out !== cur) el.setAttribute(a, out);
  }
}
function trTree(root: Node) {
  if (root.nodeType === 3) { trNode(root as Text); return; }
  if (root.nodeType !== 1 || saute(root as Element)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n: Node | null; while ((n = w.nextNode())) trNode(n as Text);
  const e = root as Element; if (e.matches('[placeholder],[aria-label],[title]')) trAttrs(e); e.querySelectorAll('[placeholder],[aria-label],[title]').forEach(trAttrs);
}
let OBS: MutationObserver | null = null, ACTIF = false;
function demarrer() {
  if (OBS) return;
  OBS = new MutationObserver((ms) => { if (!ACTIF) return; for (const m of ms) { if (m.type === 'characterData') trNode(m.target as Text); else if (m.type === 'attributes') trAttrs(m.target as Element); else m.addedNodes.forEach(trTree); } });
  OBS.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
/** Change la langue : les textes repassent en français puis sont traduits ; le choix est gardé (clé coach-lang). */
export function choisir(l: Lang): void {
  if (!['fr', 'en', 'pt'].includes(l)) return;
  try { localStorage.setItem('coach-lang', JSON.stringify(l)); } catch { /* */ }
  const avant = LANG; LANG = l; document.documentElement.lang = l;
  if (avant !== 'fr') { // retour au texte d'origine avant de traduire à nouveau
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n: Node | null;
    while ((n = w.nextNode())) { const o = ORIG.get(n); if (o != null && LAST.get(n) === (n as Text).data) { (n as Text).data = o; LAST.set(n, o); } }
    document.querySelectorAll('[data-i18n-aria-label],[data-i18n-placeholder],[data-i18n-title]').forEach((e) => ATTRS.forEach((a) => { const o = e.getAttribute('data-i18n-' + a); if (o != null) { e.setAttribute(a, o); (e as any).__i18n = {}; } }));
  }
  ACTIF = l !== 'fr'; if (ACTIF) trTree(document.body);
  document.dispatchEvent(new Event('tempo-langue'));
}
export const locale = () => LOCS[LANG];
export function lancer(): void { document.documentElement.lang = LANG; demarrer(); ACTIF = LANG !== 'fr'; if (ACTIF) trTree(document.body); }
(window as any).TempoLangue = { choisir, tr, locale, get lang() { return LANG; }, manque: () => [...MANQUE].sort(),
  /** Texte français d'un élément, même déjà traduit à l'écran (mode simplifié : reconnaître les groupes de Moi). */
  origine: (el: Element) => [...el.childNodes].map((n) => ORIG.get(n) ?? n.textContent ?? '').join('').trim() };
