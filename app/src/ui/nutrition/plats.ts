// Illustrations des plats : un dessin par famille (bol de flocons, pâtes, poisson, wrap…), dans le style de l'appli.
// Pas de photos : rien à télécharger, rien à attribuer, et le dessin reste juste quelle que soit l'adaptation au régime.
export type Famille = 'bol' | 'crepes' | 'tartines' | 'oeufs' | 'verre' | 'yaourt' | 'pates' | 'riz' | 'salade' | 'wrap' | 'poisson' | 'viande' | 'soupe' | 'four' | 'burger' | 'fruits' | 'barres' | 'effort';

const R: [RegExp, Famille][] = [
  [/riz au lait|semoule au lait|pétales de maïs/i, 'bol'],
  [/galettes de riz|croque/i, 'tartines'],
  [/boisson d’effort|pâtes de fruits|dattes à emporter|pain d’épices en cubes/i, 'effort'],
  [/smoothie|lait frappé|chocolat au lait|jus d’orange|verre de lait/i, 'verre'],
  [/soupe|velouté/i, 'soupe'],
  [/burger|galettes de pois chiches/i, 'burger'],
  [/wrap|tacos|fajitas|quesadillas|pita|houmous maison/i, 'wrap'],
  [/pizza|quiche|gratin|lasagnes|hachis|pommes de terre au four/i, 'four'],
  [/pancakes|crêpes|gaufres|pain perdu|galettes de sarrasin/i, 'crepes'],
  [/pâtes|gnocchis|nouilles/i, 'pates'],
  [/^(omelette|œufs|oeufs)|shakshuka/i, 'oeufs'],
  [/tartine|sandwich|^pain|biscuits/i, 'tartines'],
  [/saumon|cabillaud|thon|sardines|maquereau|truite|poisson/i, 'poisson'],
  [/salade|taboulé|niçoise|poke/i, 'salade'],
  [/riz|risotto|curry|dahl|chili|couscous|semoule|boulgour|quinoa|bowl|bol de tempeh|wok/i, 'riz'],
  [/poulet|dinde|bœuf|steak|porc|boulettes|stoemp|jambon/i, 'viande'],
  [/porridge|flocons|muesli|chia|polenta crémeuse/i, 'bol'],
  [/yaourt|skyr|fromage blanc|cottage/i, 'yaourt'],
  [/barres|boules|muffins|mélange|abricots|amandes|noisettes|edamame/i, 'barres'],
  [/banane|pomme|poire|compote|fruits/i, 'fruits'],
];
export function familleDe(nom: string): Famille { for (const [re, f] of R) if (re.test(nom)) return f; return 'riz'; }

// couleurs : jetons de l'appli, et quelques teintes d'aliments
const C = { assiette: 'var(--panel)', bord: 'var(--line-2)', bleu: 'var(--tartan)', clair: 'var(--paper)', vert: '#4CAF7A', jaune: '#F5B841', orange: '#E9824A', rouge: '#D9534F', brun: '#A8744A', creme: '#F3E3C3', rose: '#F28C9B' };
const assiette = (fill = C.assiette) => `<ellipse cx="60" cy="52" rx="48" ry="30" fill="${fill}" stroke="${C.bord}" stroke-width="2"/><ellipse cx="60" cy="52" rx="34" ry="20" fill="none" stroke="${C.bord}" stroke-width="1.5" opacity=".6"/>`;
const bol = (fill: string) => `<path d="M16 40 h88 a44 30 0 0 1 -88 0z" fill="${C.assiette}" stroke="${C.bord}" stroke-width="2"/><ellipse cx="60" cy="40" rx="44" ry="10" fill="${fill}" stroke="${C.bord}" stroke-width="1.5"/>`;
const D: Record<Famille, string> = {
  bol: bol(C.creme) + `<circle cx="46" cy="38" r="5" fill="${C.jaune}"/><circle cx="58" cy="36" r="5" fill="${C.jaune}"/><circle cx="72" cy="38" r="4" fill="${C.rouge}"/><circle cx="80" cy="40" r="3" fill="${C.bleu}"/>`,
  yaourt: bol('#FFFDF5') + `<circle cx="48" cy="38" r="4" fill="${C.rouge}"/><circle cx="60" cy="40" r="4" fill="${C.bleu}"/><circle cx="72" cy="37" r="4" fill="${C.rouge}"/><path d="M50 34 q10 -6 22 0" stroke="${C.brun}" stroke-width="3" fill="none"/>`,
  crepes: assiette() + `<ellipse cx="60" cy="50" rx="28" ry="12" fill="${C.creme}" stroke="${C.brun}" stroke-width="1.5"/><ellipse cx="60" cy="45" rx="28" ry="12" fill="${C.creme}" stroke="${C.brun}" stroke-width="1.5"/><path d="M48 40 q12 10 24 0" stroke="${C.brun}" stroke-width="3" fill="none"/><circle cx="66" cy="42" r="4" fill="${C.rouge}"/>`,
  tartines: assiette() + `<rect x="30" y="36" width="30" height="24" rx="8" fill="${C.brun}"/><rect x="33" y="39" width="24" height="18" rx="6" fill="${C.creme}"/><rect x="62" y="38" width="30" height="24" rx="8" fill="${C.brun}"/><rect x="65" y="41" width="24" height="18" rx="6" fill="${C.creme}"/><circle cx="45" cy="48" r="4" fill="${C.jaune}"/><circle cx="77" cy="50" r="4" fill="${C.vert}"/>`,
  oeufs: assiette() + `<ellipse cx="48" cy="50" rx="14" ry="10" fill="#FFFDF5" stroke="${C.bord}" stroke-width="1.5"/><circle cx="48" cy="50" r="5" fill="${C.jaune}"/><ellipse cx="72" cy="50" rx="14" ry="10" fill="#FFFDF5" stroke="${C.bord}" stroke-width="1.5"/><circle cx="72" cy="50" r="5" fill="${C.jaune}"/><circle cx="60" cy="38" r="3" fill="${C.vert}"/>`,
  verre: `<path d="M42 14 h36 l-5 62 h-26 z" fill="${C.assiette}" stroke="${C.bord}" stroke-width="2"/><path d="M44 30 h32 l-4 44 h-24 z" fill="${C.rose}"/><line x1="66" y1="6" x2="58" y2="40" stroke="${C.bleu}" stroke-width="4" stroke-linecap="round"/>`,
  pates: assiette() + `<path d="M36 52 q8 -14 16 0 t16 0 t16 0" stroke="${C.jaune}" stroke-width="5" fill="none"/><path d="M40 46 q8 -12 16 0 t16 0 t12 0" stroke="${C.jaune}" stroke-width="5" fill="none"/><circle cx="60" cy="46" r="9" fill="${C.rouge}"/><circle cx="56" cy="44" r="2" fill="${C.vert}"/>`,
  riz: bol('#FFFDF5') + `<circle cx="48" cy="38" r="6" fill="${C.orange}"/><circle cx="62" cy="40" r="6" fill="${C.orange}"/><circle cx="74" cy="37" r="5" fill="${C.vert}"/><circle cx="40" cy="41" r="2" fill="${C.bord}"/><circle cx="84" cy="41" r="2" fill="${C.bord}"/>`,
  salade: bol(C.vert) + `<circle cx="46" cy="38" r="5" fill="${C.rouge}"/><circle cx="70" cy="37" r="5" fill="${C.rouge}"/><path d="M54 36 q6 -6 12 0" stroke="${C.clair}" stroke-width="4" fill="none"/><circle cx="82" cy="40" r="3" fill="${C.jaune}"/>`,
  wrap: assiette() + `<path d="M34 58 L60 26 L86 58 z" fill="${C.creme}" stroke="${C.brun}" stroke-width="2"/><path d="M44 52 q16 -8 32 0" stroke="${C.vert}" stroke-width="5" fill="none"/><path d="M48 46 q12 -6 24 0" stroke="${C.rouge}" stroke-width="4" fill="none"/>`,
  poisson: assiette() + `<path d="M34 50 q20 -18 40 0 q-20 18 -40 0z" fill="${C.orange}"/><path d="M74 50 l12 -9 v18 z" fill="${C.orange}"/><circle cx="42" cy="47" r="2" fill="${C.assiette}"/><path d="M54 44 v12 M62 43 v14" stroke="${C.creme}" stroke-width="2"/><circle cx="84" cy="64" r="3" fill="${C.vert}"/>`,
  viande: assiette() + `<ellipse cx="52" cy="50" rx="16" ry="11" fill="${C.brun}"/><path d="M44 48 h16" stroke="${C.creme}" stroke-width="2" opacity=".6"/><circle cx="76" cy="44" r="6" fill="${C.vert}"/><circle cx="80" cy="56" r="6" fill="${C.orange}"/>`,
  soupe: bol(C.orange) + `<path d="M48 22 q4 -6 0 -12 M60 22 q4 -6 0 -12 M72 22 q4 -6 0 -12" stroke="${C.bord}" stroke-width="2.5" fill="none" stroke-linecap="round"/><circle cx="60" cy="40" r="3" fill="${C.vert}"/>`,
  four: `<rect x="18" y="28" width="84" height="44" rx="10" fill="${C.assiette}" stroke="${C.bord}" stroke-width="2"/><rect x="24" y="33" width="72" height="34" rx="7" fill="${C.jaune}"/><circle cx="40" cy="45" r="5" fill="${C.rouge}"/><circle cx="62" cy="52" r="5" fill="${C.vert}"/><circle cx="80" cy="44" r="5" fill="${C.orange}"/><path d="M30 60 q30 -8 60 0" stroke="${C.brun}" stroke-width="3" fill="none" opacity=".6"/>`,
  burger: assiette() + `<path d="M38 46 a22 14 0 0 1 44 0 z" fill="${C.brun}"/><rect x="36" y="46" width="48" height="5" rx="2" fill="${C.vert}"/><rect x="38" y="51" width="44" height="6" rx="3" fill="${C.orange}"/><rect x="38" y="57" width="44" height="6" rx="3" fill="${C.brun}"/>`,
  fruits: assiette() + `<circle cx="46" cy="48" r="11" fill="${C.rouge}"/><path d="M46 37 l3 -6" stroke="${C.vert}" stroke-width="3"/><path d="M60 58 q14 -2 22 -22 q-2 18 -22 22z" fill="${C.jaune}"/><circle cx="72" cy="58" r="5" fill="${C.vert}"/>`,
  barres: assiette() + `<rect x="34" y="42" width="34" height="12" rx="4" fill="${C.brun}" transform="rotate(-12 51 48)"/><rect x="50" y="50" width="34" height="12" rx="4" fill="${C.creme}" stroke="${C.brun}" stroke-width="1.5" transform="rotate(8 67 56)"/><circle cx="84" cy="42" r="5" fill="${C.brun}"/>`,
  effort: `<rect x="44" y="18" width="28" height="56" rx="10" fill="${C.bleu}"/><rect x="50" y="10" width="16" height="10" rx="3" fill="${C.bord}"/><rect x="48" y="38" width="20" height="14" rx="4" fill="${C.clair}" opacity=".85"/><rect x="78" y="44" width="22" height="30" rx="6" fill="${C.jaune}"/><path d="M84 44 v-6 h10 v6" fill="${C.jaune}"/>`,
};
/** Dessin d'un plat (SVG en ligne), décoratif : le nom du plat est écrit à côté. */
export function platSvg(nom: string, cls = 'plat'): string {
  return `<svg class="${cls}" viewBox="0 0 120 84" aria-hidden="true" focusable="false">${D[familleDe(nom)]}</svg>`;
}
export const FAMILLES = Object.keys(D) as Famille[];
