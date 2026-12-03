"use strict";
var TempoRenfoCore = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // core/strength.ts
  var strength_exports = {};
  __export(strength_exports, {
    EX: () => EX,
    EXERCISES: () => EXERCISES,
    FOCUS: () => FOCUS,
    SESSION_KEYS: () => SESSION_KEYS,
    buildSession: () => buildSession,
    figureJoints: () => figureJoints,
    figureSvg: () => figureSvg,
    joints: () => joints,
    sessionKeyFor: () => sessionKeyFor
  });
  var STAND = { fx: 50, fy: 92, sh: 90, th: 90, tr: 90, th2: 270, sh2: 270, ua: 265, fa: 275 };
  var P = (o) => ({ ...STAND, ...o });
  var EXERCISES = [
    // ---------- force
    {
      id: "squat-pdc",
      both: true,
      name: "Squat lent au poids du corps",
      cat: "force",
      eq: 0,
      level: 1,
      muscles: "quadriceps, fessiers",
      how: ["Pieds \xE0 largeur d\u2019\xE9paules, poids sur tout le pied.", "Descends en 3 secondes jusqu\u2019aux cuisses parall\xE8les, genoux dans l\u2019axe des orteils.", "Remonte en poussant le sol."],
      why: "La base de la force des jambes : chaque foul\xE9e encaisse 2 \xE0 3 fois ton poids.",
      src: ["blagrove2018"],
      poses: [P({ ua: 0, fa: 0 }), P({ sh: 62, th: 185, tr: 58, ua: 5, fa: 5 })]
    },
    {
      id: "squat-goblet",
      both: true,
      name: "Squat goblet",
      cat: "force",
      eq: 1,
      level: 1,
      muscles: "quadriceps, fessiers, gainage",
      how: ["Halt\xE8re tenu contre la poitrine, coudes vers le bas.", "Descends jusqu\u2019aux cuisses parall\xE8les, dos droit.", "Remonte en poussant le sol, sans d\xE9coller les talons."],
      why: "Le squat le plus simple \xE0 charger : la charge devant toi garde le dos droit.",
      src: ["blagrove2018", "balsalobre2016"],
      poses: [P({ ua: 290, fa: 100 }), P({ sh: 62, th: 185, tr: 62, ua: 300, fa: 95 })],
      prop: "halt\xE8re"
    },
    {
      id: "squat-barre",
      both: true,
      name: "Squat \xE0 la barre",
      cat: "force",
      eq: 2,
      level: 2,
      muscles: "quadriceps, fessiers, gainage",
      how: ["Barre sur le haut du dos, pieds \xE0 largeur d\u2019\xE9paules.", "Descends contr\xF4l\xE9 jusqu\u2019aux cuisses parall\xE8les.", "Charge lourde : il te reste 1 \xE0 2 r\xE9p\xE9titions en r\xE9serve."],
      why: "La force lourde (peu de r\xE9p\xE9titions, charge \xE9lev\xE9e) am\xE9liore l\u2019\xE9conomie de course sans prendre de masse.",
      src: ["ronnestad2014", "balsalobre2016"],
      poses: [P({ ua: 200, fa: 60 }), P({ sh: 64, th: 185, tr: 55, ua: 175, fa: 60 })],
      prop: "barre"
    },
    {
      id: "sdl-unipodal",
      name: "Soulev\xE9 de terre sur une jambe",
      cat: "force",
      eq: 0,
      level: 1,
      muscles: "ischio-jambiers, fessiers, cheville",
      how: ["Sur une jambe, genou l\xE9g\xE8rement fl\xE9chi.", "Bascule le buste en avant, l\u2019autre jambe part en arri\xE8re, dos droit.", "Reviens en serrant le fessier."],
      why: "Renforce l\u2019arri\xE8re de la cuisse et la stabilit\xE9 du bassin sur un appui, comme en course.",
      src: ["lauersen2014"],
      poses: [P({}), P({ sh: 92, th: 95, tr: 5, th2: 185, sh2: 185, ua: 270, fa: 270 })]
    },
    {
      id: "sdl-roumain",
      both: true,
      name: "Soulev\xE9 de terre roumain",
      cat: "force",
      eq: 1,
      level: 1,
      muscles: "ischio-jambiers, fessiers, dos",
      how: ["Halt\xE8res le long des cuisses, genoux l\xE9g\xE8rement fl\xE9chis.", "Pousse les hanches en arri\xE8re, dos plat, jusqu\u2019\xE0 sentir l\u2019arri\xE8re des cuisses.", "Remonte en poussant les hanches vers l\u2019avant."],
      why: "Des ischio-jambiers forts prot\xE8gent des blessures et donnent de la pouss\xE9e en fin de foul\xE9e.",
      src: ["blagrove2018", "lauersen2014"],
      poses: [P({ ua: 270, fa: 270 }), P({ sh: 95, th: 115, tr: 25, ua: 268, fa: 268 })],
      prop: "halt\xE8re"
    },
    {
      id: "fente-bulgare",
      name: "Fente bulgare",
      cat: "force",
      eq: 1,
      level: 1,
      muscles: "quadriceps, fessiers, stabilit\xE9 de hanche",
      how: ["Pied arri\xE8re pos\xE9 sur un banc, pied avant bien devant.", "Descends le genou arri\xE8re vers le sol, buste droit.", "Remonte en poussant sur le talon avant. M\xEAme nombre de chaque c\xF4t\xE9."],
      why: "Travail sur une jambe : chaque foul\xE9e est un appui unipodal. Corrige les \xE9carts entre les deux jambes.",
      src: ["blagrove2018"],
      poses: [P({ fx: 62, sh: 95, th: 100, th2: 225, sh2: 200, ua: 270, fa: 270 }), P({ fx: 62, sh: 70, th: 160, th2: 250, sh2: 190, ua: 270, fa: 270 })],
      prop: "banc"
    },
    {
      id: "step-up",
      name: "Mont\xE9e sur banc",
      cat: "force",
      eq: 0,
      level: 1,
      muscles: "quadriceps, fessiers",
      how: ["Pied entier sur un banc ou une marche haute.", "Monte sans t\u2019aider du pied rest\xE9 au sol.", "Redescends lentement. M\xEAme nombre de chaque c\xF4t\xE9."],
      why: "Force unipodale proche du geste de course, faisable partout.",
      src: ["blagrove2018"],
      poses: [P({ fx: 58, fy: 74, sh: 95, th: 160, tr: 80, th2: 260, sh2: 275 }), P({ fx: 58, fy: 74, sh: 92, th: 92, tr: 88, th2: 300, sh2: 260 })],
      prop: "box"
    },
    {
      id: "hip-thrust",
      both: true,
      name: "Pont fessier charg\xE9 (hip thrust)",
      cat: "force",
      eq: 1,
      level: 1,
      muscles: "fessiers, ischio-jambiers",
      how: ["Haut du dos sur un banc, charge sur les hanches.", "Monte les hanches jusqu\u2019\xE0 l\u2019alignement \xE9paules-hanches-genoux.", "Marque une pause en haut, fessiers serr\xE9s."],
      why: "Les fessiers stabilisent le bassin et propulsent : leur faiblesse est li\xE9e \xE0 plusieurs blessures du coureur.",
      src: ["lauersen2014"],
      poses: [P({ fx: 72, sh: 100, th: 210, tr: 170, ua: 300, fa: 0 }), P({ fx: 72, sh: 100, th: 165, tr: 175, ua: 300, fa: 0 })],
      prop: "banc"
    },
    {
      id: "mollets",
      name: "Mollets debout, sur une jambe",
      cat: "force",
      eq: 0,
      level: 1,
      muscles: "mollets (jumeaux), tendon d\u2019Achille",
      how: ["Sur une marche, avant du pied pos\xE9, talon dans le vide.", "Monte sur la pointe, redescends en 3 secondes sous le niveau de la marche.", "Ajoute un halt\xE8re quand 15 r\xE9p\xE9titions deviennent faciles."],
      why: "Mollets et tendon d\u2019Achille encaissent jusqu\u2019\xE0 plusieurs fois ton poids \xE0 chaque appui.",
      src: ["lauersen2014", "blagrove2018"],
      poses: [P({ th2: 250, sh2: 190, toe: 0 }), P({ fy: 87, th2: 250, sh2: 190, toe: -42 })]
    },
    {
      id: "mollets-assis",
      both: true,
      name: "Mollets genou fl\xE9chi (sol\xE9aire)",
      cat: "force",
      eq: 1,
      level: 1,
      muscles: "sol\xE9aire",
      how: ["Assis, avant du pied sur un support, charge sur les genoux.", "Monte sur la pointe, redescends lentement.", "S\xE9ries lourdes : 8 \xE0 12 r\xE9p\xE9titions."],
      why: "Le sol\xE9aire est le muscle qui travaille le plus en course \xE0 pied ; il ne se renforce bien que genou fl\xE9chi.",
      src: ["blagrove2018"],
      poses: [P({ fx: 62, sh: 95, th: 180, tr: 92, ua: 300, fa: 300 }), P({ fx: 62, fy: 87, sh: 95, th: 180, tr: 92, ua: 300, fa: 300, toe: -42 })],
      prop: "si\xE8ge"
    },
    // ---------- pliométrie
    {
      id: "pogo",
      both: true,
      name: "Sauts pogo",
      cat: "pliom\xE9trie",
      eq: 0,
      level: 1,
      muscles: "mollets, tendons, r\xE9activit\xE9",
      how: ["Petits sauts sur place, chevilles raides.", "Contact au sol le plus court possible, sur l\u2019avant du pied.", "Arr\xEAte d\xE8s que les contacts ralentissent."],
      why: "Rend les tendons plus \xAB ressort \xBB : la foul\xE9e renvoie mieux l\u2019\xE9nergie (meilleure \xE9conomie).",
      src: ["blagrove2018", "beattie2014"],
      poses: [P({ fy: 92 }), P({ fy: 80, ua: 250, fa: 280 })]
    },
    {
      id: "bondissements",
      name: "Foul\xE9es bondissantes",
      cat: "pliom\xE9trie",
      eq: 0,
      level: 2,
      muscles: "fessiers, mollets, coordination",
      how: ["Grandes foul\xE9es en l\u2019air, sur 20 \xE0 30 m.", "Pousse loin derri\xE8re, genou avant haut.", "R\xE9cup\xE8re en marchant le retour."],
      why: "Puissance et raideur du pied \xE0 grande amplitude : utile en fin de course et en c\xF4te.",
      src: ["beattie2014", "blagrove2018"],
      poses: [P({ fx: 40, sh: 70, th: 80, tr: 80, th2: 300, sh2: 250, ua: 330, fa: 30, ua2: 225, fa2: 250 }), P({ fx: 60, fy: 82, sh: 110, th: 100, tr: 82, th2: 220, sh2: 260, ua: 220, fa: 250, ua2: 330, fa2: 30 })]
    },
    {
      id: "sauts-box",
      both: true,
      name: "Sauts sur box",
      cat: "pliom\xE9trie",
      eq: 2,
      level: 1,
      muscles: "quadriceps, fessiers, explosivit\xE9",
      how: ["Box de 30 \xE0 50 cm devant toi.", "Saute \xE0 pieds joints, r\xE9ception souple sur la box.", "Redescends en marchant (pas en sautant)."],
      why: "Puissance explosive avec peu de chocs : la r\xE9ception se fait en hauteur.",
      src: ["beattie2014"],
      poses: [P({ fx: 38, sh: 62, th: 185, tr: 60, ua: 200, fa: 200 }), P({ fx: 62, fy: 66, sh: 75, th: 150, tr: 80, ua: 25, fa: 40 })],
      prop: "box"
    },
    {
      id: "drop-jump",
      both: true,
      name: "Drop jump l\xE9ger",
      cat: "pliom\xE9trie",
      eq: 2,
      level: 2,
      muscles: "mollets, tendons, r\xE9activit\xE9",
      how: ["Pars d\u2019une box de 20 \xE0 30 cm, laisse-toi tomber.", "Rebondis aussit\xF4t le plus haut possible, contact tr\xE8s bref.", "Seulement si les sauts pogo sont ma\xEEtris\xE9s."],
      why: "La forme la plus efficace de pliom\xE9trie pour la raideur des tendons, \xE0 r\xE9server aux coureurs habitu\xE9s.",
      src: ["blagrove2018", "beattie2014"],
      poses: [P({ fx: 38, fy: 70 }), P({ fx: 56, fy: 92, sh: 75, th: 120, tr: 80, ua: 240, fa: 260 })],
      prop: "box"
    },
    // ---------- gainage
    {
      id: "planche",
      both: true,
      name: "Planche",
      cat: "gainage",
      eq: 0,
      level: 1,
      muscles: "abdominaux, dos",
      hold: true,
      how: ["Sur les avant-bras et la pointe des pieds.", "Corps align\xE9 de la t\xEAte aux talons, fessiers serr\xE9s.", "Respire normalement. Arr\xEAte quand le bassin s\u2019affaisse."],
      why: "Un tronc solide garde la posture quand la fatigue arrive en fin de course.",
      src: ["lauersen2014"],
      poses: [P({ fx: 18, fy: 88, sh: 9, th: 9, tr: 9, ua: 270, fa: 0 }), P({ fx: 18, fy: 88, sh: 10, th: 10, tr: 9, ua: 270, fa: 0 })]
    },
    {
      id: "planche-laterale",
      both: true,
      name: "Planche lat\xE9rale",
      cat: "gainage",
      eq: 0,
      level: 1,
      muscles: "obliques, moyen fessier",
      hold: true,
      how: ["Sur un avant-bras, pieds l\u2019un sur l\u2019autre.", "Hanches hautes, corps align\xE9.", "M\xEAme dur\xE9e de chaque c\xF4t\xE9."],
      why: "Stabilise le bassin lat\xE9ralement : moins de \xAB bascule \xBB de hanche \xE0 chaque appui.",
      src: ["lauersen2014"],
      poses: [P({ fx: 18, fy: 88, sh: 18, th: 18, tr: 18, ua: 270, fa: 0 }), P({ fx: 18, fy: 88, sh: 20, th: 20, tr: 19, ua: 270, fa: 0 })]
    },
    {
      id: "pont-unipodal",
      name: "Pont fessier sur une jambe",
      cat: "gainage",
      eq: 0,
      level: 1,
      muscles: "fessiers, ischio-jambiers",
      how: ["Allong\xE9 sur le dos, un pied au sol, l\u2019autre jambe tendue.", "Monte le bassin jusqu\u2019\xE0 l\u2019alignement \xE9paule-hanche-genou.", "Redescends lentement. M\xEAme nombre de chaque c\xF4t\xE9."],
      why: "Version sans mat\xE9riel du pont fessier : stabilit\xE9 du bassin sur un appui.",
      src: ["lauersen2014"],
      poses: [P({ fx: 66, sh: 105, th: 200, tr: 180, th2: 20, sh2: 20, ua: 355, fa: 0 }), P({ fx: 66, sh: 105, th: 160, tr: 168, th2: 10, sh2: 10, ua: 340, fa: 355 })]
    },
    {
      id: "copenhague",
      name: "Gainage Copenhague",
      cat: "gainage",
      eq: 0,
      level: 2,
      muscles: "adducteurs",
      hold: true,
      how: ["En planche lat\xE9rale, jambe du dessus pos\xE9e sur un banc.", "Monte les hanches, la jambe du dessous d\xE9colle.", "Commence genou pli\xE9 sur le banc (version facile)."],
      why: "Les adducteurs sont souvent oubli\xE9s ; leur renforcement pr\xE9vient les douleurs \xE0 l\u2019aine.",
      src: ["lauersen2014"],
      poses: [P({ fx: 20, fy: 76, sh: 20, th: 20, tr: 20, th2: 196, sh2: 192, ua: 270, fa: 0 }), P({ fx: 20, fy: 74, sh: 22, th: 22, tr: 21, th2: 200, sh2: 200, ua: 270, fa: 0 })],
      prop: "banc"
    },
    // ---------- prévention
    {
      id: "tibias",
      both: true,
      name: "Relev\xE9s de pointe",
      cat: "pr\xE9vention",
      eq: 0,
      level: 1,
      muscles: "jambier ant\xE9rieur (devant du tibia)",
      how: ["Dos au mur, talons \xE0 30 cm du mur.", "Rel\xE8ve les pointes de pied le plus haut possible.", "Redescends lentement."],
      why: "Renforce le devant de la jambe, souvent en cause dans les douleurs au tibia (p\xE9riostite).",
      src: ["lauersen2014"],
      poses: [P({ fx: 46, sh: 100, th: 96, tr: 100 }), P({ fx: 46, sh: 100, th: 96, tr: 100, toe: 35 })],
      prop: "mur"
    },
    {
      id: "equilibre",
      name: "\xC9quilibre sur un pied, yeux ferm\xE9s",
      cat: "pr\xE9vention",
      eq: 0,
      level: 1,
      muscles: "cheville, proprioception",
      hold: true,
      how: ["Sur un pied, genou souple, 30 \xE0 45 secondes.", "Ferme les yeux quand c\u2019est facile.", "Puis sur un coussin ou une serviette pli\xE9e."],
      why: "Entra\xEEne les r\xE9flexes de la cheville : moins d\u2019entorses sur sentier.",
      src: ["lauersen2014"],
      poses: [P({ th2: 300, sh2: 260, ua: 200, fa: 200, ua2: 340, fa2: 340 }), P({ th2: 300, sh2: 255, ua: 205, fa: 205, ua2: 335, fa2: 335 })]
    }
  ];
  var EX = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
  var pick = (ids, eq, level, used) => ids.map((id) => EX[id]).find((e) => e && e.eq <= eq && e.level <= level && !used.has(e.id)) || null;
  var SESSIONS = {
    "base-A": {
      title: "Force g\xE9n\xE9rale A",
      goal: "Construire la force des jambes et du tronc.",
      minutes: 35,
      load: "Charge moyenne : il te reste 2 \xE0 3 r\xE9p\xE9titions en r\xE9serve. R\xE9cup\xE9ration 90 s.",
      slots: [[["squat-barre", "squat-goblet", "squat-pdc"], "3 \xD7 8 \xE0 10", "3 \xD7 15 lentes"], [["sdl-roumain", "sdl-unipodal"], "3 \xD7 8", "3 \xD7 10 par jambe"], [["mollets"], "3 \xD7 12 par jambe"], [["planche"], "3 \xD7 40 s"], [["pogo"], "2 \xD7 15 sauts"]],
      src: ["blagrove2018", "lauersen2014"]
    },
    "base-B": {
      title: "Force g\xE9n\xE9rale B",
      goal: "Force sur une jambe et stabilit\xE9 du bassin.",
      minutes: 35,
      load: "Charge moyenne : il te reste 2 \xE0 3 r\xE9p\xE9titions en r\xE9serve. R\xE9cup\xE9ration 90 s.",
      slots: [[["fente-bulgare", "step-up"], "3 \xD7 8 par jambe"], [["step-up"], "2 \xD7 10 par jambe"], [["mollets-assis", "mollets"], "3 \xD7 12"], [["planche-laterale"], "2 \xD7 30 s par c\xF4t\xE9"], [["pont-unipodal"], "2 \xD7 10 par jambe"], [["tibias"], "2 \xD7 15"]],
      src: ["blagrove2018", "lauersen2014"]
    },
    "spec-A": {
      title: "Force lourde et pliom\xE9trie A",
      goal: "Force maximale : meilleure \xE9conomie de course sans prise de masse.",
      minutes: 40,
      load: "Lourd : il te reste 1 \xE0 2 r\xE9p\xE9titions en r\xE9serve. R\xE9cup\xE9ration 2 \xE0 3 min.",
      slots: [[["squat-barre", "squat-goblet", "squat-pdc"], "4 \xD7 4 \xE0 6", "4 \xD7 12 lentes"], [["sdl-roumain", "sdl-unipodal"], "3 \xD7 5", "3 \xD7 8 par jambe"], [["mollets-assis", "mollets"], "3 \xD7 8 lourdes"], [["sauts-box", "pogo"], "3 \xD7 5", "3 \xD7 15 sauts"], [["planche"], "2 \xD7 45 s"]],
      src: ["ronnestad2014", "balsalobre2016", "beattie2014"]
    },
    "spec-B": {
      title: "Force lourde et pliom\xE9trie B",
      goal: "Puissance sur une jambe et r\xE9activit\xE9 des tendons.",
      minutes: 40,
      load: "Lourd : il te reste 1 \xE0 2 r\xE9p\xE9titions en r\xE9serve. R\xE9cup\xE9ration 2 \xE0 3 min.",
      slots: [[["fente-bulgare", "step-up"], "3 \xD7 6 par jambe"], [["hip-thrust", "pont-unipodal"], "3 \xD7 6", "3 \xD7 12 par jambe"], [["drop-jump", "pogo"], "3 \xD7 5", "3 \xD7 15 sauts"], [["bondissements", "pogo"], "3 \xD7 6 foul\xE9es", "2 \xD7 15 sauts"], [["copenhague", "planche-laterale"], "2 \xD7 20 s par c\xF4t\xE9"]],
      src: ["ronnestad2014", "beattie2014", "blagrove2018"]
    },
    "taper": {
      title: "Entretien de la force",
      goal: "Garder la force acquise sans fatigue avant la course.",
      minutes: 20,
      load: "Charge lourde mais tr\xE8s peu de s\xE9ries. Au moins 4 jours avant la course.",
      slots: [[["squat-barre", "squat-goblet", "squat-pdc"], "2 \xD7 4", "2 \xD7 10 lentes"], [["mollets"], "2 \xD7 8 par jambe"], [["pogo"], "2 \xD7 10 sauts"], [["planche"], "2 \xD7 30 s"]],
      src: ["ronnestad2014"]
    }
  };
  var SESSION_KEYS = Object.keys(SESSIONS);
  var FOCUS = {
    achille: ["mollets-assis", "mollets"],
    mollet: ["mollets", "mollets-assis"],
    tibia: ["tibias", "mollets"],
    pied: ["mollets", "equilibre"],
    cheville: ["equilibre", "mollets"],
    genou: ["step-up", "planche-laterale"],
    itb: ["planche-laterale", "pont-unipodal"],
    ischio: ["sdl-unipodal", "pont-unipodal"],
    hanche: ["copenhague", "planche-laterale"],
    dos: ["planche", "pont-unipodal"]
  };
  function buildSession(key, eq = 1, level = 1, focus = []) {
    const s = SESSIONS[key];
    if (!s) throw new Error("s\xE9ance inconnue " + key);
    const used = /* @__PURE__ */ new Set();
    const items = [];
    for (const [ids, dose, light] of s.slots) {
      const ex = pick(ids, eq, level, used);
      if (!ex) continue;
      used.add(ex.id);
      const loaded = ex.eq > 0 || ex.id === ids[0];
      items.push({ ex, dose: !loaded && light ? light : dose });
    }
    let extra = 0;
    for (const z of focus) {
      if (extra >= 2) break;
      const ex = pick(FOCUS[z] || [], eq, 1, used);
      if (ex) {
        used.add(ex.id);
        items.push({ ex, dose: ex.hold ? "2 \xD7 30 s \xB7 pr\xE9vention cibl\xE9e" : "2 \xD7 12 \xB7 pr\xE9vention cibl\xE9e" });
        extra++;
      }
    }
    return { key, title: s.title, goal: s.goal, minutes: s.minutes + extra * 4, load: eq === 0 ? "Sans mat\xE9riel : contr\xF4le la descente (3 s) pour rendre l\u2019exercice exigeant. Il te reste 2 r\xE9p\xE9titions en r\xE9serve." : s.load, items, src: s.src };
  }
  function sessionKeyFor(phase, nth, raceInDays) {
    if (phase === "d\xE9veloppement" || phase === "entretien") return nth === 0 ? "base-A" : "base-B";
    if (phase === "sp\xE9cifique") return nth === 0 ? "spec-A" : "spec-B";
    if (phase === "aff\xFBtage") return nth === 0 && (raceInDays == null || raceInDays >= 4) ? "taper" : null;
    return null;
  }
  var L = { sh: 19, th: 19, tr: 24, ua: 12, fa: 11, head: 4.8 };
  var rad = (a) => a * Math.PI / 180;
  var step = (x, y, a, l) => [x + l * Math.cos(rad(a)), y - l * Math.sin(rad(a))];
  function joints(p) {
    const foot = [p.fx, p.fy];
    const knee = step(foot[0], foot[1], p.sh, L.sh);
    const hip = step(knee[0], knee[1], p.th, L.th);
    const sho = step(hip[0], hip[1], p.tr, L.tr);
    const head = step(sho[0], sho[1], p.tr, L.head + 2);
    const knee2 = step(hip[0], hip[1], p.th2, L.th);
    const foot2 = step(knee2[0], knee2[1], p.sh2, L.sh);
    const el = step(sho[0], sho[1], p.ua, L.ua);
    const hand = step(el[0], el[1], p.fa, L.fa);
    const el2 = step(sho[0], sho[1], p.ua2 ?? p.ua + 8, L.ua);
    const hand2 = step(el2[0], el2[1], p.fa2 ?? p.fa + 8, L.fa);
    const toe = step(foot[0], foot[1], p.toe ?? 0, 7);
    const toe2 = step(foot2[0], foot2[1], p.toe2 ?? 0, 7);
    return { foot, knee, hip, sho, head, knee2, foot2, el, hand, el2, hand2, toe, toe2 };
  }
  function figureJoints(ex, p) {
    const J = joints(p);
    return ex.both ? { ...J, knee2: [J.knee[0] - 2.5, J.knee[1]], foot2: [J.foot[0] - 2.5, J.foot[1]], toe2: [J.toe[0] - 2.5, J.toe[1]] } : J;
  }
  var n2 = (x) => Math.round(x * 10) / 10;
  function figureSvg(ex, size = 120, animate = true) {
    const [A, B] = ex.poses.map((p) => figureJoints(ex, p));
    const dur = ex.hold ? 3 : ex.cat === "pliom\xE9trie" ? 1.1 : 2.6;
    const seg = (a, b, a2, b2, cls) => {
      const anim = (attr, v1, v2) => animate && Math.abs(v1 - v2) > 0.05 ? `<animate attributeName="${attr}" values="${n2(v1)};${n2(v2)};${n2(v1)}" dur="${dur}s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/>` : "";
      return `<line class="${cls}" x1="${n2(a[0])}" y1="${n2(a[1])}" x2="${n2(b[0])}" y2="${n2(b[1])}">${anim("x1", a[0], a2[0])}${anim("y1", a[1], a2[1])}${anim("x2", b[0], b2[0])}${anim("y2", b[1], b2[1])}</line>`;
    };
    const back = [seg(A.hip, A.knee2, B.hip, B.knee2, "fg-b"), seg(A.knee2, A.foot2, B.knee2, B.foot2, "fg-b"), seg(A.foot2, A.toe2, B.foot2, B.toe2, "fg-b"), seg(A.sho, A.el2, B.sho, B.el2, "fg-b"), seg(A.el2, A.hand2, B.el2, B.hand2, "fg-b")].join("");
    const front = [seg(A.foot, A.toe, B.foot, B.toe, "fg"), seg(A.foot, A.knee, B.foot, B.knee, "fg"), seg(A.knee, A.hip, B.knee, B.hip, "fg"), seg(A.hip, A.sho, B.hip, B.sho, "fg"), seg(A.sho, A.el, B.sho, B.el, "fg"), seg(A.el, A.hand, B.el, B.hand, "fg")].join("");
    const head = `<circle class="fg-h" cx="${n2(A.head[0])}" cy="${n2(A.head[1])}" r="${L.head}">${animate ? `<animate attributeName="cx" values="${n2(A.head[0])};${n2(B.head[0])};${n2(A.head[0])}" dur="${dur}s" repeatCount="indefinite"/><animate attributeName="cy" values="${n2(A.head[1])};${n2(B.head[1])};${n2(A.head[1])}" dur="${dur}s" repeatCount="indefinite"/>` : ""}</circle>`;
    const props = ex.prop === "si\xE8ge" ? '<rect class="fg-p" x="22" y="70" width="22" height="22" rx="2"/>' : ex.prop === "mur" ? '<rect class="fg-p" x="36" y="6" width="4" height="86"/>' : ex.prop === "banc" ? '<rect class="fg-p" x="4" y="74" width="26" height="18" rx="2"/>' : ex.prop === "box" ? `<rect class="fg-p" x="${ex.id === "step-up" ? 46 : ex.id === "drop-jump" ? 24 : 50}" y="${ex.id === "step-up" ? 74 : ex.id === "drop-jump" ? 70 : 66}" width="${ex.id === "step-up" ? 28 : 26}" height="${ex.id === "step-up" ? 18 : ex.id === "drop-jump" ? 22 : 26}" rx="2"/>` : "";
    const weight = ex.prop === "halt\xE8re" ? `<circle class="fg-w" cx="${n2(A.hand[0])}" cy="${n2(A.hand[1])}" r="3.2">${animate ? `<animate attributeName="cx" values="${n2(A.hand[0])};${n2(B.hand[0])};${n2(A.hand[0])}" dur="${dur}s" repeatCount="indefinite"/><animate attributeName="cy" values="${n2(A.hand[1])};${n2(B.hand[1])};${n2(A.hand[1])}" dur="${dur}s" repeatCount="indefinite"/>` : ""}</circle>` : ex.prop === "barre" ? `<line class="fg-w" x1="${n2(A.sho[0] - 9)}" y1="${n2(A.sho[1] + 1)}" x2="${n2(A.sho[0] + 9)}" y2="${n2(A.sho[1] + 1)}">${animate ? `<animate attributeName="y1" values="${n2(A.sho[1] + 1)};${n2(B.sho[1] + 1)};${n2(A.sho[1] + 1)}" dur="${dur}s" repeatCount="indefinite"/><animate attributeName="y2" values="${n2(A.sho[1] + 1)};${n2(B.sho[1] + 1)};${n2(A.sho[1] + 1)}" dur="${dur}s" repeatCount="indefinite"/><animate attributeName="x1" values="${n2(A.sho[0] - 9)};${n2(B.sho[0] - 9)};${n2(A.sho[0] - 9)}" dur="${dur}s" repeatCount="indefinite"/><animate attributeName="x2" values="${n2(A.sho[0] + 9)};${n2(B.sho[0] + 9)};${n2(A.sho[0] + 9)}" dur="${dur}s" repeatCount="indefinite"/>` : ""}</line>` : "";
    return `<svg class="figure" viewBox="0 -8 100 108" width="${size}" height="${size}" role="img" aria-label="${ex.name}"><line class="fg-g" x1="2" y1="92.5" x2="98" y2="92.5"/>${props}${back}${front}${weight}${head}</svg>`;
  }
  return __toCommonJS(strength_exports);
})();
window.TempoRenfoCore = TempoRenfoCore;
