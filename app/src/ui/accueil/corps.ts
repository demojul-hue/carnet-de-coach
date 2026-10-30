// Le bonhomme du coureur : un bonhomme en allumettes dont la tête est ta photo de profil (ou ton initiale). Il court sur place ;
// son allure suit le verdict du jour, et son corps se remplit de bas en haut selon ta disponibilité. Un point coloré par case.
import type { Etat } from '../../core/accueil';

export interface Point { x: number; y: number; etat: Etat; id: string }
export type Humeur = 'pret' | 'doucement' | 'repos' | 'inconnu';
export interface Options { bpm?: number | null; photo?: string | null; nom?: string | null; humeur?: Humeur }
const COUL: Record<Etat, string> = { ok: 'var(--grass)', warn: 'var(--amber)', bad: 'var(--bad)', none: 'var(--line-2)' };
/** Durée d'une foulée complète : plus courte quand tu es prêt à courir. */
const ALLURE: Record<Humeur, number | null> = { pret: 0.62, doucement: 0.9, inconnu: 1.4, repos: null };
// seules des images en data: ou en http(s): sont acceptées comme photo, sans guillemet ni espace
const PHOTO_OK = /^(?:data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+|https?:\/\/[^\s"'<>]+)$/;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const bras = (cls: string) => `<g class="arm ${cls}" style="transform-origin:150px 140px"><line x1="150" y1="140" x2="150" y2="202"/><g class="fore" style="transform-origin:150px 202px"><line x1="150" y1="202" x2="150" y2="260"/></g></g>`;
const jambe = (cls: string) => `<g class="leg ${cls}" style="transform-origin:150px 300px"><line x1="150" y1="300" x2="150" y2="418"/><g class="shin" style="transform-origin:150px 418px"><line x1="150" y1="418" x2="150" y2="530"/><line x1="150" y1="530" x2="178" y2="530"/></g></g>`;

/** `niveau` de 0 à 1 (hors bornes ramené dans l'intervalle) ; `null` ou non fini : bonhomme vide. `id` rend le masque unique. */
export function corpsSvg(id: string, niveau: number | null, points: Point[], opts: Options = {}): string {
  const ok = typeof niveau === 'number' && Number.isFinite(niveau);
  const n = ok ? Math.max(0, Math.min(1, niveau)) : 0;
  const y = Math.round(610 * (1 - n));
  const humeur: Humeur = opts.humeur ?? 'inconnu';
  const fill = ok ? `<rect class="corps-fill" x="0" y="${y}" width="300" height="${610 - y}" fill="var(--tartan)" opacity=".85"/><path class="corps-wave" d="M-150,${y} q37.5,-8 75,0 t75,0 t75,0 t75,0 t75,0 t75,0 V620 H-150 Z" fill="var(--tartan)" opacity=".85"/>` : '';
  const pts = points.map((p) => `<circle class="corps-hit" data-case="${p.id}" cx="${p.x}" cy="${p.y}" r="34" fill="transparent"/><circle class="corps-pt" data-case="${p.id}" cx="${p.x}" cy="${p.y}" r="15" fill="${COUL[p.etat]}" stroke="var(--panel)" stroke-width="4"/>`).join('');
  const bpm = typeof opts.bpm === 'number' && opts.bpm >= 30 && opts.bpm <= 120 ? opts.bpm : 60;
  const photo = typeof opts.photo === 'string' && PHOTO_OK.test(opts.photo) ? opts.photo : null;
  const ini = esc(([...(opts.nom ?? '').trim()][0] ?? '•').toUpperCase());
  const tete = photo
    ? `<image href="${esc(photo)}" x="104" y="16" width="92" height="92" clip-path="url(#h${id})" preserveAspectRatio="xMidYMid slice"/>`
    : `<text class="corps-ini" x="150" y="80" text-anchor="middle" font-size="46" font-weight="700" fill="var(--tartan-deep)">${ini}</text>`;
  const run = ALLURE[humeur];
  const deco = humeur === 'repos' ? '<g class="zzz" aria-hidden="true"><text x="204" y="40">z</text><text x="220" y="22">Z</text><text x="238" y="8">Z</text></g>'
    : humeur === 'doucement' ? '<g aria-hidden="true"><circle class="sueur" cx="200" cy="40" r="4"/><circle class="sueur s2" cx="206" cy="62" r="3.5"/><circle class="sueur s3" cx="196" cy="84" r="3"/></g>'
    : humeur === 'pret' ? '<g aria-hidden="true"><line class="vent" x1="40" y1="170" x2="82" y2="170"/><line class="vent v2" x1="52" y1="230" x2="96" y2="230"/><line class="vent v3" x1="36" y1="300" x2="78" y2="300"/></g>' : '';
  return `<svg class="corps ${humeur}" style="--beat:${(60 / bpm).toFixed(2)}s${run ? `;--run:${run}s` : ''}" viewBox="30 0 240 610" role="img" aria-label="Ton bonhomme, avec ta photo : il se remplit selon ta disponibilité du jour">`
    + `<defs><mask id="m${id}"><g fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"><line x1="150" y1="100" x2="150" y2="300"/>${bras('a1')}${bras('a2')}${jambe('l1')}${jambe('l2')}</g></mask>`
    + `<clipPath id="h${id}"><circle cx="150" cy="62" r="42"/></clipPath></defs>`
    + `<ellipse class="ombre" cx="160" cy="548" rx="60" ry="9" fill="var(--ink)" opacity=".12"/>`
    + `<g class="fig"><g mask="url(#m${id})"><rect x="0" y="0" width="300" height="610" fill="var(--line)"/>${fill}</g>`
    + `<g class="tete" style="transform-origin:150px 108px"><circle cx="150" cy="62" r="47" fill="var(--panel)" stroke="var(--tartan)" stroke-width="5"/>${tete}</g></g>${deco}${pts}</svg>`;
}
