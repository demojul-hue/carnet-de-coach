// Bibliothèque d'exercices de musculation (Plan › Muscu). Module pur.
// Chaque exercice : muscles principaux (une série compte 1) et secondaires (une série compte 0,5, comme dans Pelland 2024),
// matériel nécessaire, schéma de mouvement (pour proposer un remplaçant), pas de charge, gênes articulaires qui le
// déconseillent, et la consigne technique lue par la voix.

export type Muscle = 'pecs' | 'dos' | 'epaules' | 'biceps' | 'triceps' | 'quadriceps' | 'ischios' | 'fessiers' | 'mollets' | 'abdos';
export const MUSCLES: [Muscle, string][] = [['pecs', 'Pectoraux'], ['dos', 'Dos'], ['epaules', 'Épaules'], ['biceps', 'Biceps'], ['triceps', 'Triceps'], ['quadriceps', 'Quadriceps'], ['ischios', 'Ischios'], ['fessiers', 'Fessiers'], ['mollets', 'Mollets'], ['abdos', 'Abdos']];
export const JAMBES: Muscle[] = ['quadriceps', 'ischios', 'fessiers', 'mollets'];

/** Matériel : B barre et rack, H haltères, M machines guidées, P poulie, Bc banc, T barre de traction. */
export type Eq = 'B' | 'H' | 'M' | 'P' | 'Bc' | 'T';
export type Gene = 'epaule' | 'dos' | 'genou' | 'coude';
export type Pattern = 'squat' | 'charniere' | 'fente' | 'poussee_h' | 'poussee_v' | 'tirage_h' | 'tirage_v' | 'pec_iso' | 'epaule_lat' | 'epaule_arr' | 'biceps' | 'triceps' | 'quad_iso' | 'ischio_iso' | 'fessier' | 'mollet' | 'abdos';

export interface Exo {
  id: string; nom: string; m: Muscle[]; s: Muscle[]; eq: Eq[]; pat: Pattern; poly: boolean;
  /** pas de charge en kg (0 : poids du corps, on progresse en répétitions) */
  inc: number; barre?: boolean; pdc?: boolean; gene?: Gene[]; cue: string;
  /** charge par main (haltères) : la voix dit « par main » */
  parMain?: boolean;
}

const X = (id: string, nom: string, pat: Pattern, m: Muscle[], s: Muscle[], eq: Eq[], o: Partial<Exo> & { cue: string }): Exo =>
  ({ id, nom, pat, m, s, eq, poly: false, inc: 2.5, ...o });

export const EXOS: Exo[] = [
  // squat
  X('squat', 'Squat à la barre', 'squat', ['quadriceps', 'fessiers'], ['ischios', 'abdos'], ['B'], { poly: true, barre: true, gene: ['dos'], cue: 'Gaine le ventre, descends en poussant les genoux vers l’extérieur, remonte en gardant le dos droit.' }),
  X('presse', 'Presse à cuisses', 'squat', ['quadriceps', 'fessiers'], ['ischios'], ['M'], { poly: true, inc: 5, cue: 'Le bas du dos reste collé au dossier ; descends jusqu’à 90 degrés aux genoux, sans verrouiller en haut.' }),
  X('hack', 'Hack squat', 'squat', ['quadriceps', 'fessiers'], [], ['M'], { poly: true, inc: 5, cue: 'Pieds à largeur de hanches, descends lentement, remonte en poussant dans tout le pied.' }),
  X('goblet', 'Squat goblet', 'squat', ['quadriceps', 'fessiers'], ['abdos'], ['H'], { poly: true, inc: 2, cue: 'Haltère contre la poitrine, coudes entre les genoux, buste droit.' }),
  X('squat-pdc', 'Squat lent au poids du corps', 'squat', ['quadriceps', 'fessiers'], [], [], { poly: true, inc: 0, pdc: true, cue: 'Trois secondes pour descendre, une seconde en bas, remonte.' }),
  // charnière de hanche
  X('sdt-roumain', 'Soulevé de terre roumain', 'charniere', ['ischios', 'fessiers'], ['dos'], ['B'], { poly: true, barre: true, gene: ['dos'], cue: 'Genoux légèrement fléchis, pousse les fesses en arrière, la barre glisse le long des cuisses, dos plat.' }),
  X('souleve', 'Soulevé de terre', 'charniere', ['ischios', 'fessiers', 'dos'], ['quadriceps', 'abdos'], ['B'], { poly: true, barre: true, inc: 5, gene: ['dos'], cue: 'Barre au-dessus du milieu du pied, dos plat, pousse le sol avec les jambes puis termine avec les hanches.' }),
  X('sdt-roumain-h', 'Soulevé de terre roumain aux haltères', 'charniere', ['ischios', 'fessiers'], ['dos'], ['H'], { poly: true, inc: 2, parMain: true, gene: ['dos'], cue: 'Fesses en arrière, haltères près des jambes, dos plat ; remonte en serrant les fessiers.' }),
  X('sdt-1j', 'Soulevé de terre sur une jambe', 'charniere', ['ischios', 'fessiers'], [], [], { poly: true, inc: 0, pdc: true, cue: 'Bascule le buste en tendant la jambe arrière, hanches de niveau, remonte lentement.' }),
  // fentes
  X('bulgare', 'Squat bulgare aux haltères', 'fente', ['quadriceps', 'fessiers'], ['ischios'], ['H', 'Bc'], { poly: true, inc: 2, parMain: true, gene: ['genou'], cue: 'Pied arrière sur le banc, descends droit, le genou avant suit la pointe du pied.' }),
  X('fente-marchee', 'Fentes marchées aux haltères', 'fente', ['quadriceps', 'fessiers'], ['ischios'], ['H'], { poly: true, inc: 2, parMain: true, gene: ['genou'], cue: 'Grand pas, le genou arrière frôle le sol, pousse avec le talon avant.' }),
  X('bulgare-pdc', 'Squat bulgare au poids du corps', 'fente', ['quadriceps', 'fessiers'], [], [], { poly: true, inc: 0, pdc: true, gene: ['genou'], cue: 'Pied arrière sur une chaise, descends lentement, garde le buste droit.' }),
  // poussée horizontale
  X('dc', 'Développé couché', 'poussee_h', ['pecs'], ['triceps', 'epaules'], ['B', 'Bc'], { poly: true, barre: true, gene: ['epaule'], cue: 'Omoplates serrées, pieds ancrés, la barre touche le bas des pectoraux, pousse en expirant.' }),
  X('dc-h', 'Développé couché aux haltères', 'poussee_h', ['pecs'], ['triceps', 'epaules'], ['H', 'Bc'], { poly: true, inc: 2, parMain: true, cue: 'Omoplates serrées, descends les haltères au niveau de la poitrine, coudes à 45 degrés.' }),
  X('dc-incline', 'Développé incliné aux haltères', 'poussee_h', ['pecs', 'epaules'], ['triceps'], ['H', 'Bc'], { poly: true, inc: 2, parMain: true, cue: 'Banc à 30 degrés, descends jusqu’au haut de la poitrine, pousse vers le plafond.' }),
  X('chest-press', 'Presse pectoraux à la machine', 'poussee_h', ['pecs'], ['triceps', 'epaules'], ['M'], { poly: true, inc: 5, cue: 'Poignées à hauteur de poitrine, pousse sans décoller les omoplates du dossier.' }),
  X('pompes', 'Pompes', 'poussee_h', ['pecs'], ['triceps', 'epaules', 'abdos'], [], { poly: true, inc: 0, pdc: true, cue: 'Corps gainé comme une planche, la poitrine frôle le sol, coudes à 45 degrés.' }),
  // poussée verticale
  X('militaire', 'Développé militaire', 'poussee_v', ['epaules'], ['triceps', 'abdos'], ['B'], { poly: true, barre: true, gene: ['epaule', 'dos'], cue: 'Debout, fessiers serrés, pousse la barre au-dessus de la tête, passe la tête sous la barre en haut.' }),
  X('dev-epaules-h', 'Développé épaules aux haltères', 'poussee_v', ['epaules'], ['triceps'], ['H', 'Bc'], { poly: true, inc: 2, parMain: true, gene: ['epaule'], cue: 'Assis, dos contre le banc, pousse les haltères au-dessus de la tête sans cambrer.' }),
  X('dev-epaules-m', 'Développé épaules à la machine', 'poussee_v', ['epaules'], ['triceps'], ['M'], { poly: true, inc: 5, cue: 'Dos collé au dossier, pousse sans verrouiller les coudes.' }),
  X('pompes-piquees', 'Pompes piquées', 'poussee_v', ['epaules'], ['triceps'], [], { poly: true, inc: 0, pdc: true, gene: ['epaule'], cue: 'Fesses hautes, la tête descend entre les mains, pousse le sol.' }),
  // tirage vertical
  X('tractions', 'Tractions', 'tirage_v', ['dos'], ['biceps'], ['T'], { poly: true, inc: 2.5, pdc: true, cue: 'Pars bras tendus, tire les coudes vers les hanches, menton au-dessus de la barre.' }),
  X('tirage-vertical', 'Tirage vertical à la poulie', 'tirage_v', ['dos'], ['biceps'], ['P'], { poly: true, inc: 5, cue: 'Poitrine sortie, tire la barre vers le haut de la poitrine en serrant les omoplates.' }),
  // tirage horizontal
  X('rowing', 'Rowing à la barre', 'tirage_h', ['dos'], ['biceps', 'epaules'], ['B'], { poly: true, barre: true, gene: ['dos'], cue: 'Buste penché, dos plat, tire la barre vers le nombril.' }),
  X('rowing-h', 'Rowing haltère à un bras', 'tirage_h', ['dos'], ['biceps'], ['H', 'Bc'], { poly: true, inc: 2, cue: 'Main et genou sur le banc, tire l’haltère vers la hanche, sans tourner le buste.' }),
  X('tirage-horizontal', 'Tirage horizontal à la poulie', 'tirage_h', ['dos'], ['biceps', 'epaules'], ['P'], { poly: true, inc: 5, cue: 'Buste droit, tire la poignée vers le ventre, serre les omoplates une seconde.' }),
  X('rowing-m', 'Rowing à la machine', 'tirage_h', ['dos'], ['biceps'], ['M'], { poly: true, inc: 5, cue: 'Poitrine contre l’appui, tire les coudes en arrière, contrôle le retour.' }),
  X('rowing-inverse', 'Rowing inversé', 'tirage_h', ['dos'], ['biceps'], ['T'], { poly: true, inc: 0, pdc: true, cue: 'Sous une barre basse, corps gainé, tire la poitrine vers la barre.' }),
  X('rowing-table', 'Rowing sous une table', 'tirage_h', ['dos'], ['biceps'], [], { poly: true, inc: 0, pdc: true, cue: 'Allongé sous une table solide, mains au bord, corps gainé, tire la poitrine vers le plateau.' }),
  // isolation haut du corps
  X('ecarte-poulie', 'Écarté à la poulie', 'pec_iso', ['pecs'], [], ['P'], { inc: 2.5, gene: ['epaule'], cue: 'Bras légèrement fléchis, ramène les mains devant toi comme pour serrer un arbre.' }),
  X('pec-deck', 'Pec deck', 'pec_iso', ['pecs'], [], ['M'], { inc: 5, cue: 'Coudes à hauteur d’épaules, serre les pectoraux une seconde au centre.' }),
  X('ecarte-h', 'Écarté aux haltères', 'pec_iso', ['pecs'], [], ['H', 'Bc'], { inc: 2, parMain: true, gene: ['epaule'], cue: 'Ouvre les bras lentement, sans descendre plus bas que le banc.' }),
  X('elev-lat', 'Élévations latérales', 'epaule_lat', ['epaules'], [], ['H'], { inc: 1, parMain: true, cue: 'Monte les haltères sur les côtés jusqu’aux épaules, coudes devant, sans élan.' }),
  X('elev-lat-p', 'Élévations latérales à la poulie', 'epaule_lat', ['epaules'], [], ['P'], { inc: 1.25, cue: 'Câble devant toi, monte le bras sur le côté jusqu’à l’épaule, redescends lentement.' }),
  X('face-pull', 'Face pull', 'epaule_arr', ['epaules'], ['dos'], ['P'], { inc: 2.5, cue: 'Corde à hauteur des yeux, tire vers le front en ouvrant les coudes, pouces vers l’arrière.' }),
  X('oiseau', 'Oiseau aux haltères', 'epaule_arr', ['epaules'], ['dos'], ['H'], { inc: 1, parMain: true, cue: 'Buste penché, ouvre les bras sur les côtés, pense à écarter les mains.' }),
  X('reverse-deck', 'Pec deck inversé', 'epaule_arr', ['epaules'], ['dos'], ['M'], { inc: 5, cue: 'Poitrine contre l’appui, ouvre les bras en arrière, sans hausser les épaules.' }),
  X('curl-h', 'Curl aux haltères', 'biceps', ['biceps'], [], ['H'], { inc: 1, parMain: true, cue: 'Coudes collés au corps, monte en tournant les paumes vers le plafond, descends en 2 secondes.' }),
  X('curl-barre', 'Curl à la barre', 'biceps', ['biceps'], [], ['B'], { inc: 2.5, gene: ['coude'], cue: 'Coudes fixes, monte sans balancer le buste, descends lentement.' }),
  X('curl-poulie', 'Curl à la poulie', 'biceps', ['biceps'], [], ['P'], { inc: 2.5, cue: 'Coudes fixes, serre les biceps en haut, contrôle la descente.' }),
  X('curl-marteau', 'Curl marteau', 'biceps', ['biceps'], [], ['H'], { inc: 1, parMain: true, cue: 'Pouces vers le haut, coudes collés, monte et descends sans élan.' }),
  X('ext-poulie', 'Extension des triceps à la poulie', 'triceps', ['triceps'], [], ['P'], { inc: 2.5, cue: 'Coudes collés au corps, tends complètement les bras, remonte lentement.' }),
  X('barre-front', 'Barre au front', 'triceps', ['triceps'], [], ['B', 'Bc'], { inc: 2.5, gene: ['coude'], cue: 'Coudes pointés vers le plafond, descends la barre vers le front, tends les bras.' }),
  X('ext-nuque', 'Extension nuque à l’haltère', 'triceps', ['triceps'], [], ['H'], { inc: 2, gene: ['epaule', 'coude'], cue: 'Haltère derrière la tête, coudes serrés, tends les bras vers le plafond.' }),
  X('pompes-serrees', 'Pompes mains serrées', 'triceps', ['triceps'], ['pecs'], [], { inc: 0, pdc: true, gene: ['coude'], cue: 'Mains sous les épaules, coudes le long du corps, descends lentement.' }),
  // isolation bas du corps
  X('leg-ext', 'Leg extension', 'quad_iso', ['quadriceps'], [], ['M'], { inc: 5, cue: 'Tends les jambes, serre les quadriceps une seconde en haut, descends en 2 secondes.' }),
  X('leg-curl', 'Leg curl', 'ischio_iso', ['ischios'], [], ['M'], { inc: 5, cue: 'Hanches collées, ramène les talons vers les fesses, contrôle le retour.' }),
  X('pont-ischio', 'Pont ischios talons au sol', 'ischio_iso', ['ischios'], ['fessiers'], [], { inc: 0, pdc: true, cue: 'Talons loin des fesses, monte le bassin en poussant dans les talons.' }),
  X('hip-thrust', 'Hip thrust à la barre', 'fessier', ['fessiers'], ['ischios'], ['B', 'Bc'], { poly: true, barre: true, inc: 5, cue: 'Haut du dos sur le banc, menton rentré, pousse les hanches au plafond et serre les fessiers.' }),
  X('hip-thrust-h', 'Hip thrust à l’haltère', 'fessier', ['fessiers'], ['ischios'], ['H', 'Bc'], { poly: true, inc: 2, cue: 'Haltère sur les hanches, pousse vers le plafond, serre les fessiers une seconde.' }),
  X('pont-1j', 'Pont fessier sur une jambe', 'fessier', ['fessiers'], ['ischios'], [], { inc: 0, pdc: true, cue: 'Une jambe tendue, pousse dans le talon au sol, bassin bien à plat.' }),
  X('mollets-m', 'Mollets debout à la machine', 'mollet', ['mollets'], [], ['M'], { inc: 5, cue: 'Descends le talon au plus bas, pause, monte sur la pointe le plus haut possible.' }),
  X('mollets-h', 'Mollets sur une jambe avec haltère', 'mollet', ['mollets'], [], ['H'], { inc: 2, cue: 'Sur une marche, talon bas, monte sur la pointe, une seconde en haut.' }),
  X('mollets-pdc', 'Mollets sur une marche', 'mollet', ['mollets'], [], [], { inc: 0, pdc: true, cue: 'Talons dans le vide, monte lentement sur la pointe, redescends au plus bas.' }),
  // abdos
  X('releve-jambes', 'Relevés de jambes suspendu', 'abdos', ['abdos'], [], ['T'], { inc: 0, pdc: true, gene: ['dos'], cue: 'Suspendu, enroule le bassin pour monter les genoux, sans balancer.' }),
  X('crunch-poulie', 'Crunch à la poulie', 'abdos', ['abdos'], [], ['P'], { inc: 2.5, cue: 'À genoux, enroule le buste vers les cuisses en expirant, les hanches ne bougent pas.' }),
  X('crunch-inverse', 'Crunch inversé', 'abdos', ['abdos'], [], [], { inc: 0, pdc: true, cue: 'Sur le dos, ramène les genoux vers la poitrine en décollant le bassin, redescends lentement.' }),
  X('dead-bug', 'Dead bug', 'abdos', ['abdos'], [], [], { inc: 0, pdc: true, gene: [], cue: 'Bas du dos plaqué au sol, tends bras et jambe opposés lentement, en expirant.' }),
];
export const EXO: Record<string, Exo> = Object.fromEntries(EXOS.map((e) => [e.id, e]));

export type Materiel = 'salle' | 'base' | 'maison' | 'pdc';
export const MATERIEL: Record<Materiel, Eq[]> = { salle: ['B', 'H', 'M', 'P', 'Bc', 'T'], base: ['B', 'H', 'P', 'Bc', 'T'], maison: ['H', 'Bc', 'T'], pdc: ['T'] };

/** Exercices faisables avec ce matériel et sans gêne déclarée, pour un schéma de mouvement, dans l'ordre de préférence. */
export function possibles(pat: Pattern, mat: Materiel, genes: Gene[]): Exo[] {
  const eq = new Set(MATERIEL[mat]);
  const ok = EXOS.filter((e) => e.pat === pat && e.eq.every((q) => eq.has(q)));
  const sans = ok.filter((e) => !(e.gene || []).some((g) => genes.includes(g)));
  return sans.length ? sans : [];
}
