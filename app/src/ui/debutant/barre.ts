// La séance en un coup d'œil : une barre où chaque bloc (marche, course) a la largeur de sa durée.
import type { Seance } from '../../core/beginner';

export function barreSeance(s: Seance): string {
  const total = s.blocs.reduce((a, b) => a + b.min, 0);
  if (!total) return '';
  const cls = { marche: 'bs-marche', course: 'bs-course', libre: 'bs-libre' } as const;
  return `<div class="bs" aria-hidden="true">${s.blocs.map((b) => `<i class="${cls[b.type]}" style="width:${Math.round((b.min / total) * 1000) / 10}%"></i>`).join('')}</div>`;
}
