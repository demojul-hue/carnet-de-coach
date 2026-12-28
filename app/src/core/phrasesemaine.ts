// La phrase du coach sous la semaine du plan : écrite d'après les séances de cette semaine-là, jamais d'après un plan type.
// (Avant : phrases du prototype, « VO2 max, seuil, allure marathon » même chez une débutante ou une personne cardiaque.)
import type { JourPlan } from './coach-realise.ts';

export interface OptSemaine { passee?: boolean; legere?: boolean; medical?: boolean; affutage?: boolean; /** la semaine suivante est celle de la course */ avantCourse?: boolean }

export function phraseSemaine(days: (JourPlan & { st?: string })[], o: OptSemaine = {}): string {
  const D = (days || []).filter((s) => s && !s.cancel), court = D.filter((s) => s.f !== 'r');
  if (o.passee) {
    const vues = court.filter((s) => s.manual || s.skipped || ['ok', 'mid', 'miss'].includes(s.st || ''));
    if (!vues.length) return court.length ? 'Semaine passée : aucune séance notée.' : 'Semaine passée, sans séance prévue.';
    const faites = vues.filter((s) => !s.skipped && (s.manual || s.st === 'ok' || s.st === 'mid')).length;
    return `Semaine passée : ${faites} séance${faites > 1 ? 's' : ''} faite${faites > 1 ? 's' : ''} sur ${vues.length}.${faites < vues.length ? ' Rien à rattraper.' : ''}`;
  }
  if (o.medical) return 'En attendant l’avis de ton médecin : que du doux, sans course ni intensité.';
  if (D.some((s) => s.f === 'race' && !(s as any).charge)) return 'Semaine de course : peu de kilomètres, juste assez pour garder des jambes vives.';
  const off = D.filter((s) => (s as any).off).length; // jours sans course indiqués dans l'objectif (core/absences.ts)
  if (!court.length) return off ? 'Semaine sans course, comme prévu. Rien à rattraper.' : 'Pas de course cette semaine.';
  if (D.some((s) => /^(Douleur|Blessure|Malade|Rhume)/.test(String(s.adapted || '')))) return 'Semaine adaptée à ce que tu as signalé. Le plus important : ne pas forcer.';
  if (o.affutage) return 'Moins de volume pour arriver frais. L’intensité prévue reste, en petite dose.';
  if (off >= 2 && o.legere) return `Semaine légère autour de tes ${off} jours sans course. Rien à rattraper.`;
  if (court.some((s) => /^Footing de reprise/.test(String(s.t || '')))) return 'Reprise en douceur après tes jours sans course : que du facile, et plus court.';
  if (o.legere) return 'Semaine légère : moins de kilomètres, pour que le corps assimile les semaines précédentes.';
  if (court.some((s) => s.spec?.seq?.some((g: any) => g.k === 'walk'))) return 'Course et marche en alternance : la régularité compte plus que la vitesse.';
  const q = court.filter((s) => s.f === 'q' || s.f === 'v').length, l = court.some((s) => s.f === 'l');
  if (!q) return l ? 'Que du facile cette semaine, sortie longue comprise. Tu dois pouvoir parler en courant.' : 'Que du facile cette semaine. Tu dois pouvoir parler en courant.';
  return `${q === 1 ? 'Une séance de qualité' : q === 2 ? 'Deux séances de qualité' : 'Trois séances de qualité'}${l ? ' et une sortie longue' : ''}. Le reste en facile, pour bien les réussir.`;
}
