// Mode débutant : les morceaux d'écran communs (boutons, lignes, dessin d'une séance, phrases qui la décrivent).
import * as D from '../core/debutant.ts';
import type { Bloc } from '../core/debutant.ts';
import { duree, fois, L, loc, mn } from './textes.ts';

export const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const btn = (a: string, txt: string, cl = 'b1', x = '') => `<button type="button" class="${cl}" data-a="${a}" ${x}>${txt}</button>`;
export const ligne = (a: string, txt: string, val = '', x = '') => `<button type="button" class="li" data-a="${a}" ${x}><span>${txt}</span><span class="li-v">${val} <i aria-hidden="true">›</i></span></button>`;
/** La séance en un dessin : hautes barres rouges = courir, basses = marcher ; la largeur est la durée. */
export const bande = (b: Bloc[], ici = -1, cl = '') => `<div class="bande ${cl}" aria-hidden="true">${b.map((x, i) => `<i class="${x.type === 'marche' ? 'm' : x.type === 'vite' ? 'c v' : 'c'}${ici >= 0 && i < ici ? ' ok' : i === ici ? ' ici' : ''}" style="flex-grow:${x.min.toFixed(2)}"></i>`).join('')}</div>`;
export const legende = () => `<p class="leg"><span><i class="c"></i>${L('courir', 'run')}</span><span><i class="m"></i>${L('marcher', 'walk')}</span></p>`;
const liste = (l: number[]) => l.join(', ').replace(/, ([^,]*)$/, L(' et $1', ' and $1'));
export function consigne(b: Bloc[]): { h: string; p: string } {
  const r = D.resume(b);
  if (!r.course) return { h: L(`Marche ${mn(r.min)}.`, `Walk for ${mn(r.min)}.`), p: L('D’un bon pas, sans courir.', 'At a brisk pace, without running.') };
  const autour = L(`Avec cinq minutes de marche avant et après.`, `With five minutes of walking before and after.`);
  if (r.vite) return { h: L(`Cours ${mn(r.course)}, avec ${r.vite} accélérations.`, `Run for ${mn(r.course)}, with ${r.vite} pick-ups.`), p: `<b>${L('Vingt secondes un peu plus vite, puis tu reviens au calme.', 'Twenty seconds a little faster, then easy again.')}</b> ${autour}` };
  if (r.fois === 1) return { h: L(`Cours ${mn(r.course)} sans t’arrêter.`, `Run for ${mn(r.course)} without stopping.`), p: autour };
  if (!r.egales) return { h: L(`Cours ${liste(r.morceaux)} minutes.`, `Run ${liste(r.morceaux)} minutes.`), p: `<b>${L(`Entre chaque, marche ${mn(r.marche)}.`, `Walk for ${mn(r.marche)} in between.`)}</b> ${autour}` };
  return { h: L(`Cours ${mn(r.course)}, marche ${mn(r.marche)}.`, `Run ${mn(r.course)}, walk ${mn(r.marche)}.`), p: `<b>${L(`À faire ${fois(r.fois)}.`, `Do it ${fois(r.fois)}.`)}</b> ${autour}` };
}
/** La même chose en une ligne. */
export const court = (b: Bloc[]) => { const r = D.resume(b); return !r.course ? L(`Marcher ${r.min} min`, `Walk ${r.min} min`) : r.vite ? L(`Courir ${r.course} min, ${r.vite} accélérations`, `Run ${r.course} min, ${r.vite} pick-ups`) : r.fois === 1 ? L(`Courir ${r.course} min sans s’arrêter`, `Run ${r.course} min without stopping`) : !r.egales ? L(`Courir ${r.morceaux.join(', ')} min`, `Run ${r.morceaux.join(', ')} min`) : L(`Courir ${r.course} min, marcher ${r.marche} min, ${r.fois} fois`, `Run ${r.course} min, walk ${r.marche} min, ${r.fois} times`); };
/** Le déroulé, étape par étape. */
export function deroule(b: Bloc[]): string {
  const r = D.resume(b), l: [string, string, string?][] = [];
  if (!r.course) l.push([`${r.min} min`, L('Marche d’un bon pas', 'Brisk walking')]);
  else {
    l.push([`${r.avant} min`, L('Marche, pour t’échauffer', 'Walking, to warm up')]);
    if (r.vite) l.push([`${b[1].min} min`, L('Course tranquille', 'Easy running'), 'c'], [`5 ${L('fois', 'times')}`, L('20 secondes un peu plus vite, puis 1 min 40 tranquille', '20 seconds a little faster, then 1 min 40 easy'), 'c']);
    else if (r.fois === 1) l.push([`${r.course} min`, L('Course tranquille, sans t’arrêter', 'Easy running, without stopping'), 'c']);
    else if (r.egales) l.push([`${fois(r.fois)}`, L(`${mn(r.course)} de course, puis ${mn(r.marche)} de marche`, `${mn(r.course)} of running, then ${mn(r.marche)} of walking`), 'c']);
    else r.morceaux.forEach((m, i) => l.push([`${m} min`, i ? L(`Course, après ${mn(r.marche)} de marche`, `Running, after ${mn(r.marche)} of walking`) : L('Course tranquille', 'Easy running'), 'c']));
    l.push([`${r.apres} min`, L('Marche, pour finir', 'Walking, to finish')]);
  }
  return `<ol class="der">${l.map(([t, x, c]) => `<li class="${c || ''}"><b>${t}</b><span>${x}</span></li>`).join('')}</ol>`;
}
export const chiffres = (l: [string, string][]) => `<dl class="fait">${l.map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
export const quand = (t: number, now = Date.now()) => { const n = D.ecartJours(now, t); return n === 0 ? L('aujourd’hui', 'today') : n === 1 ? L('demain', 'tomorrow') : n > 0 && n < 7 ? new Date(t).toLocaleDateString(loc(), { weekday: 'long' }) : jourLong(t); };
export const jourLong = (t: number) => new Date(t).toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' });
export const jourCourt = (t: number) => new Date(t).toLocaleDateString(loc(), { day: 'numeric', month: 'long' });
export const km = (n: number) => `${n.toLocaleString(loc(), { maximumFractionDigits: n < 10 ? 2 : 1 })} km`;
export const parKm = (s: number) => { const m = Math.floor(s / 60), r = s % 60; return `${m}\u00a0min${r ? `\u00a0${String(r).padStart(2, '0')}` : ''}`; };
/** Une séance passée, en une ligne. */
export const faite = (f: D.Faite) => [duree(f.min), f.km ? km(f.km) : '', f.long ? L(`${f.long} min sans marcher`, `${f.long} min without walking`) : '', f.libre ? (f.libre === 'marche' ? L('marche', 'walk') : L('course libre', 'free run')) : f.compte || f.marche ? '' : L('arrêtée avant la fin', 'stopped early')].filter(Boolean).join(' · ');
