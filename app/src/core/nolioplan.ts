// Plan venu de Nolio : quand Nolio est connecté, le plan affiché est celui du calendrier Nolio, à l'identique
// (même date, même nom, même durée ou distance, même séance structurée). Tempo ne l'ajuste pas : il le range
// seulement en semaines pour l'afficher avec les mêmes cartes, et en tire les étapes de la course guidée.

export interface Prevue { id: string; date: string; name: string; sport: string; km: number | null; min: number | null; desc?: string | null; comp?: boolean; workout?: unknown[] }
export interface Etape { kind: string; label: string; distanceM?: number; durationS?: number; paceLow?: number; paceHigh?: number; reps?: number; steps?: Etape[] }
export interface JourN { k: string; title: string; det: string; km: number; min?: number; minSeul?: boolean; z: string; sport?: string; nolio: string[]; steps?: Etape[]; extras?: string[] }
export interface SemaineN { i: number; t: number; phase: string; days: JourN[]; total: number; nolio: true; pc?: unknown }

const DAY = 86400000;
const lundi = (t: number) => { const d = new Date(t); const dow = (d.getUTCDay() + 6) % 7; return Math.floor(t / DAY) * DAY - dow * DAY; };
const QUALITE = /seuil|fraction|interval|vma|vo2|tempo|allure|côte|cote|30\/30|piste|tempo|threshold|hill|pyramide|progressi/i;
const LONGUE = /longue|long run|\blong\b|sortie longue/i;
const RECUP = /récup|recup|recovery|régénér/i;

/** m:ss → secondes. */
const sec = (v: unknown): number | null => { const m = /^(\d+):(\d{2})$/.exec(String(v ?? '')); return m ? +m[1] * 60 + +m[2] : null; };
const qte = (q: unknown, f: Record<string, number>): number | null => { if (!q || typeof q !== 'object') return null; const o = q as { value?: unknown; unit?: string }; const v = +(o.value as number); return Number.isFinite(v) && o.unit && f[o.unit] ? v * f[o.unit] : null; };
const KIND: Record<string, string> = { warmup: 'warmup', cooldown: 'cooldown', work: 'active', max_effort: 'active', ramp_up: 'active', ramp_down: 'active', freeride: 'active', rest: 'recovery' };
const LBL: Record<string, string> = { warmup: 'Échauffement', cooldown: 'Retour au calme', active: 'Effort', recovery: 'Récupération' };

/** Séance structurée Nolio (`workout`) → étapes de Tempo (course guidée, envoi sur la montre). */
export function etapesDe(w: unknown[] | undefined): Etape[] | null {
  if (!Array.isArray(w) || !w.length) return null;
  const conv = (n: Record<string, unknown>): Etape | null => {
    if (n.kind === 'repeat') { const st = (Array.isArray(n.steps) ? n.steps : []).map((x) => conv(x as Record<string, unknown>)).filter((x): x is Etape => !!x); return st.length ? { kind: 'repeat', label: 'Répétitions', reps: Math.max(1, +(n.times as number) || 1), steps: st } : null; }
    if (n.kind !== 'step') return null;
    const kind = KIND[String(n.intensity)] || 'active';
    const e: Etape = { kind, label: LBL[kind] };
    const d = qte(n.distance, { m: 1, km: 1000, mi: 1609.344 }), t = qte(n.duration, { s: 1, min: 60, h: 3600 });
    if (d) e.distanceM = Math.round(d); else if (t) e.durationS = Math.round(t); else return null;
    const tg = Array.isArray(n.targets) ? (n.targets as Array<Record<string, unknown>>).find((x) => x.type === 'raw' && x.unit === '/km') : null;
    if (tg) { const a = sec(tg.value), b = sec(tg.value_max ?? tg.value); if (a && b) { e.paceLow = Math.min(a, b); e.paceHigh = Math.max(a, b); } }
    return e;
  };
  const out = w.map((x) => conv(x as Record<string, unknown>)).filter((x): x is Etape => !!x);
  return out.length ? out : null;
}

/** Résumé lisible d'une séance structurée : « 15 min · 5 × (1000 m · 2 min) · 10 min ». */
export function resume(steps: Etape[] | null): string {
  if (!steps) return '';
  const one = (e: Etape): string => e.kind === 'repeat' ? `${e.reps} × (${(e.steps || []).map(one).join(' · ')})` : e.distanceM ? (e.distanceM >= 1000 ? `${Math.round(e.distanceM / 100) / 10} km` : `${e.distanceM} m`) : `${Math.round((e.durationS || 0) / 60 * 10) / 10} min`;
  return steps.map(one).join(' · ').replace(/\./g, ',');
}

/** Le plan Nolio rangé en semaines (lundi → dimanche), de la semaine en cours à la dernière séance prévue (16 semaines au plus). */
export function planNolio(rows: Prevue[], o: { today: number; easyPace: number }) {
  const t0 = lundi(o.today);
  const futur = rows.filter((r) => r && r.date && Date.parse(r.date + 'T00:00:00Z') >= t0);
  if (!futur.length) return null;
  const last = Math.max(...futur.map((r) => Date.parse(r.date + 'T00:00:00Z')));
  const nW = Math.min(16, Math.floor((lundi(last) - t0) / (7 * DAY)) + 1);
  const W: SemaineN[] = [];
  for (let i = 0; i < nW; i++) {
    const t = t0 + i * 7 * DAY;
    const days: JourN[] = Array.from({ length: 7 }, () => ({ k: 'X', title: 'Repos', det: '', km: 0, z: '', nolio: [] }));
    for (const r of futur.filter((x) => { const d = Date.parse(x.date + 'T00:00:00Z'); return d >= t && d < t + 7 * DAY; })) {
      const k = Math.round((Date.parse(r.date + 'T00:00:00Z') - t) / DAY); const day = days[k];
      const steps = etapesDe(r.workout);
      const km = r.km ?? (r.min && r.sport === 'run' ? Math.round((r.min * 60) / o.easyPace * 10) / 10 : 0);
      const det = [r.desc, resume(steps)].filter(Boolean).join(' — ');
      if (day.k !== 'X' || day.nolio.length) {
        // deuxième séance du jour : gardée telle quelle, à la suite
        day.extras = [...(day.extras || []), [r.name, r.min ? `${r.min} min` : r.km ? `${r.km} km` : ''].filter(Boolean).join(' · ')];
        day.det = [day.det, `+ ${day.extras[day.extras.length - 1]}`].filter(Boolean).join(' ');
        day.nolio.push(r.id);
        if (r.sport === 'run' && day.sport && day.sport !== 'run') Object.assign(day, { k: kDe(r), title: r.name, sport: 'run', km, min: r.min ?? undefined, steps: steps ?? undefined });
        continue;
      }
      Object.assign(day, {
        k: r.comp ? 'R' : kDe(r), title: r.comp ? `Course · ${r.name}` : r.name, det, km: r.sport === 'run' ? km : 0, z: '',
        ...(r.min ? { min: r.min } : {}), ...(r.km == null && r.min ? { minSeul: true } : {}), ...(r.sport !== 'run' ? { sport: ['bike', 'swim'].includes(r.sport) ? r.sport : 'autre' } : {}),
        nolio: [r.id], ...(steps ? { steps } : {}),
      });
    }
    W.push({ i, t, phase: 'nolio', days, total: Math.round(days.reduce((a, d) => a + (d.km || 0), 0) * 10) / 10, nolio: true });
  }
  const comp = futur.find((r) => r.comp);
  return { nolio: true, W, nRuns: Math.round(futur.filter((r) => r.sport === 'run').length / Math.max(1, nW)), course: comp ? { name: comp.name, date: comp.date, km: comp.km } : null };
}
function kDe(r: Prevue): string {
  if (r.sport !== 'run') return 'E';
  if (LONGUE.test(r.name) || (r.min ?? 0) >= 95) return 'L';
  if (RECUP.test(r.name)) return 'E';
  return QUALITE.test(r.name) ? 'Q' : 'E';
}
