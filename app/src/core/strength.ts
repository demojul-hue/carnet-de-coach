// Renforcement musculaire pour coureurs : bibliothèque d'exercices, séances selon la phase du plan,
// illustrations animées (personnage calculé à partir d'angles d'articulations).
//
// Principes (sources dans core/sources.ts) :
//  - force lourde et pliométrie améliorent l'économie de course sans prise de masse gênante
//    (Rønnestad & Mujika 2014 ; Balsalobre-Fernández 2016 ; Blagrove 2018 ; Beattie 2014) ;
//  - 2 séances par semaine pour progresser, 1 pour entretenir (Rønnestad & Mujika 2014) ;
//  - le renforcement réduit les blessures (Lauersen 2014) ;
//  - les jours de séance de qualité (« dur reste dur »), après la course, loin des séances clés du lendemain.

export type Cat = 'force' | 'pliométrie' | 'gainage' | 'prévention' | 'mobilité';
export type Equip = 0 | 1 | 2; // 0 : sans matériel, 1 : haltères ou kettlebell, 2 : salle (barre, banc)
export interface Pose { fx: number; fy: number; sh: number; th: number; tr: number; th2: number; sh2: number; ua: number; fa: number; ua2?: number; fa2?: number; toe?: number; toe2?: number }
export interface Exercise {
  id: string; name: string; cat: Cat; eq: Equip; level: 1 | 2; muscles: string;
  how: string[]; why: string; src: string[];
  poses: [Pose, Pose]; prop?: 'banc' | 'box' | 'haltère' | 'barre' | 'siège' | 'mur'; hold?: boolean;
  /** Exercice sur deux jambes : la seconde jambe suit la première (dessinée en retrait). */
  both?: boolean;
}

// Angles en degrés : 0 = vers la droite, 90 = vers le haut. Pied posé (fx, fy) ; tibia du pied au genou ;
// cuisse du genou à la hanche ; tronc de la hanche aux épaules ; jambe libre et bras partent de la hanche et des épaules.
const STAND: Pose = { fx: 50, fy: 92, sh: 90, th: 90, tr: 90, th2: 270, sh2: 270, ua: 265, fa: 275 };
const P = (o: Partial<Pose>): Pose => ({ ...STAND, ...o });

export const EXERCISES: Exercise[] = [
  // ---------- force
  { id: 'squat-pdc', both: true, name: 'Squat lent au poids du corps', cat: 'force', eq: 0, level: 1, muscles: 'quadriceps, fessiers',
    how: ['Pieds à largeur d’épaules, poids sur tout le pied.', 'Descends en 3 secondes jusqu’aux cuisses parallèles, genoux dans l’axe des orteils.', 'Remonte en poussant le sol.'],
    why: 'La base de la force des jambes : chaque foulée encaisse 2 à 3 fois ton poids.', src: ['blagrove2018'],
    poses: [P({ ua: 0, fa: 0 }), P({ sh: 62, th: 185, tr: 58, ua: 5, fa: 5 })] },
  { id: 'squat-goblet', both: true, name: 'Squat goblet', cat: 'force', eq: 1, level: 1, muscles: 'quadriceps, fessiers, gainage',
    how: ['Haltère tenu contre la poitrine, coudes vers le bas.', 'Descends jusqu’aux cuisses parallèles, dos droit.', 'Remonte en poussant le sol, sans décoller les talons.'],
    why: 'Le squat le plus simple à charger : la charge devant toi garde le dos droit.', src: ['blagrove2018', 'balsalobre2016'],
    poses: [P({ ua: 290, fa: 100 }), P({ sh: 62, th: 185, tr: 62, ua: 300, fa: 95 })], prop: 'haltère' },
  { id: 'squat-barre', both: true, name: 'Squat à la barre', cat: 'force', eq: 2, level: 2, muscles: 'quadriceps, fessiers, gainage',
    how: ['Barre sur le haut du dos, pieds à largeur d’épaules.', 'Descends contrôlé jusqu’aux cuisses parallèles.', 'Charge lourde : il te reste 1 à 2 répétitions en réserve.'],
    why: 'La force lourde (peu de répétitions, charge élevée) améliore l’économie de course sans prendre de masse.', src: ['ronnestad2014', 'balsalobre2016'],
    poses: [P({ ua: 200, fa: 60 }), P({ sh: 64, th: 185, tr: 55, ua: 175, fa: 60 })], prop: 'barre' },
  { id: 'sdl-unipodal', name: 'Soulevé de terre sur une jambe', cat: 'force', eq: 0, level: 1, muscles: 'ischio-jambiers, fessiers, cheville',
    how: ['Sur une jambe, genou légèrement fléchi.', 'Bascule le buste en avant, l’autre jambe part en arrière, dos droit.', 'Reviens en serrant le fessier.'],
    why: 'Renforce l’arrière de la cuisse et la stabilité du bassin sur un appui, comme en course.', src: ['lauersen2014'],
    poses: [P({}), P({ sh: 92, th: 95, tr: 5, th2: 185, sh2: 185, ua: 270, fa: 270 })] },
  { id: 'sdl-roumain', both: true, name: 'Soulevé de terre roumain', cat: 'force', eq: 1, level: 1, muscles: 'ischio-jambiers, fessiers, dos',
    how: ['Haltères le long des cuisses, genoux légèrement fléchis.', 'Pousse les hanches en arrière, dos plat, jusqu’à sentir l’arrière des cuisses.', 'Remonte en poussant les hanches vers l’avant.'],
    why: 'Des ischio-jambiers forts protègent des blessures et donnent de la poussée en fin de foulée.', src: ['blagrove2018', 'lauersen2014'],
    poses: [P({ ua: 270, fa: 270 }), P({ sh: 95, th: 115, tr: 25, ua: 268, fa: 268 })], prop: 'haltère' },
  { id: 'fente-bulgare', name: 'Fente bulgare', cat: 'force', eq: 1, level: 1, muscles: 'quadriceps, fessiers, stabilité de hanche',
    how: ['Pied arrière posé sur un banc, pied avant bien devant.', 'Descends le genou arrière vers le sol, buste droit.', 'Remonte en poussant sur le talon avant. Même nombre de chaque côté.'],
    why: 'Travail sur une jambe : chaque foulée est un appui unipodal. Corrige les écarts entre les deux jambes.', src: ['blagrove2018'],
    poses: [P({ fx: 62, sh: 95, th: 100, th2: 225, sh2: 200, ua: 270, fa: 270 }), P({ fx: 62, sh: 70, th: 160, th2: 250, sh2: 190, ua: 270, fa: 270 })], prop: 'banc' },
  { id: 'step-up', name: 'Montée sur banc', cat: 'force', eq: 0, level: 1, muscles: 'quadriceps, fessiers',
    how: ['Pied entier sur un banc ou une marche haute.', 'Monte sans t’aider du pied resté au sol.', 'Redescends lentement. Même nombre de chaque côté.'],
    why: 'Force unipodale proche du geste de course, faisable partout.', src: ['blagrove2018'],
    poses: [P({ fx: 58, fy: 74, sh: 95, th: 160, tr: 80, th2: 260, sh2: 275 }), P({ fx: 58, fy: 74, sh: 92, th: 92, tr: 88, th2: 300, sh2: 260 })], prop: 'box' },
  { id: 'hip-thrust', both: true, name: 'Pont fessier chargé (hip thrust)', cat: 'force', eq: 1, level: 1, muscles: 'fessiers, ischio-jambiers',
    how: ['Haut du dos sur un banc, charge sur les hanches.', 'Monte les hanches jusqu’à l’alignement épaules-hanches-genoux.', 'Marque une pause en haut, fessiers serrés.'],
    why: 'Les fessiers stabilisent le bassin et propulsent : leur faiblesse est liée à plusieurs blessures du coureur.', src: ['lauersen2014'],
    poses: [P({ fx: 72, sh: 100, th: 210, tr: 170, ua: 300, fa: 0 }), P({ fx: 72, sh: 100, th: 165, tr: 175, ua: 300, fa: 0 })], prop: 'banc' },
  { id: 'mollets', name: 'Mollets debout, sur une jambe', cat: 'force', eq: 0, level: 1, muscles: 'mollets (jumeaux), tendon d’Achille',
    how: ['Sur une marche, avant du pied posé, talon dans le vide.', 'Monte sur la pointe, redescends en 3 secondes sous le niveau de la marche.', 'Ajoute un haltère quand 15 répétitions deviennent faciles.'],
    why: 'Mollets et tendon d’Achille encaissent jusqu’à plusieurs fois ton poids à chaque appui.', src: ['lauersen2014', 'blagrove2018'],
    poses: [P({ th2: 250, sh2: 190, toe: 0 }), P({ fy: 87, th2: 250, sh2: 190, toe: -42 })] },
  { id: 'mollets-assis', both: true, name: 'Mollets genou fléchi (soléaire)', cat: 'force', eq: 1, level: 1, muscles: 'soléaire',
    how: ['Assis, avant du pied sur un support, charge sur les genoux.', 'Monte sur la pointe, redescends lentement.', 'Séries lourdes : 8 à 12 répétitions.'],
    why: 'Le soléaire est le muscle qui travaille le plus en course à pied ; il ne se renforce bien que genou fléchi.', src: ['blagrove2018'],
    poses: [P({ fx: 62, sh: 95, th: 180, tr: 92, ua: 300, fa: 300 }), P({ fx: 62, fy: 87, sh: 95, th: 180, tr: 92, ua: 300, fa: 300, toe: -42 })], prop: 'siège' },
  // ---------- pliométrie
  { id: 'pogo', both: true, name: 'Sauts pogo', cat: 'pliométrie', eq: 0, level: 1, muscles: 'mollets, tendons, réactivité',
    how: ['Petits sauts sur place, chevilles raides.', 'Contact au sol le plus court possible, sur l’avant du pied.', 'Arrête dès que les contacts ralentissent.'],
    why: 'Rend les tendons plus « ressort » : la foulée renvoie mieux l’énergie (meilleure économie).', src: ['blagrove2018', 'beattie2014'],
    poses: [P({ fy: 92 }), P({ fy: 80, ua: 250, fa: 280 })] },
  { id: 'bondissements', name: 'Foulées bondissantes', cat: 'pliométrie', eq: 0, level: 2, muscles: 'fessiers, mollets, coordination',
    how: ['Grandes foulées en l’air, sur 20 à 30 m.', 'Pousse loin derrière, genou avant haut.', 'Récupère en marchant le retour.'],
    why: 'Puissance et raideur du pied à grande amplitude : utile en fin de course et en côte.', src: ['beattie2014', 'blagrove2018'],
    poses: [P({ fx: 40, sh: 70, th: 80, tr: 80, th2: 300, sh2: 250, ua: 330, fa: 30, ua2: 225, fa2: 250 }), P({ fx: 60, fy: 82, sh: 110, th: 100, tr: 82, th2: 220, sh2: 260, ua: 220, fa: 250, ua2: 330, fa2: 30 })] },
  { id: 'sauts-box', both: true, name: 'Sauts sur box', cat: 'pliométrie', eq: 2, level: 1, muscles: 'quadriceps, fessiers, explosivité',
    how: ['Box de 30 à 50 cm devant toi.', 'Saute à pieds joints, réception souple sur la box.', 'Redescends en marchant (pas en sautant).'],
    why: 'Puissance explosive avec peu de chocs : la réception se fait en hauteur.', src: ['beattie2014'],
    poses: [P({ fx: 38, sh: 62, th: 185, tr: 60, ua: 200, fa: 200 }), P({ fx: 62, fy: 66, sh: 75, th: 150, tr: 80, ua: 25, fa: 40 })], prop: 'box' },
  { id: 'drop-jump', both: true, name: 'Drop jump léger', cat: 'pliométrie', eq: 2, level: 2, muscles: 'mollets, tendons, réactivité',
    how: ['Pars d’une box de 20 à 30 cm, laisse-toi tomber.', 'Rebondis aussitôt le plus haut possible, contact très bref.', 'Seulement si les sauts pogo sont maîtrisés.'],
    why: 'La forme la plus efficace de pliométrie pour la raideur des tendons, à réserver aux coureurs habitués.', src: ['blagrove2018', 'beattie2014'],
    poses: [P({ fx: 38, fy: 70 }), P({ fx: 56, fy: 92, sh: 75, th: 120, tr: 80, ua: 240, fa: 260 })], prop: 'box' },
  // ---------- gainage
  { id: 'planche', both: true, name: 'Planche', cat: 'gainage', eq: 0, level: 1, muscles: 'abdominaux, dos', hold: true,
    how: ['Sur les avant-bras et la pointe des pieds.', 'Corps aligné de la tête aux talons, fessiers serrés.', 'Respire normalement. Arrête quand le bassin s’affaisse.'],
    why: 'Un tronc solide garde la posture quand la fatigue arrive en fin de course.', src: ['lauersen2014'],
    poses: [P({ fx: 18, fy: 88, sh: 9, th: 9, tr: 9, ua: 270, fa: 0 }), P({ fx: 18, fy: 88, sh: 10, th: 10, tr: 9, ua: 270, fa: 0 })] },
  { id: 'planche-laterale', both: true, name: 'Planche latérale', cat: 'gainage', eq: 0, level: 1, muscles: 'obliques, moyen fessier', hold: true,
    how: ['Sur un avant-bras, pieds l’un sur l’autre.', 'Hanches hautes, corps aligné.', 'Même durée de chaque côté.'],
    why: 'Stabilise le bassin latéralement : moins de « bascule » de hanche à chaque appui.', src: ['lauersen2014'],
    poses: [P({ fx: 18, fy: 88, sh: 18, th: 18, tr: 18, ua: 270, fa: 0 }), P({ fx: 18, fy: 88, sh: 20, th: 20, tr: 19, ua: 270, fa: 0 })] },
  { id: 'pont-unipodal', name: 'Pont fessier sur une jambe', cat: 'gainage', eq: 0, level: 1, muscles: 'fessiers, ischio-jambiers',
    how: ['Allongé sur le dos, un pied au sol, l’autre jambe tendue.', 'Monte le bassin jusqu’à l’alignement épaule-hanche-genou.', 'Redescends lentement. Même nombre de chaque côté.'],
    why: 'Version sans matériel du pont fessier : stabilité du bassin sur un appui.', src: ['lauersen2014'],
    poses: [P({ fx: 66, sh: 105, th: 200, tr: 180, th2: 20, sh2: 20, ua: 355, fa: 0 }), P({ fx: 66, sh: 105, th: 160, tr: 168, th2: 10, sh2: 10, ua: 340, fa: 355 })] },
  { id: 'copenhague', name: 'Gainage Copenhague', cat: 'gainage', eq: 0, level: 2, muscles: 'adducteurs', hold: true,
    how: ['En planche latérale, jambe du dessus posée sur un banc.', 'Monte les hanches, la jambe du dessous décolle.', 'Commence genou plié sur le banc (version facile).'],
    why: 'Les adducteurs sont souvent oubliés ; leur renforcement prévient les douleurs à l’aine.', src: ['lauersen2014'],
    poses: [P({ fx: 20, fy: 76, sh: 20, th: 20, tr: 20, th2: 196, sh2: 192, ua: 270, fa: 0 }), P({ fx: 20, fy: 74, sh: 22, th: 22, tr: 21, th2: 200, sh2: 200, ua: 270, fa: 0 })], prop: 'banc' },
  // ---------- prévention
  { id: 'tibias', both: true, name: 'Relevés de pointe', cat: 'prévention', eq: 0, level: 1, muscles: 'jambier antérieur (devant du tibia)',
    how: ['Dos au mur, talons à 30 cm du mur.', 'Relève les pointes de pied le plus haut possible.', 'Redescends lentement.'],
    why: 'Renforce le devant de la jambe, souvent en cause dans les douleurs au tibia (périostite).', src: ['lauersen2014'],
    poses: [P({ fx: 46, sh: 100, th: 96, tr: 100 }), P({ fx: 46, sh: 100, th: 96, tr: 100, toe: 35 })], prop: 'mur' },
  { id: 'equilibre', name: 'Équilibre sur un pied, yeux fermés', cat: 'prévention', eq: 0, level: 1, muscles: 'cheville, proprioception', hold: true,
    how: ['Sur un pied, genou souple, 30 à 45 secondes.', 'Ferme les yeux quand c’est facile.', 'Puis sur un coussin ou une serviette pliée.'],
    why: 'Entraîne les réflexes de la cheville : moins d’entorses sur sentier.', src: ['lauersen2014'],
    poses: [P({ th2: 300, sh2: 260, ua: 200, fa: 200, ua2: 340, fa2: 340 }), P({ th2: 300, sh2: 255, ua: 205, fa: 205, ua2: 335, fa2: 335 })] },
  // ---------- trail (cahier du coach, lot 4) : travail excentrique des cuisses pour les descentes
  { id: 'descente-marche', name: 'Descente de marche lente', cat: 'force', eq: 0, level: 1, muscles: 'quadriceps (en freinant), genou',
    how: ['Debout sur une marche, sur une jambe.', 'Descends l’autre talon vers le sol en 3 à 4 secondes, genou dans l’axe du pied.', 'Effleure le sol du talon et remonte. Même nombre de chaque côté.'],
    why: 'Les descentes font travailler la cuisse en freinant (travail excentrique) : c’est ce qui courbature après un trail. On s’y prépare progressivement.', src: ['vernillo2017'],
    poses: [P({ fx: 50, fy: 74, th2: 280, sh2: 270 }), P({ fx: 50, fy: 74, sh: 62, th: 118, tr: 82, th2: 290, sh2: 278 })], prop: 'box' },
  // ---------- mobilité (lot 4, P2.2) : modules courts, avant une séance dure ou un jour facile
  { id: 'balancier', name: 'Balancements de jambe', cat: 'mobilité', eq: 0, level: 1, muscles: 'hanches, ischio-jambiers',
    how: ['Une main contre un mur, debout sur une jambe.', 'Balance l’autre jambe d’avant en arrière, de plus en plus haut, sans forcer.', '10 à 15 balancements, puis de côté devant toi.'],
    why: 'Réveille les hanches avant une séance rapide : mobilité dynamique plutôt qu’étirement tenu.', src: ['behm2016'],
    poses: [P({ th2: 235, sh2: 250, ua: 160, fa: 160 }), P({ th2: 330, sh2: 310, ua: 160, fa: 160 })], prop: 'mur' },
  { id: 'genou-mur', name: 'Cheville genou-au-mur', cat: 'mobilité', eq: 0, level: 1, muscles: 'cheville, mollet, tendon d’Achille',
    how: ['Face au mur, pied avant à une main du mur, talon au sol.', 'Avance le genou jusqu’à toucher le mur sans décoller le talon.', '10 allers-retours par côté ; recule le pied quand c’est facile.'],
    why: 'Une cheville qui plie bien soulage le tendon d’Achille et le genou à chaque appui.', src: ['behm2016'],
    poses: [P({ fx: 62, sh: 72, th: 100, tr: 92, th2: 240, sh2: 245, ua: 10, fa: 10 }), P({ fx: 62, sh: 55, th: 112, tr: 88, th2: 240, sh2: 245, ua: 10, fa: 10 })], prop: 'mur' },
  { id: 'fente-rotation', name: 'Fente avec rotation', cat: 'mobilité', eq: 0, level: 1, muscles: 'hanches, dos',
    how: ['Grande fente avant, genou arrière près du sol.', 'Tourne le buste vers la jambe avant, bras tendus.', '5 par côté, en avançant.'],
    why: 'Ouvre la hanche arrière et fait tourner le haut du dos : la foulée devient plus libre.', src: ['behm2016'],
    poses: [P({ fx: 64, sh: 90, th: 150, tr: 90, th2: 235, sh2: 200, ua: 0, fa: 0 }), P({ fx: 64, sh: 90, th: 150, tr: 90, th2: 235, sh2: 200, ua: 180, fa: 180 })] },
  { id: 'montees-genoux', name: 'Montées de genoux', cat: 'mobilité', eq: 0, level: 1, muscles: 'hanches, pieds',
    how: ['Sur place ou en avançant doucement.', 'Monte un genou à hauteur de hanche, pose l’avant du pied sous toi.', '20 appuis, bras qui accompagnent.'],
    why: 'Coordination et pied actif avant de courir vite.', src: ['behm2016'],
    poses: [P({ th2: 350, sh2: 270, ua: 300, fa: 330 }), P({ th2: 275, sh2: 270, ua: 240, fa: 210 })] },
  { id: 'pied-court', name: 'Pied court (voûte)', cat: 'mobilité', eq: 0, level: 1, muscles: 'muscles de la voûte plantaire', hold: true,
    how: ['Pied nu, assis ou debout.', 'Rapproche la base du gros orteil du talon sans plier les orteils : la voûte se creuse.', 'Tiens 5 secondes, 10 fois par pied.'],
    why: 'Les petits muscles du pied amortissent chaque appui ; les renforcer réduit les blessures du coureur.', src: ['taddei2020'],
    poses: [P({}), P({ toe: 8 })] },
  { id: 'hanche-9090', name: 'Hanche 90/90', cat: 'mobilité', eq: 0, level: 1, muscles: 'hanches (rotation)',
    how: ['Assis au sol, jambe avant et jambe arrière pliées à 90°.', 'Buste droit, penche-toi doucement au-dessus de la jambe avant.', 'Change de côté sans les mains si tu peux. 5 par côté.'],
    why: 'Entretient la rotation de hanche, souvent raide chez les coureurs.', src: ['behm2016'],
    poses: [P({ fx: 38, sh: 0, th: 180, tr: 85, th2: 178, sh2: 125, ua: 250, fa: 270 }), P({ fx: 38, sh: 0, th: 180, tr: 60, th2: 178, sh2: 125, ua: 230, fa: 250 })] },
  { id: 'fente-flechisseur', name: 'Fente du fléchisseur de hanche', cat: 'mobilité', eq: 0, level: 1, muscles: 'avant de la hanche (psoas)', hold: true,
    how: ['Un genou au sol, l’autre pied devant.', 'Serre la fesse du côté du genou au sol et avance doucement le bassin.', 'Tiens 30 secondes par côté, sans cambrer.'],
    why: 'Le devant de la hanche raccourcit quand on reste assis : le détendre libère la foulée.', src: ['behm2016'],
    poses: [P({ fx: 64, sh: 90, th: 180, tr: 90, th2: 250, sh2: 180 }), P({ fx: 64, sh: 80, th: 172, tr: 95, th2: 245, sh2: 180 })] },
];
export const EX: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

/* ------------------------------------------------------------------ séances */
export interface Item { ex: Exercise; dose: string }
export interface Session { key: string; title: string; goal: string; minutes: number; load: string; items: Item[]; src: string[] }
/** Créneau : options du plus au moins équipé ; on prend la meilleure disponible avec le matériel du coureur. */
type Slot = [string[], string, string?]; // [identifiants, dose, dose pour la variante sans charge]
const pick = (ids: string[], eq: Equip, level: 1 | 2, used: Set<string>) => ids.map((id) => EX[id]).find((e) => e && e.eq <= eq && e.level <= level && !used.has(e.id)) || null;
const SESSIONS: Record<string, { title: string; goal: string; minutes: number; load: string; slots: Slot[]; src: string[] }> = {
  'base-A': { title: 'Force générale A', goal: 'Construire la force des jambes et du tronc.', minutes: 35, load: 'Charge moyenne : il te reste 2 à 3 répétitions en réserve. Récupération 90 s.',
    slots: [[['squat-barre', 'squat-goblet', 'squat-pdc'], '3 × 8 à 10', '3 × 15 lentes'], [['sdl-roumain', 'sdl-unipodal'], '3 × 8', '3 × 10 par jambe'], [['mollets'], '3 × 12 par jambe'], [['planche'], '3 × 40 s'], [['pogo'], '2 × 15 sauts']], src: ['blagrove2018', 'lauersen2014'] },
  'base-B': { title: 'Force générale B', goal: 'Force sur une jambe et stabilité du bassin.', minutes: 35, load: 'Charge moyenne : il te reste 2 à 3 répétitions en réserve. Récupération 90 s.',
    slots: [[['fente-bulgare', 'step-up'], '3 × 8 par jambe'], [['step-up'], '2 × 10 par jambe'], [['mollets-assis', 'mollets'], '3 × 12'], [['planche-laterale'], '2 × 30 s par côté'], [['pont-unipodal'], '2 × 10 par jambe'], [['tibias'], '2 × 15']], src: ['blagrove2018', 'lauersen2014'] },
  'spec-A': { title: 'Force lourde et pliométrie A', goal: 'Force maximale : meilleure économie de course sans prise de masse.', minutes: 40, load: 'Lourd : il te reste 1 à 2 répétitions en réserve. Récupération 2 à 3 min.',
    slots: [[['squat-barre', 'squat-goblet', 'squat-pdc'], '4 × 4 à 6', '4 × 12 lentes'], [['sdl-roumain', 'sdl-unipodal'], '3 × 5', '3 × 8 par jambe'], [['mollets-assis', 'mollets'], '3 × 8 lourdes'], [['sauts-box', 'pogo'], '3 × 5', '3 × 15 sauts'], [['planche'], '2 × 45 s']], src: ['ronnestad2014', 'balsalobre2016', 'beattie2014'] },
  'spec-B': { title: 'Force lourde et pliométrie B', goal: 'Puissance sur une jambe et réactivité des tendons.', minutes: 40, load: 'Lourd : il te reste 1 à 2 répétitions en réserve. Récupération 2 à 3 min.',
    slots: [[['fente-bulgare', 'step-up'], '3 × 6 par jambe'], [['hip-thrust', 'pont-unipodal'], '3 × 6', '3 × 12 par jambe'], [['drop-jump', 'pogo'], '3 × 5', '3 × 15 sauts'], [['bondissements', 'pogo'], '3 × 6 foulées', '2 × 15 sauts'], [['copenhague', 'planche-laterale'], '2 × 20 s par côté']], src: ['ronnestad2014', 'beattie2014', 'blagrove2018'] },
  'taper': { title: 'Entretien de la force', goal: 'Garder la force acquise sans fatigue avant la course.', minutes: 20, load: 'Charge lourde mais très peu de séries. Au moins 4 jours avant la course.',
    slots: [[['squat-barre', 'squat-goblet', 'squat-pdc'], '2 × 4', '2 × 10 lentes'], [['mollets'], '2 × 8 par jambe'], [['pogo'], '2 × 10 sauts'], [['planche'], '2 × 30 s']], src: ['ronnestad2014'] },
};
export const SESSION_KEYS = Object.keys(SESSIONS);
/** Exercices de prévention ciblés selon la zone d'une blessure récente (bilan de l'athlète). */
export const FOCUS: Record<string, string[]> = {
  achille: ['mollets-assis', 'mollets'], mollet: ['mollets', 'mollets-assis'], tibia: ['tibias', 'mollets'], pied: ['mollets', 'equilibre'], cheville: ['equilibre', 'mollets'],
  genou: ['step-up', 'planche-laterale'], itb: ['planche-laterale', 'pont-unipodal'], ischio: ['sdl-unipodal', 'pont-unipodal'], hanche: ['copenhague', 'planche-laterale'], dos: ['planche', 'pont-unipodal'],
};
/** Individualisation (cahier du coach, lot 4) : `sauts` faux = pas de pliométrie (course-marche, reprise, blessure, grossesse,
 * santé) ; `spec` = spécialité : 'piste' (jusqu'au 10 km), 'route' (semi, marathon : plus de soléaires, moins de sauts),
 * 'trail' (excentrique des cuisses et cheville). */
export interface RenfoOpts { sauts?: boolean; spec?: 'piste' | 'route' | 'trail' }
export function buildSession(key: string, eq: Equip = 1, level: 1 | 2 = 1, focus: string[] = [], o: RenfoOpts = {}): Session {
  const s = SESSIONS[key]; if (!s) throw new Error('séance inconnue ' + key);
  // jamais deux fois le même exercice : si la variante disponible est déjà dans la séance, le créneau saute
  const used = new Set<string>(); const items: Item[] = [];
  let sauts = 0;
  for (const [ids, dose, light] of s.slots) {
    let ex = pick(ids, eq, level, used); if (!ex) continue;
    if (ex.cat === 'pliométrie') {
      sauts++;
      // sans les prérequis, ou au-delà du premier exercice de sauts pour la route longue : mollets lents à la place
      if (o.sauts === false || (o.spec === 'route' && sauts > 1)) {
        const m = pick(o.spec === 'route' ? ['mollets-assis', 'mollets'] : ['mollets', 'mollets-assis'], eq, 1, used); if (!m) continue;
        used.add(m.id); items.push({ ex: m, dose: '3 × 12, descente en 3 s' }); continue;
      }
    }
    used.add(ex.id);
    const loaded = ex.eq > 0 || ex.id === ids[0]; items.push({ ex, dose: !loaded && light ? light : dose });
  }
  // trail : descente de marche lente et équilibre en fin de séance (hors entretien d'affûtage)
  if (o.spec === 'trail' && key !== 'taper') for (const id of ['descente-marche', 'equilibre']) { const ex = EX[id]; if (!used.has(id)) { used.add(id); items.push({ ex, dose: ex.hold ? '2 × 30 s par pied' : '2 × 8 par jambe, 4 s en descente' }); } }
  // prévention ciblée : jusqu'à 2 exercices de plus pour les zones blessées récemment
  let extra = 0;
  for (const z of focus) { if (extra >= 2) break; const ex = pick(FOCUS[z] || [], eq, 1, used); if (ex) { used.add(ex.id); items.push({ ex, dose: ex.hold ? '2 × 30 s · prévention ciblée' : '2 × 12 · prévention ciblée' }); extra++; } }
  const plus = o.spec === 'trail' && key !== 'taper' ? 6 : 0;
  return { key, title: s.title, goal: s.goal, minutes: s.minutes + extra * 4 + plus, load: eq === 0 ? 'Sans matériel : contrôle la descente (3 s) pour rendre l’exercice exigeant. Il te reste 2 répétitions en réserve.' : s.load, items, src: s.src };
}
/* —— mobilité (cahier du coach, lot 4, P2.2) : modules courts, jamais une séance de plus —— */
export interface Mobilite { key: string; title: string; minutes: number; items: Item[]; src: string[] }
const MOB: Record<string, { title: string; minutes: number; items: [string, string][]; src: string[] }> = {
  avant: { title: 'Mobilité avant séance', minutes: 5, items: [['balancier', '10 + 10 par jambe'], ['genou-mur', '10 par côté'], ['fente-rotation', '5 par côté'], ['montees-genoux', '2 × 20 appuis']], src: ['behm2016'] },
  pieds: { title: 'Pieds et hanches', minutes: 10, items: [['pied-court', '10 × 5 s par pied'], ['equilibre', '2 × 30 s par pied'], ['genou-mur', '10 par côté'], ['hanche-9090', '5 par côté'], ['fente-flechisseur', '30 s par côté'], ['pont-unipodal', '2 × 10 par jambe']], src: ['taddei2020', 'behm2016'] },
};
/** Zones du bilan qui ajoutent un exercice au module (comme FOCUS pour le renfo). */
const MOB_FOCUS: Record<string, string> = { cheville: 'equilibre', pied: 'pied-court', achille: 'genou-mur', hanche: 'fente-flechisseur', itb: 'hanche-9090' };
export function buildMobilite(key: 'avant' | 'pieds', focus: string[] = []): Mobilite {
  const m = MOB[key]; const items: Item[] = m.items.map(([id, dose]) => ({ ex: EX[id], dose }));
  for (const z of focus) { const id = MOB_FOCUS[z]; if (id && !items.some((x) => x.ex.id === id)) items.push({ ex: EX[id], dose: EX[id].hold ? '2 × 30 s · zone signalée' : '2 × 10 · zone signalée' }); }
  return { key, title: m.title, minutes: m.minutes + (items.length - m.items.length) * 2, items, src: m.src };
}
/** Jours de mobilité d'une semaine du plan : « avant » les séances dures et la sortie longue ; « pieds » deux jours
 * faciles ou de repos (repos d'abord), jamais la veille d'une course. Aucun jour n'est ajouté. */
export function joursMobilite(days: { f: string }[]): { avant: number[]; pieds: number[] } {
  const avant = days.map((d, i) => ['q', 'v', 'l'].includes(d.f) ? i : -1).filter((i) => i >= 0);
  const libre = (i: number) => !(i < 6 && days[i + 1] && days[i + 1].f === 'race');
  const repos = days.map((d, i) => d.f === 'r' && libre(i) ? i : -1).filter((i) => i >= 0);
  const faciles = days.map((d, i) => d.f === 'e' && libre(i) ? i : -1).filter((i) => i >= 0);
  const pieds: number[] = [];
  for (const i of [...repos, ...faciles]) { if (pieds.length >= 2) break; if (!pieds.some((j) => Math.abs(j - i) < 2)) pieds.push(i); }
  if (pieds.length < 2) for (const i of [...repos, ...faciles]) { if (pieds.length >= 2) break; if (!pieds.includes(i)) pieds.push(i); }
  return { avant, pieds: pieds.sort((a, b) => a - b) };
}

/** Séance de renforcement d'un jour du plan, ou null. Variante A le 1er jour marqué de la semaine, B le 2e. */
export function sessionKeyFor(phase: string, nth: number, raceInDays: number | null): string | null {
  if (phase === 'développement' || phase === 'entretien') return nth === 0 ? 'base-A' : 'base-B';
  if (phase === 'spécifique') return nth === 0 ? 'spec-A' : 'spec-B';
  if (phase === 'affûtage') return nth === 0 && (raceInDays == null || raceInDays >= 4) ? 'taper' : null;
  return null; // semaines de course et de récupération : pas de musculation
}

/* ------------------------------------------------------------------ illustration */
const L = { sh: 19, th: 19, tr: 24, ua: 12, fa: 11, head: 4.8 };
const rad = (a: number) => (a * Math.PI) / 180;
const step = (x: number, y: number, a: number, l: number) => [x + l * Math.cos(rad(a)), y - l * Math.sin(rad(a))];
/** Points du personnage pour une posture. */
export function joints(p: Pose) {
  const foot = [p.fx, p.fy]; const knee = step(foot[0], foot[1], p.sh, L.sh); const hip = step(knee[0], knee[1], p.th, L.th);
  const sho = step(hip[0], hip[1], p.tr, L.tr); const head = step(sho[0], sho[1], p.tr, L.head + 2);
  const knee2 = step(hip[0], hip[1], p.th2, L.th); const foot2 = step(knee2[0], knee2[1], p.sh2, L.sh);
  const el = step(sho[0], sho[1], p.ua, L.ua); const hand = step(el[0], el[1], p.fa, L.fa);
  const el2 = step(sho[0], sho[1], p.ua2 ?? p.ua + 8, L.ua); const hand2 = step(el2[0], el2[1], p.fa2 ?? p.fa + 8, L.fa);
  const toe = step(foot[0], foot[1], p.toe ?? 0, 7); const toe2 = step(foot2[0], foot2[1], p.toe2 ?? 0, 7);
  return { foot, knee, hip, sho, head, knee2, foot2, el, hand, el2, hand2, toe, toe2 };
}
/** Points d'une posture d'un exercice : sur deux jambes, la seconde suit la première (dessinée en retrait). */
export function figureJoints(ex: Exercise, p: Pose) {
  const J = joints(p);
  return ex.both ? { ...J, knee2: [J.knee[0] - 2.5, J.knee[1]], foot2: [J.foot[0] - 2.5, J.foot[1]], toe2: [J.toe[0] - 2.5, J.toe[1]] } : J;
}
const n2 = (x: number) => Math.round(x * 10) / 10;
/** Illustration SVG animée (aller-retour entre les deux postures) ; immobile si l'utilisateur limite les animations. */
export function figureSvg(ex: Exercise, size = 120, animate = true) {
  const [A, B] = ex.poses.map((p) => figureJoints(ex, p));
  const dur = ex.hold ? 3 : ex.cat === 'pliométrie' ? 1.1 : 2.6;
  const seg = (a: number[], b: number[], a2: number[], b2: number[], cls: string) => {
    const anim = (attr: string, v1: number, v2: number) => animate && Math.abs(v1 - v2) > 0.05 ? `<animate attributeName="${attr}" values="${n2(v1)};${n2(v2)};${n2(v1)}" dur="${dur}s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/>` : '';
    return `<line class="${cls}" x1="${n2(a[0])}" y1="${n2(a[1])}" x2="${n2(b[0])}" y2="${n2(b[1])}">${anim('x1', a[0], a2[0])}${anim('y1', a[1], a2[1])}${anim('x2', b[0], b2[0])}${anim('y2', b[1], b2[1])}</line>`;
  };
  const back = [seg(A.hip, A.knee2, B.hip, B.knee2, 'fg-b'), seg(A.knee2, A.foot2, B.knee2, B.foot2, 'fg-b'), seg(A.foot2, A.toe2, B.foot2, B.toe2, 'fg-b'), seg(A.sho, A.el2, B.sho, B.el2, 'fg-b'), seg(A.el2, A.hand2, B.el2, B.hand2, 'fg-b')].join('');
  const front = [seg(A.foot, A.toe, B.foot, B.toe, 'fg'), seg(A.foot, A.knee, B.foot, B.knee, 'fg'), seg(A.knee, A.hip, B.knee, B.hip, 'fg'), seg(A.hip, A.sho, B.hip, B.sho, 'fg'), seg(A.sho, A.el, B.sho, B.el, 'fg'), seg(A.el, A.hand, B.el, B.hand, 'fg')].join('');
  const head = `<circle class="fg-h" cx="${n2(A.head[0])}" cy="${n2(A.head[1])}" r="${L.head}">${animate ? `<animate attributeName="cx" values="${n2(A.head[0])};${n2(B.head[0])};${n2(A.head[0])}" dur="${dur}s" repeatCount="indefinite"/><animate attributeName="cy" values="${n2(A.head[1])};${n2(B.head[1])};${n2(A.head[1])}" dur="${dur}s" repeatCount="indefinite"/>` : ''}</circle>`;
  const props = ex.prop === 'siège' ? '<rect class="fg-p" x="22" y="70" width="22" height="22" rx="2"/>' : ex.prop === 'mur' ? '<rect class="fg-p" x="36" y="6" width="4" height="86"/>' : ex.prop === 'banc' ? '<rect class="fg-p" x="4" y="74" width="26" height="18" rx="2"/>' : ex.prop === 'box' ? `<rect class="fg-p" x="${ex.id === 'step-up' ? 46 : ex.id === 'drop-jump' ? 24 : 50}" y="${ex.id === 'step-up' ? 74 : ex.id === 'drop-jump' ? 70 : 66}" width="${ex.id === 'step-up' ? 28 : 26}" height="${ex.id === 'step-up' ? 18 : ex.id === 'drop-jump' ? 22 : 26}" rx="2"/>` : '';
  const weight = ex.prop === 'haltère' ? `<circle class="fg-w" cx="${n2(A.hand[0])}" cy="${n2(A.hand[1])}" r="3.2">${animate ? `<animate attributeName="cx" values="${n2(A.hand[0])};${n2(B.hand[0])};${n2(A.hand[0])}" dur="${dur}s" repeatCount="indefinite"/><animate attributeName="cy" values="${n2(A.hand[1])};${n2(B.hand[1])};${n2(A.hand[1])}" dur="${dur}s" repeatCount="indefinite"/>` : ''}</circle>`
    : ex.prop === 'barre' ? `<line class="fg-w" x1="${n2(A.sho[0] - 9)}" y1="${n2(A.sho[1] + 1)}" x2="${n2(A.sho[0] + 9)}" y2="${n2(A.sho[1] + 1)}">${animate ? `<animate attributeName="y1" values="${n2(A.sho[1] + 1)};${n2(B.sho[1] + 1)};${n2(A.sho[1] + 1)}" dur="${dur}s" repeatCount="indefinite"/><animate attributeName="y2" values="${n2(A.sho[1] + 1)};${n2(B.sho[1] + 1)};${n2(A.sho[1] + 1)}" dur="${dur}s" repeatCount="indefinite"/><animate attributeName="x1" values="${n2(A.sho[0] - 9)};${n2(B.sho[0] - 9)};${n2(A.sho[0] - 9)}" dur="${dur}s" repeatCount="indefinite"/><animate attributeName="x2" values="${n2(A.sho[0] + 9)};${n2(B.sho[0] + 9)};${n2(A.sho[0] + 9)}" dur="${dur}s" repeatCount="indefinite"/>` : ''}</line>` : '';
  return `<svg class="figure" viewBox="0 -8 100 108" width="${size}" height="${size}" role="img" aria-label="${ex.name}"><line class="fg-g" x1="2" y1="92.5" x2="98" y2="92.5"/>${props}${back}${front}${weight}${head}</svg>`;
}
