// Carte « Vélo et natation » de Progrès › Forme : ce que la montre a enregistré hors course à pied
// et la part de la charge d'entraînement qui en vient.
import { cite } from '../core/sources';
import { DAY, dFmt, esc, nf0, nf1 } from '../core/util';
import type { Autre } from '../core/autres';

type A = { today: number; other?: Autre[]; runs: { date: number; trimp: number }[] };
const hm = (s: number) => { const m = Math.round(s / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; };

export function autresCard(A: A): string {
  const O = (A.other || []).filter((o) => o.date > A.today - 28 * DAY);
  if (!O.length) return '';
  const R = A.runs.filter((r) => r.date > A.today - 28 * DAY);
  const tOther = O.reduce((s, o) => s + (o.trimp || 0), 0), tAll = tOther + R.reduce((s, r) => s + (r.trimp || 0), 0);
  const by = (sp: 'bike' | 'swim' | 'hike') => { const l = O.filter((o) => o.sport === sp); return { n: l.length, s: l.reduce((x, o) => x + o.mov, 0), km: l.reduce((x, o) => x + o.km, 0) }; };
  const b = by('bike'), w = by('swim'), h = by('hike');
  const row = (lbl: string, x: { n: number; s: number; km: number }, unit: 'km' | 'm') => x.n ? `<div><small>${lbl}</small><b class="mono">${hm(x.s)}</b><span class="small muted"><span>${x.n} séance${x.n > 1 ? 's' : ''}</span> · <span>${unit === 'km' ? nf0.format(x.km) + ' km' : nf0.format(x.km * 1000) + ' m'}</span></span></div>` : '';
  const last = O.slice(-5).reverse().map((o) => `<li><span>${esc(dFmt(o.date))}</span> · <span>${({ bike: 'Vélo', swim: 'Natation', hike: 'Randonnée' })[o.sport]}</span> · <span>${hm(o.mov)}</span> · <span>${o.sport === 'swim' ? nf0.format(o.km * 1000) + ' m' : nf1.format(o.km) + ' km'}</span>${o.hrAvg ? ` · <span>${nf0.format(o.hrAvg)} bpm</span>` : ''}</li>`).join('');
  return `<div class="g12"><div class="card s12 autres"><h3>${[b.n && 'Vélo', w.n && 'Natation', h.n && 'Randonnée'].filter(Boolean).length > 1 ? 'Autres sports' : b.n ? 'Vélo' : w.n ? 'Natation' : 'Randonnée'}</h3>
    <p class="cap"><span>Les 4 dernières semaines, lues sur ta montre.</span> <span>Elles comptent dans ta charge d’entraînement (forme, fatigue, fraîcheur), pas dans tes chiffres de course à pied.</span>${cite('banister1991')}</p>
    <div class="ph-kv">${row('Vélo', b, 'km')}${row('Natation', w, 'm')}${row('Randonnée', h, 'km')}<div><small>Part de ta charge</small><b class="mono">${nf0.format(tAll > 0 ? (tOther / tAll) * 100 : 0)} %</b></div></div>
    <ul class="small autres-l">${last}</ul>
    <p class="small muted"><span>Charge du vélo et de la randonnée calculée avec ta fréquence cardiaque moyenne. Pour la natation (fréquence cardiaque peu fiable au poignet dans l’eau) et sans cardio, elle est estimée par la durée : règle de terrain, 80 % (vélo), 85 % (natation) et 50 % (randonnée) de la charge d’une minute de course.</span></p>
  </div></div>`;
}
