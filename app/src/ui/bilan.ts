// Bilan de l'athlète sur le téléphone : réponses, point hebdomadaire, effets sur le plan.
// Les réponses sont gardées ici (localStorage) ; l'appli installée les chiffre et les garde aussi sur le serveur
// avec le compte (pwa/health.ts), pour les retrouver sur un autre téléphone.
import { store } from '../core/util';
import { effectsOf, type Answers, type Check, type Effects } from '../core/anamnese';

export const ANAM_KEY = 'coach-anam', CHECKS_KEY = 'coach-checks';
export const getAnswers = (): Answers => (store.get(ANAM_KEY) as Answers) || {};
export const getChecks = (): Check[] => (store.get(CHECKS_KEY) as Check[]) || [];
const listeners: Array<() => void> = [];
/** Appelé après chaque changement (plan à recalculer, envoi chiffré au serveur). */
export const onBilanChange = (f: () => void) => { listeners.push(f); };
export function saveAnswers(a: Answers, opts: { silent?: boolean } = {}) {
  store.set(ANAM_KEY, { ...a, _at: Date.now() });
  if (!opts.silent) listeners.forEach((f) => { try { f(); } catch (e) { console.warn(e); } });
}
export function addCheck(q: Check['q']) {
  const list = getChecks().filter((c) => Date.now() - c.at < 120 * 86400e3); list.push({ at: Date.now(), q });
  store.set(CHECKS_KEY, list); listeners.forEach((f) => { try { f(); } catch (e) { console.warn(e); } });
}
export const bilanDone = () => !!getAnswers()._done;
export function sex(): 'M' | 'F' {
  const el = document.getElementById('pSex') as HTMLSelectElement | null; const p = store.get('coach-profile') as Record<string, string> | null;
  return ((el && el.value) || (p && p.pSex) || 'M') === 'F' ? 'F' : 'M';
}
export function bilanEffects(today = Date.now()): Effects { return effectsOf(getAnswers(), { sex: sex() }, today, getChecks()); }
