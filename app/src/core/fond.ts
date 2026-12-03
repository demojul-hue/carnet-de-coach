// Fond de l'appli : clair par défaut, la personne choisit dans Moi (clé coach-fond).
// Les couleurs viennent du prototype Tempo v2 ; « nuit » est le seul fond sombre.

export const FONDS = [
  { id: 'papier', nom: 'Papier', c: '#EFEDE6', sombre: false },
  { id: 'craie', nom: 'Craie', c: '#F7F6F2', sombre: false },
  { id: 'sable', nom: 'Sable', c: '#E9E1D3', sombre: false },
  { id: 'beton', nom: 'Béton', c: '#E3E4E1', sombre: false },
  { id: 'sauge', nom: 'Sauge', c: '#E1E7DE', sombre: false },
  { id: 'nuit', nom: 'Nuit', c: '#0E1118', sombre: true },
] as const;

export type FondId = (typeof FONDS)[number]['id'];
export const FOND_KEY = 'coach-fond';
export const FOND_DEFAUT: FondId = 'papier';

/** Fond à appliquer : la valeur enregistrée si elle est connue, sinon le fond clair par défaut. */
export function fondValide(v: unknown): FondId {
  return FONDS.some((f) => f.id === v) ? (v as FondId) : FOND_DEFAUT;
}

/** Thème de couleurs qui va avec le fond. */
export function themeDuFond(id: FondId): 'light' | 'dark' {
  return FONDS.find((f) => f.id === id)?.sombre ? 'dark' : 'light';
}
