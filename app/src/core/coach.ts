// Le coach parle : des phrases courtes tirées de tes vrais chiffres (verdict du jour, séance, charge, météo, pause, nouveautés).
// Aucune phrase n'est inventée : chacune a sa condition, et sans donnée suffisante le coach le dit au lieu de rassurer.
import type { Verdict } from './dispo';
import type { Suivi } from './suivi';

export interface Parole { id: string; texte: string; ton: 'ok' | 'warn' | 'info' }
export interface CoachIn {
  verdict: Verdict;
  hasPlan: boolean;
  /** séance du jour au plan, ou null. */
  seance: { titre: string; repos: boolean; min: number | null; km: number; faite?: boolean } | null;
  /** jours depuis la dernière sortie. */
  joursSansCourir: number | null;
  acwr: number | null;
  /** la météo du jour demande de ralentir. */
  chaud: boolean;
}

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Les phrases du jour, de la plus importante à la moins importante. */
export function paroles(x: CoachIn): Parole[] {
  const out: Parole[] = [];
  if (x.verdict === 'repos') out.push({ id: 'verdict', ton: 'warn', texte: 'Ton corps accumule de la fatigue : repose-toi ou marche. La séance attendra.' });
  else if (x.verdict === 'doucement') out.push({ id: 'verdict', ton: 'warn', texte: 'Un peu de fatigue : si tu cours aujourd’hui, reste en footing facile.' });
  else if (x.verdict === 'pret' && !x.seance?.faite) out.push({ id: 'verdict', ton: 'ok', texte: 'Tu es frais : c’est un bon jour pour courir.' });
  else out.push({ id: 'verdict', ton: 'info', texte: 'Je manque encore de recul : quelques semaines de sorties et je pourrai estimer ta fraîcheur.' });
  if (!x.hasPlan) out.push({ id: 'objectif', ton: 'info', texte: 'Ajoute ta prochaine course : je construirai ton plan à partir de sa date.' });
  else if (x.seance?.faite) out.push({ id: 'seance', ton: 'ok', texte: 'Ta sortie du jour est faite : place à la récupération. Mange, bois, dors, la suite du plan s’ajuste.' });
  else if (x.seance?.repos) out.push({ id: 'seance', ton: 'info', texte: 'Aujourd’hui, c’est repos : c’est pendant le repos que ton corps s’adapte.' });
  else if (x.seance) out.push({ id: 'seance', ton: 'info', texte: 'Ta séance du jour est prête : touche-la pour voir pourquoi et comment la faire.' });
  if (fin(x.acwr) && x.acwr > 1.5) out.push({ id: 'charge', ton: 'warn', texte: 'Ta charge a grimpé vite cette semaine : mets un jour facile avant la prochaine séance dure.' });
  if (x.chaud) out.push({ id: 'chaleur', ton: 'warn', texte: 'Il fera chaud : vise l’effort ressenti plutôt que l’allure.' });
  if (fin(x.joursSansCourir) && x.joursSansCourir >= 5) out.push({ id: 'pause', ton: 'info', texte: `Cela fait ${Math.round(x.joursSansCourir)} jours sans sortie : une sortie facile de 20 min relance la machine.` });
  return out;
}

/** Ce qui est arrivé depuis la dernière visite ; null à la première visite ou sans nouvelle sortie. */
export function nouveautes(dejaVu: number | null, runs: Array<{ date: number; km: number }>, fmt: (v: number) => string = (v) => String(Math.round(v * 10) / 10).replace('.', ',')): Parole | null {
  if (!fin(dejaVu)) return null;
  const n = runs.filter((r) => r.date > dejaVu);
  if (!n.length) return null;
  const km = fmt(n.reduce((s, r) => s + (fin(r.km) ? r.km : 0), 0));
  return { id: 'nouveau', ton: 'ok', texte: n.length === 1 ? `1 nouvelle sortie depuis ta dernière visite, ${km} km au total.` : `${n.length} nouvelles sorties depuis ta dernière visite, ${km} km au total.` };
}

/** Les phrases du coach pour le mode débutant, tirées du suivi du plan (voir core/suivi.ts). */
export function parolesDebutant(s: Suivi): Parole[] {
  const out: Parole[] = [];
  if (s.proposition?.raison === 'manquee') out.push({ id: 'manquee', ton: 'info', texte: 'La semaine dernière a été légère. Si tu veux, on la refait pour repartir sur de bonnes bases.' });
  else if (s.proposition?.raison === 'dure') out.push({ id: 'dure', ton: 'info', texte: 'La semaine dernière était dure pour toi. On peut la refaire plus tranquillement, si tu veux.' });
  if (s.fini) out.push({ id: 'fini', ton: 'ok', texte: 'Ton plan est terminé : bravo ! Tu peux te fixer un nouvel objectif.' });
  else if (s.avant) out.push({ id: 'avant', ton: 'info', texte: 'Ton plan commence lundi : repose-toi, prépare tes chaussures et tes vêtements.' });
  else if (s.faiteAujourdhui) out.push({ id: 'faite', ton: 'ok', texte: 'Séance faite, bravo ! Le repos fait partie du plan.' });
  else if (s.aujourdhui) out.push({ id: 'seance', ton: 'info', texte: `Aujourd’hui, séance de ${s.aujourdhui.minutes} min : reste à une allure où tu peux parler.` });
  else out.push({ id: 'repos', ton: 'info', texte: 'Pas de séance aujourd’hui : ton corps se renforce quand il se repose.' });
  if (s.serie >= 2) out.push({ id: 'serie', ton: 'ok', texte: `${s.serie} semaines d’affilée : tu es régulier, c’est ça qui fait progresser.` });
  return out;
}
