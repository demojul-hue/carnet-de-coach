// Page « Comment ça marche » : le contenu (blocs du schéma et principes), séparé de l'affichage pour pouvoir le tester.
// Les blocs suivent l'ordre réel de buildPlan (ui/objectifs.ts) : plan statique → bilan → météo → plan dynamique.
// Chaque source est un identifiant de core/sources.ts ; un seuil qui est une règle de terrain le dit dans `limite`.

export interface Bloc {
  id: string;
  /** Libellé court dans le schéma. */
  titre: string;
  /** Deuxième ligne du schéma. */
  sous: string;
  /** Ce que fait le carnet, en une phrase simple. */
  quoi: string;
  /** Pourquoi on le fait. */
  pourquoi: string;
  /** Ce qui reste une estimation ou une règle de terrain (facultatif). */
  limite?: string;
  src: string[];
}

export interface Principe { id: string; titre: string; texte: string; src: string[] }

export const BLOCS: Bloc[] = [
  {
    id: 'sorties', titre: 'Tes sorties', sous: 'montre · Strava · saisie',
    quoi: 'Le carnet lit tes séances : distance, durée, allure, cœur quand il existe.',
    pourquoi: 'Tout part de ce que tu as vraiment couru, pas d’un profil théorique.',
    src: [],
  },
  {
    id: 'nettoyage', titre: 'Nettoyage et météo', sous: 'chaleur, humidité, vent',
    quoi: 'Chaque sortie est corrigée de la chaleur, de l’humidité et du vent avant d’être comparée aux autres.',
    pourquoi: 'Courir à 30 °C ou face au vent coûte plus cher : sans cette correction, une sortie lente par temps chaud ressemblerait à une baisse de forme.',
    limite: 'La correction est une estimation faite à partir d’ordres de grandeur publiés, pas une mesure.',
    src: ['racinais2015', 'ely2007', 'mantzios2022'],
  },
  {
    id: 'niveau', titre: 'Niveau, zones, charge', sous: 'VDOT · fraîcheur',
    quoi: 'Ta meilleure performance récente donne un indice de niveau (VDOT), d’où viennent tes allures. La charge des dernières semaines donne ta fraîcheur.',
    pourquoi: 'Un plan n’a de sens que s’il part de ton niveau d’aujourd’hui et de la fatigue que tu portes.',
    limite: 'Les zones de cœur sont des pourcentages de ta fréquence maximale, estimée si tu ne l’as pas mesurée.',
    src: ['daniels', 'seiler2010', 'banister1991', 'foster1998'],
  },
  {
    id: 'objectif', titre: 'Ton objectif', sous: 'distance · date · temps',
    quoi: 'Tu indiques une course, sa date et, si tu veux, un temps visé. Le carnet dit si l’objectif est prudent, réaliste ou ambitieux.',
    pourquoi: 'La date fixe la durée de la préparation, et l’écart entre ton niveau et le temps visé dit si le pari est raisonnable.',
    src: ['daniels'],
  },
  {
    id: 'statique', titre: 'Plan statique', sous: 'phases · surtout du facile',
    quoi: 'À partir de la date de course, le plan remonte le temps : développement, bloc spécifique, affûtage, course, puis récupération.',
    pourquoi: 'Chaque phase a un rôle : bâtir l’endurance, travailler l’allure de course, puis arriver frais. La plus grande part des kilomètres reste facile.',
    limite: 'Le partage 80/20 entre facile et dur est une règle de terrain tirée d’observations de coureurs, pas une loi.',
    src: ['seiler2010', 'haugen2022', 'bosquet2007', 'mujika2003'],
  },
  {
    id: 'bilan', titre: 'Bilan de l’athlète', sous: 'santé · jours · sommeil',
    quoi: 'Tes réponses sur la santé, les blessures, tes jours disponibles et ton sommeil retirent, déplacent ou allègent des séances.',
    pourquoi: 'Le même plan ne convient pas à une personne qui dort six heures et à une personne qui revient de blessure.',
    limite: 'Le carnet n’est pas un avis médical : un signal de santé rend le plan plus prudent, il ne pose pas de diagnostic.',
    src: ['parq', 'ostrc2020', 'fullagar2015'],
  },
  {
    id: 'meteo', titre: 'Météo des 7 jours', sous: 'allures ajustées',
    quoi: 'Avec les prévisions de ta position, les allures des séances dures sont ralenties quand il fera chaud ou venteux.',
    pourquoi: 'Tenir l’effort voulu compte plus que tenir l’allure : par forte chaleur, la même allure demande un effort plus grand.',
    limite: 'Seules les séances dures sont ajustées, et la correction reste une estimation.',
    src: ['racinais2015', 'ely2007'],
  },
  {
    id: 'dynamique', titre: 'Plan dynamique', sous: 'ce qui s’est passé',
    quoi: 'Si tu l’actives, les 14 prochains jours s’ajustent : séance manquée, séance trop facile ou trop dure, récupération, fatigue, régularité.',
    pourquoi: 'Un plan écrit à l’avance ne sait pas que tu as raté une séance ou que ta variabilité cardiaque a chuté. Chaque ajustement garde sa raison, visible dans le plan.',
    limite: 'Les seuils de fatigue sont discutés dans la littérature : le carnet les utilise comme un signal, jamais comme une certitude.',
    src: ['plews2013', 'vesterinen2016', 'gabbett2016', 'impellizzeri2020'],
  },
  {
    id: 'aujourdhui', titre: 'Ton plan du jour', sous: 'la séance à faire',
    quoi: 'Le résultat : la séance du jour, son allure, son effort ressenti et ce qu’elle apporte.',
    pourquoi: 'Tu n’as pas à refaire les calculs : tu vois ce qui est prévu, et pourquoi.',
    src: ['borg1982'],
  },
];

export const PRINCIPES: Principe[] = [
  { id: 'progressif', titre: 'Progressivité', texte: 'Le volume augmente par petits pas, avec des semaines plus légères, parce qu’une hausse trop brusque est associée à plus de blessures.', src: ['nielsen2014'] },
  { id: 'facile', titre: 'Surtout du facile', texte: 'La majorité des sorties se court à allure de conversation. Le dur n’a d’effet que si le reste est facile.', src: ['seiler2010', 'haugen2022'] },
  { id: 'qualite', titre: 'Deux séances de qualité', texte: 'Au plus deux séances intenses par semaine, séparées par de la récupération, et une seule sortie longue plafonnée.', src: ['daniels', 'bosquet2007'] },
  { id: 'recup', titre: 'Récupération', texte: 'Les progrès se font au repos. Le sommeil et les jours faciles font partie du plan.', src: ['fullagar2015'] },
  { id: 'individu', titre: 'Individualisation', texte: 'Deux personnes ne réagissent pas pareil : le plan part de ton niveau, tes jours libres et tes réponses au bilan.', src: ['mujika2003'] },
  { id: 'prudence', titre: 'Prudence', texte: 'Quand un signal de santé apparaît (douleur, fatigue anormale), le carnet allège d’abord et te laisse décider ensuite.', src: ['ostrc2020', 'parq'] },
];
