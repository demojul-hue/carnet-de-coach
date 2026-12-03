(() => {
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // ../../carnet-de-coach/app/src/core/muscu.ts
  var muscu_exports = {};
  __export(muscu_exports, {
    EXOS: () => EXOS,
    NOM_SEANCE: () => NOM_SEANCE,
    SEMAINES: () => SEMAINES,
    ajuste: () => ajuste,
    arrondi: () => arrondi,
    chargePour: () => chargePour,
    cible: () => cible,
    cibleVolume: () => cibleVolume,
    debutPourDecharge: () => debutPourDecharge,
    decoupage: () => decoupage,
    derniere: () => derniere,
    disques: () => disques,
    e1rm: () => e1rm,
    echauffement: () => echauffement,
    estDecharge: () => estDecharge,
    estRecord: () => estRecord,
    fatigue: () => fatigue,
    genere: () => genere,
    minutes: () => minutes,
    nbSeries: () => nbSeries,
    prochaine: () => prochaine,
    records: () => records,
    recuperation: () => recuperation,
    rirSemaine: () => rirSemaine,
    semaineMeso: () => semaineMeso,
    tonnage: () => tonnage,
    volumeDe: () => volumeDe,
    volumeSemaine: () => volumeSemaine
  });

  // ../../carnet-de-coach/app/src/core/exosMuscu.ts
  var exosMuscu_exports = {};
  __export(exosMuscu_exports, {
    EXO: () => EXO,
    EXOS: () => EXOS,
    JAMBES: () => JAMBES,
    MATERIEL: () => MATERIEL,
    MUSCLES: () => MUSCLES,
    possibles: () => possibles
  });
  var MUSCLES = [["pecs", "Pectoraux"], ["dos", "Dos"], ["epaules", "\xC9paules"], ["biceps", "Biceps"], ["triceps", "Triceps"], ["quadriceps", "Quadriceps"], ["ischios", "Ischios"], ["fessiers", "Fessiers"], ["mollets", "Mollets"], ["abdos", "Abdos"]];
  var JAMBES = ["quadriceps", "ischios", "fessiers", "mollets"];
  var X = (id, nom, pat, m, s, eq, o) => ({ id, nom, pat, m, s, eq, poly: false, inc: 2.5, ...o });
  var EXOS = [
    // squat
    X("squat", "Squat \xE0 la barre", "squat", ["quadriceps", "fessiers"], ["ischios", "abdos"], ["B"], { poly: true, barre: true, gene: ["dos"], cue: "Gaine le ventre, descends en poussant les genoux vers l\u2019ext\xE9rieur, remonte en gardant le dos droit." }),
    X("presse", "Presse \xE0 cuisses", "squat", ["quadriceps", "fessiers"], ["ischios"], ["M"], { poly: true, inc: 5, cue: "Le bas du dos reste coll\xE9 au dossier ; descends jusqu\u2019\xE0 90 degr\xE9s aux genoux, sans verrouiller en haut." }),
    X("hack", "Hack squat", "squat", ["quadriceps", "fessiers"], [], ["M"], { poly: true, inc: 5, cue: "Pieds \xE0 largeur de hanches, descends lentement, remonte en poussant dans tout le pied." }),
    X("goblet", "Squat goblet", "squat", ["quadriceps", "fessiers"], ["abdos"], ["H"], { poly: true, inc: 2, cue: "Halt\xE8re contre la poitrine, coudes entre les genoux, buste droit." }),
    X("squat-pdc", "Squat lent au poids du corps", "squat", ["quadriceps", "fessiers"], [], [], { poly: true, inc: 0, pdc: true, cue: "Trois secondes pour descendre, une seconde en bas, remonte." }),
    // charnière de hanche
    X("sdt-roumain", "Soulev\xE9 de terre roumain", "charniere", ["ischios", "fessiers"], ["dos"], ["B"], { poly: true, barre: true, gene: ["dos"], cue: "Genoux l\xE9g\xE8rement fl\xE9chis, pousse les fesses en arri\xE8re, la barre glisse le long des cuisses, dos plat." }),
    X("souleve", "Soulev\xE9 de terre", "charniere", ["ischios", "fessiers", "dos"], ["quadriceps", "abdos"], ["B"], { poly: true, barre: true, inc: 5, gene: ["dos"], cue: "Barre au-dessus du milieu du pied, dos plat, pousse le sol avec les jambes puis termine avec les hanches." }),
    X("sdt-roumain-h", "Soulev\xE9 de terre roumain aux halt\xE8res", "charniere", ["ischios", "fessiers"], ["dos"], ["H"], { poly: true, inc: 2, parMain: true, gene: ["dos"], cue: "Fesses en arri\xE8re, halt\xE8res pr\xE8s des jambes, dos plat ; remonte en serrant les fessiers." }),
    X("sdt-1j", "Soulev\xE9 de terre sur une jambe", "charniere", ["ischios", "fessiers"], [], [], { poly: true, inc: 0, pdc: true, cue: "Bascule le buste en tendant la jambe arri\xE8re, hanches de niveau, remonte lentement." }),
    // fentes
    X("bulgare", "Squat bulgare aux halt\xE8res", "fente", ["quadriceps", "fessiers"], ["ischios"], ["H", "Bc"], { poly: true, inc: 2, parMain: true, gene: ["genou"], cue: "Pied arri\xE8re sur le banc, descends droit, le genou avant suit la pointe du pied." }),
    X("fente-marchee", "Fentes march\xE9es aux halt\xE8res", "fente", ["quadriceps", "fessiers"], ["ischios"], ["H"], { poly: true, inc: 2, parMain: true, gene: ["genou"], cue: "Grand pas, le genou arri\xE8re fr\xF4le le sol, pousse avec le talon avant." }),
    X("bulgare-pdc", "Squat bulgare au poids du corps", "fente", ["quadriceps", "fessiers"], [], [], { poly: true, inc: 0, pdc: true, gene: ["genou"], cue: "Pied arri\xE8re sur une chaise, descends lentement, garde le buste droit." }),
    // poussée horizontale
    X("dc", "D\xE9velopp\xE9 couch\xE9", "poussee_h", ["pecs"], ["triceps", "epaules"], ["B", "Bc"], { poly: true, barre: true, gene: ["epaule"], cue: "Omoplates serr\xE9es, pieds ancr\xE9s, la barre touche le bas des pectoraux, pousse en expirant." }),
    X("dc-h", "D\xE9velopp\xE9 couch\xE9 aux halt\xE8res", "poussee_h", ["pecs"], ["triceps", "epaules"], ["H", "Bc"], { poly: true, inc: 2, parMain: true, cue: "Omoplates serr\xE9es, descends les halt\xE8res au niveau de la poitrine, coudes \xE0 45 degr\xE9s." }),
    X("dc-incline", "D\xE9velopp\xE9 inclin\xE9 aux halt\xE8res", "poussee_h", ["pecs", "epaules"], ["triceps"], ["H", "Bc"], { poly: true, inc: 2, parMain: true, cue: "Banc \xE0 30 degr\xE9s, descends jusqu\u2019au haut de la poitrine, pousse vers le plafond." }),
    X("chest-press", "Presse pectoraux \xE0 la machine", "poussee_h", ["pecs"], ["triceps", "epaules"], ["M"], { poly: true, inc: 5, cue: "Poign\xE9es \xE0 hauteur de poitrine, pousse sans d\xE9coller les omoplates du dossier." }),
    X("pompes", "Pompes", "poussee_h", ["pecs"], ["triceps", "epaules", "abdos"], [], { poly: true, inc: 0, pdc: true, cue: "Corps gain\xE9 comme une planche, la poitrine fr\xF4le le sol, coudes \xE0 45 degr\xE9s." }),
    // poussée verticale
    X("militaire", "D\xE9velopp\xE9 militaire", "poussee_v", ["epaules"], ["triceps", "abdos"], ["B"], { poly: true, barre: true, gene: ["epaule", "dos"], cue: "Debout, fessiers serr\xE9s, pousse la barre au-dessus de la t\xEAte, passe la t\xEAte sous la barre en haut." }),
    X("dev-epaules-h", "D\xE9velopp\xE9 \xE9paules aux halt\xE8res", "poussee_v", ["epaules"], ["triceps"], ["H", "Bc"], { poly: true, inc: 2, parMain: true, gene: ["epaule"], cue: "Assis, dos contre le banc, pousse les halt\xE8res au-dessus de la t\xEAte sans cambrer." }),
    X("dev-epaules-m", "D\xE9velopp\xE9 \xE9paules \xE0 la machine", "poussee_v", ["epaules"], ["triceps"], ["M"], { poly: true, inc: 5, cue: "Dos coll\xE9 au dossier, pousse sans verrouiller les coudes." }),
    X("pompes-piquees", "Pompes piqu\xE9es", "poussee_v", ["epaules"], ["triceps"], [], { poly: true, inc: 0, pdc: true, gene: ["epaule"], cue: "Fesses hautes, la t\xEAte descend entre les mains, pousse le sol." }),
    // tirage vertical
    X("tractions", "Tractions", "tirage_v", ["dos"], ["biceps"], ["T"], { poly: true, inc: 2.5, pdc: true, cue: "Pars bras tendus, tire les coudes vers les hanches, menton au-dessus de la barre." }),
    X("tirage-vertical", "Tirage vertical \xE0 la poulie", "tirage_v", ["dos"], ["biceps"], ["P"], { poly: true, inc: 5, cue: "Poitrine sortie, tire la barre vers le haut de la poitrine en serrant les omoplates." }),
    // tirage horizontal
    X("rowing", "Rowing \xE0 la barre", "tirage_h", ["dos"], ["biceps", "epaules"], ["B"], { poly: true, barre: true, gene: ["dos"], cue: "Buste pench\xE9, dos plat, tire la barre vers le nombril." }),
    X("rowing-h", "Rowing halt\xE8re \xE0 un bras", "tirage_h", ["dos"], ["biceps"], ["H", "Bc"], { poly: true, inc: 2, cue: "Main et genou sur le banc, tire l\u2019halt\xE8re vers la hanche, sans tourner le buste." }),
    X("tirage-horizontal", "Tirage horizontal \xE0 la poulie", "tirage_h", ["dos"], ["biceps", "epaules"], ["P"], { poly: true, inc: 5, cue: "Buste droit, tire la poign\xE9e vers le ventre, serre les omoplates une seconde." }),
    X("rowing-m", "Rowing \xE0 la machine", "tirage_h", ["dos"], ["biceps"], ["M"], { poly: true, inc: 5, cue: "Poitrine contre l\u2019appui, tire les coudes en arri\xE8re, contr\xF4le le retour." }),
    X("rowing-inverse", "Rowing invers\xE9", "tirage_h", ["dos"], ["biceps"], ["T"], { poly: true, inc: 0, pdc: true, cue: "Sous une barre basse, corps gain\xE9, tire la poitrine vers la barre." }),
    X("rowing-table", "Rowing sous une table", "tirage_h", ["dos"], ["biceps"], [], { poly: true, inc: 0, pdc: true, cue: "Allong\xE9 sous une table solide, mains au bord, corps gain\xE9, tire la poitrine vers le plateau." }),
    // isolation haut du corps
    X("ecarte-poulie", "\xC9cart\xE9 \xE0 la poulie", "pec_iso", ["pecs"], [], ["P"], { inc: 2.5, gene: ["epaule"], cue: "Bras l\xE9g\xE8rement fl\xE9chis, ram\xE8ne les mains devant toi comme pour serrer un arbre." }),
    X("pec-deck", "Pec deck", "pec_iso", ["pecs"], [], ["M"], { inc: 5, cue: "Coudes \xE0 hauteur d\u2019\xE9paules, serre les pectoraux une seconde au centre." }),
    X("ecarte-h", "\xC9cart\xE9 aux halt\xE8res", "pec_iso", ["pecs"], [], ["H", "Bc"], { inc: 2, parMain: true, gene: ["epaule"], cue: "Ouvre les bras lentement, sans descendre plus bas que le banc." }),
    X("elev-lat", "\xC9l\xE9vations lat\xE9rales", "epaule_lat", ["epaules"], [], ["H"], { inc: 1, parMain: true, cue: "Monte les halt\xE8res sur les c\xF4t\xE9s jusqu\u2019aux \xE9paules, coudes devant, sans \xE9lan." }),
    X("elev-lat-p", "\xC9l\xE9vations lat\xE9rales \xE0 la poulie", "epaule_lat", ["epaules"], [], ["P"], { inc: 1.25, cue: "C\xE2ble devant toi, monte le bras sur le c\xF4t\xE9 jusqu\u2019\xE0 l\u2019\xE9paule, redescends lentement." }),
    X("face-pull", "Face pull", "epaule_arr", ["epaules"], ["dos"], ["P"], { inc: 2.5, cue: "Corde \xE0 hauteur des yeux, tire vers le front en ouvrant les coudes, pouces vers l\u2019arri\xE8re." }),
    X("oiseau", "Oiseau aux halt\xE8res", "epaule_arr", ["epaules"], ["dos"], ["H"], { inc: 1, parMain: true, cue: "Buste pench\xE9, ouvre les bras sur les c\xF4t\xE9s, pense \xE0 \xE9carter les mains." }),
    X("reverse-deck", "Pec deck invers\xE9", "epaule_arr", ["epaules"], ["dos"], ["M"], { inc: 5, cue: "Poitrine contre l\u2019appui, ouvre les bras en arri\xE8re, sans hausser les \xE9paules." }),
    X("curl-h", "Curl aux halt\xE8res", "biceps", ["biceps"], [], ["H"], { inc: 1, parMain: true, cue: "Coudes coll\xE9s au corps, monte en tournant les paumes vers le plafond, descends en 2 secondes." }),
    X("curl-barre", "Curl \xE0 la barre", "biceps", ["biceps"], [], ["B"], { inc: 2.5, gene: ["coude"], cue: "Coudes fixes, monte sans balancer le buste, descends lentement." }),
    X("curl-poulie", "Curl \xE0 la poulie", "biceps", ["biceps"], [], ["P"], { inc: 2.5, cue: "Coudes fixes, serre les biceps en haut, contr\xF4le la descente." }),
    X("curl-marteau", "Curl marteau", "biceps", ["biceps"], [], ["H"], { inc: 1, parMain: true, cue: "Pouces vers le haut, coudes coll\xE9s, monte et descends sans \xE9lan." }),
    X("ext-poulie", "Extension des triceps \xE0 la poulie", "triceps", ["triceps"], [], ["P"], { inc: 2.5, cue: "Coudes coll\xE9s au corps, tends compl\xE8tement les bras, remonte lentement." }),
    X("barre-front", "Barre au front", "triceps", ["triceps"], [], ["B", "Bc"], { inc: 2.5, gene: ["coude"], cue: "Coudes point\xE9s vers le plafond, descends la barre vers le front, tends les bras." }),
    X("ext-nuque", "Extension nuque \xE0 l\u2019halt\xE8re", "triceps", ["triceps"], [], ["H"], { inc: 2, gene: ["epaule", "coude"], cue: "Halt\xE8re derri\xE8re la t\xEAte, coudes serr\xE9s, tends les bras vers le plafond." }),
    X("pompes-serrees", "Pompes mains serr\xE9es", "triceps", ["triceps"], ["pecs"], [], { inc: 0, pdc: true, gene: ["coude"], cue: "Mains sous les \xE9paules, coudes le long du corps, descends lentement." }),
    // isolation bas du corps
    X("leg-ext", "Leg extension", "quad_iso", ["quadriceps"], [], ["M"], { inc: 5, cue: "Tends les jambes, serre les quadriceps une seconde en haut, descends en 2 secondes." }),
    X("leg-curl", "Leg curl", "ischio_iso", ["ischios"], [], ["M"], { inc: 5, cue: "Hanches coll\xE9es, ram\xE8ne les talons vers les fesses, contr\xF4le le retour." }),
    X("pont-ischio", "Pont ischios talons au sol", "ischio_iso", ["ischios"], ["fessiers"], [], { inc: 0, pdc: true, cue: "Talons loin des fesses, monte le bassin en poussant dans les talons." }),
    X("hip-thrust", "Hip thrust \xE0 la barre", "fessier", ["fessiers"], ["ischios"], ["B", "Bc"], { poly: true, barre: true, inc: 5, cue: "Haut du dos sur le banc, menton rentr\xE9, pousse les hanches au plafond et serre les fessiers." }),
    X("hip-thrust-h", "Hip thrust \xE0 l\u2019halt\xE8re", "fessier", ["fessiers"], ["ischios"], ["H", "Bc"], { poly: true, inc: 2, cue: "Halt\xE8re sur les hanches, pousse vers le plafond, serre les fessiers une seconde." }),
    X("pont-1j", "Pont fessier sur une jambe", "fessier", ["fessiers"], ["ischios"], [], { inc: 0, pdc: true, cue: "Une jambe tendue, pousse dans le talon au sol, bassin bien \xE0 plat." }),
    X("mollets-m", "Mollets debout \xE0 la machine", "mollet", ["mollets"], [], ["M"], { inc: 5, cue: "Descends le talon au plus bas, pause, monte sur la pointe le plus haut possible." }),
    X("mollets-h", "Mollets sur une jambe avec halt\xE8re", "mollet", ["mollets"], [], ["H"], { inc: 2, cue: "Sur une marche, talon bas, monte sur la pointe, une seconde en haut." }),
    X("mollets-pdc", "Mollets sur une marche", "mollet", ["mollets"], [], [], { inc: 0, pdc: true, cue: "Talons dans le vide, monte lentement sur la pointe, redescends au plus bas." }),
    // abdos
    X("releve-jambes", "Relev\xE9s de jambes suspendu", "abdos", ["abdos"], [], ["T"], { inc: 0, pdc: true, gene: ["dos"], cue: "Suspendu, enroule le bassin pour monter les genoux, sans balancer." }),
    X("crunch-poulie", "Crunch \xE0 la poulie", "abdos", ["abdos"], [], ["P"], { inc: 2.5, cue: "\xC0 genoux, enroule le buste vers les cuisses en expirant, les hanches ne bougent pas." }),
    X("crunch-inverse", "Crunch invers\xE9", "abdos", ["abdos"], [], [], { inc: 0, pdc: true, cue: "Sur le dos, ram\xE8ne les genoux vers la poitrine en d\xE9collant le bassin, redescends lentement." }),
    X("dead-bug", "Dead bug", "abdos", ["abdos"], [], [], { inc: 0, pdc: true, gene: [], cue: "Bas du dos plaqu\xE9 au sol, tends bras et jambe oppos\xE9s lentement, en expirant." })
  ];
  var EXO = Object.fromEntries(EXOS.map((e) => [e.id, e]));
  var MATERIEL = { salle: ["B", "H", "M", "P", "Bc", "T"], base: ["B", "H", "P", "Bc", "T"], maison: ["H", "Bc", "T"], pdc: ["T"] };
  function possibles(pat, mat, genes) {
    const eq = new Set(MATERIEL[mat]);
    const ok = EXOS.filter((e) => e.pat === pat && e.eq.every((q) => eq.has(q)));
    const sans = ok.filter((e) => !(e.gene || []).some((g) => genes.includes(g)));
    return sans.length ? sans : [];
  }

  // ../../carnet-de-coach/app/src/core/muscu.ts
  var MODELES = {
    FA: { nom: "Corps entier A", slots: [{ pat: "squat", main: true }, { pat: "poussee_h" }, { pat: "tirage_v" }, { pat: "charniere" }, { pat: "epaule_lat" }, { pat: "biceps" }, { pat: "abdos" }] },
    FB: { nom: "Corps entier B", slots: [{ pat: "charniere", main: true, pref: { force: "souleve", mixte: "souleve" } }, { pat: "poussee_v" }, { pat: "tirage_h" }, { pat: "fente" }, { pat: "pec_iso" }, { pat: "triceps" }, { pat: "mollet" }] },
    FC: { nom: "Corps entier C", slots: [{ pat: "squat", v: 1, main: true }, { pat: "poussee_h", v: 1 }, { pat: "tirage_v" }, { pat: "fessier" }, { pat: "epaule_arr" }, { pat: "triceps" }, { pat: "abdos" }] },
    UA: { nom: "Haut du corps A", slots: [{ pat: "poussee_h", main: true }, { pat: "tirage_v" }, { pat: "poussee_v" }, { pat: "tirage_h" }, { pat: "epaule_lat" }, { pat: "biceps" }, { pat: "triceps" }] },
    UB: { nom: "Haut du corps B", slots: [{ pat: "tirage_h", main: true }, { pat: "poussee_h", v: 1 }, { pat: "tirage_v", v: 1 }, { pat: "pec_iso" }, { pat: "epaule_arr" }, { pat: "triceps", v: 1 }, { pat: "biceps", v: 1 }] },
    LA: { nom: "Bas du corps A", slots: [{ pat: "squat", main: true }, { pat: "charniere" }, { pat: "quad_iso" }, { pat: "ischio_iso" }, { pat: "mollet" }, { pat: "abdos" }] },
    LB: { nom: "Bas du corps B", slots: [{ pat: "charniere", main: true, pref: { force: "souleve", mixte: "souleve" } }, { pat: "fente" }, { pat: "fessier" }, { pat: "ischio_iso" }, { pat: "mollet" }, { pat: "abdos", v: 1 }] },
    PU: { nom: "Pouss\xE9e", slots: [{ pat: "poussee_h", main: true }, { pat: "poussee_v" }, { pat: "poussee_h", v: 1 }, { pat: "pec_iso" }, { pat: "epaule_lat" }, { pat: "triceps" }] },
    PL: { nom: "Tirage", slots: [{ pat: "tirage_v", main: true }, { pat: "tirage_h" }, { pat: "tirage_h", v: 1 }, { pat: "epaule_arr" }, { pat: "biceps" }, { pat: "biceps", v: 1 }] },
    LG: { nom: "Jambes", slots: [{ pat: "squat", main: true }, { pat: "charniere" }, { pat: "fente" }, { pat: "ischio_iso" }, { pat: "quad_iso" }, { pat: "mollet" }, { pat: "abdos" }] }
  };
  var NOM_SEANCE = (t) => MODELES[t].nom;
  function decoupage(n, niveau) {
    const k = Math.max(2, Math.min(niveau === 1 ? 4 : 6, n));
    if (k === 2) return { types: ["FA", "FB"], nom: "Corps entier" };
    if (k === 3) return niveau === 1 ? { types: ["FA", "FB", "FC"], nom: "Corps entier" } : { types: ["UA", "LA", "FC"], nom: "Haut, bas, corps entier" };
    if (k === 4) return { types: ["UA", "LA", "UB", "LB"], nom: "Haut / bas" };
    if (k === 5) return { types: ["UA", "LA", "PU", "PL", "LG"], nom: "Haut / bas + pouss\xE9e, tirage, jambes" };
    return { types: ["PU", "PL", "LG", "PU", "PL", "LG"], nom: "Pouss\xE9e, tirage, jambes \xD72" };
  }
  var SEMAINES = 5;
  function rirSemaine(sem, rep) {
    const t = rep.objectif === "forme" ? [3, 3, 3, 2, 4] : rep.niveau === 1 ? [3, 3, 2, 2, 4] : [3, 2, 2, 1, 4];
    return t[(sem % SEMAINES + SEMAINES) % SEMAINES];
  }
  var estDecharge = (sem) => (sem % SEMAINES + SEMAINES) % SEMAINES === SEMAINES - 1;
  function fourchette(rep, e, main, sem) {
    if (e.pdc && e.id === "tractions") return [4, 10];
    if (e.pdc && !e.inc) return [8, 20];
    if (e.pdc) return [8, 20];
    const o = rep.objectif;
    if (main && o === "force") {
      const r = [6, 5, 4, 3, 5][sem % SEMAINES];
      return [r, r];
    }
    if (main && o === "mixte") return [4, 6];
    if (o === "forme") return e.poly ? [10, 12] : [12, 15];
    if (o === "force") return e.poly ? [6, 8] : [10, 12];
    return e.poly ? rep.niveau === 1 ? [8, 12] : [6, 10] : [10, 15];
  }
  function repos(rep, e, main) {
    if (rep.objectif === "forme") return e.poly ? 90 : 60;
    if (main && (rep.objectif === "force" || rep.objectif === "mixte")) return 180;
    if (e.poly) return rep.niveau === 1 ? 120 : 150;
    return e.pdc ? 60 : 75;
  }
  function minutes(exos) {
    let s = 300;
    for (const p of exos) s += p.series * 40 + (p.series - 1) * p.repos + 60 + (p.main && !p.exo.pdc ? 150 : 0);
    return Math.round(s / 60);
  }
  function cibleVolume(rep) {
    const b = rep.objectif === "forme" ? [6, 10] : rep.niveau === 1 ? [8, 12] : rep.niveau === 2 ? [10, 16] : [12, 20];
    const out = {};
    for (const [m] of MUSCLES) {
      let [lo, hi] = b;
      if (rep.priorites.includes(m)) {
        lo += 4;
        hi += 4;
      }
      if (rep.course === 2 && JAMBES.includes(m)) {
        lo = Math.max(4, lo - 4);
        hi = Math.max(6, hi - 4);
      }
      if (m === "abdos" || m === "mollets") {
        lo = Math.max(4, lo - 4);
        hi = Math.max(6, hi - 4);
      }
      out[m] = [lo, hi];
    }
    return out;
  }
  function volumeDe(seances) {
    const v = Object.fromEntries(MUSCLES.map(([m]) => [m, 0]));
    for (const s of seances) for (const p of s.exos) {
      for (const m of p.exo.m) v[m] += p.series;
      for (const m of p.exo.s) v[m] += p.series / 2;
    }
    return v;
  }
  function genere(rep, sem = 0, choix = {}) {
    const { types, nom } = decoupage(rep.jours.length, rep.niveau);
    const jours = [...rep.jours].sort((a, b) => a - b).slice(0, types.length);
    const decharge = estDecharge(sem), rir = rirSemaine(sem, rep), w = (sem % SEMAINES + SEMAINES) % SEMAINES;
    const rot = {};
    const seances = types.map((type, si) => {
      const r = rot[type] = (rot[type] ?? -1) + 1;
      const vus = /* @__PURE__ */ new Set();
      const exos = [];
      MODELES[type].slots.forEach((sl, i) => {
        const cle = `${type}${r ? r + 1 : ""}:${i}`;
        const ps = possibles(sl.pat, rep.materiel, rep.genes);
        if (!ps.length) return;
        let e = choix[cle] && EXO[choix[cle]] && ps.some((x) => x.id === choix[cle]) ? EXO[choix[cle]] : void 0;
        if (!e && sl.pref?.[rep.objectif]) e = ps.find((x) => x.id === sl.pref[rep.objectif]);
        if (!e) {
          const libres = ps.filter((x) => !vus.has(x.id));
          if (!libres.length) return;
          e = libres[((sl.v ?? 0) + r) % libres.length];
        }
        if (vus.has(e.id)) return;
        vus.add(e.id);
        const main = !!sl.main && e.poly;
        let series = e.poly ? rep.niveau === 3 ? 4 : 3 : rep.niveau === 1 ? 2 : 3;
        if (rep.objectif === "forme") series = e.poly ? 3 : 2;
        if (main && (rep.objectif === "force" || rep.niveau >= 2)) series += 1;
        if (e.m.some((m) => rep.priorites.includes(m))) series += 1;
        if (rep.course === 2 && e.m.some((m) => JAMBES.includes(m))) series = Math.max(2, series - 1);
        if ((w === 2 || w === 3) && !e.poly && rep.objectif !== "forme") series += 1;
        if (decharge) series = Math.max(1, Math.ceil(series / 2));
        const rirE = decharge ? 4 : e.poly ? rir : Math.max(0, rir - 1);
        exos.push({ exo: e, cle, series, reps: fourchette(rep, e, main, w), rir: rirE, repos: repos(rep, e, main), main, alt: ps.map((x) => x.id) });
      });
      while (minutes(exos) > rep.duree + 3 && exos.length > 4) {
        const k = exos.map((p) => !p.exo.poly).lastIndexOf(true);
        exos.splice(k >= 3 ? k : exos.length - 1, 1);
      }
      for (const lim of [2, 3]) for (let i = exos.length - 1; i >= 0 && minutes(exos) > rep.duree + 3; i--) if (exos[i].series > lim && (lim === 2 ? !exos[i].exo.poly : true)) exos[i].series--;
      return { type, nom: MODELES[type].nom + (r ? " (bis)" : ""), jour: jours[si] ?? null, exos, minutes: minutes(exos) };
    });
    const notes = [];
    if (rep.niveau === 1 && rep.jours.length > 4) notes.push("Quand on d\xE9bute, 3 \xE0 4 s\xE9ances par semaine suffisent : les autres jours, marche ou cardio l\xE9ger.");
    if (rep.course === 2) notes.push("Tu cours beaucoup : moins de s\xE9ries pour les jambes, et pas de s\xE9ance de jambes la veille d\u2019une s\xE9ance dure ou d\u2019une sortie longue.");
    else if (rep.course === 1) notes.push("Place la s\xE9ance de jambes loin de ta sortie la plus dure de la semaine.");
    if (rep.genes.length) notes.push("Les exercices qui chargent tes articulations sensibles sont remplac\xE9s. Si une douleur d\xE9passe 3 sur 10 pendant un exercice, arr\xEAte-le.");
    return { nom, seances, semaine: w, decharge, rir, volume: volumeDe(seances), cible: cibleVolume(rep), notes };
  }
  function e1rm(w, reps, rir = 0) {
    if (!(w > 0) || !(reps > 0)) return 0;
    const n = Math.min(12, reps + Math.max(0, rir));
    return n <= 1 ? w : w * (1 + n / 30);
  }
  var arrondi = (w, inc) => inc > 0 ? Math.max(0, Math.round(Math.round(w / inc) * inc * 100) / 100) : Math.max(0, w);
  var enDessous = (w, inc) => inc > 0 ? Math.max(0, Math.round(Math.floor(w / inc + 0.01) * inc * 100) / 100) : w;
  var chargePour = (e1, reps, rir, inc) => enDessous(e1 / (1 + Math.min(12, reps + rir) / 30), inc);
  var travail = (x) => x.series.filter((s) => !s.ech && s.reps > 0);
  function derniere(log, id) {
    for (let i = log.length - 1; i >= 0; i--) {
      const x = log[i].exos.find((e) => e.id === id && travail(e).length);
      if (x) return x;
    }
    return null;
  }
  function cible(p, log, decharge = false) {
    const [lo, hi] = p.reps, inc = p.exo.inc;
    const h = derniere(log, p.exo.id);
    if (!h) return { w: p.exo.pdc ? 0 : null, reps: Math.round((lo + hi) / 2), note: "nouveau" };
    const S = travail(h);
    const top = Math.max(...S.map((s) => s.w));
    if (p.exo.pdc && !inc) {
      const best = Math.max(...S.map((s) => s.reps));
      return { w: 0, reps: decharge ? lo : Math.min(hi, best + 1), note: decharge ? "decharge" : "reps" };
    }
    if (decharge) return { w: enDessous(top * 0.9, inc), reps: lo, note: "decharge" };
    if (lo === hi && !p.exo.pdc) {
      const e = Math.max(...S.map((s) => e1rm(s.w, s.reps, s.rir)));
      return { w: chargePour(e, lo, p.rir, inc), reps: lo, note: "calcul" };
    }
    const aTop = S.filter((s) => s.w >= top);
    if (aTop.every((s) => s.reps >= hi) && Math.min(...aTop.map((s) => s.rir)) >= Math.max(0, p.rir - 1)) return { w: arrondi(top + inc, inc), reps: lo, note: "monte" };
    if (aTop[0].reps < lo - 1 || aTop[0].reps < lo && aTop[0].rir === 0) return { w: enDessous(Math.min(top - inc, top * 0.95), inc), reps: lo, note: "baisse" };
    return { w: top, reps: Math.min(hi, Math.max(lo, aTop[0].reps + 1)), note: "garde" };
  }
  function ajuste(p, w, faite, reps, cal = false) {
    const inc = p.exo.inc;
    if (!inc || faite.w <= 0 && !p.exo.pdc) return { w, note: "garde" };
    const rirF = faite.rir >= 3 ? 4 : faite.rir;
    if (cal && faite.w > 0) {
      const n = chargePour(e1rm(faite.w, faite.reps, rirF), reps, p.rir, inc);
      return { w: n, note: n === faite.w ? "garde" : "calcul" };
    }
    const pas = Math.max(inc, enDessous(w * 0.05, inc));
    if (faite.reps >= reps && rirF - p.rir >= 2) return { w: arrondi(w + pas, inc), note: "monte" };
    if (faite.reps < p.reps[0] - 1 || faite.rir === 0 && faite.reps < reps) return { w: Math.max(0, enDessous(w - pas, inc)), note: "baisse" };
    return { w, note: "garde" };
  }
  function echauffement(w, e) {
    if (!e.poly || e.pdc || !(w >= 20)) return [];
    const barre = e.barre ? 20 : 0;
    const out = [];
    for (const [pc, reps] of [[0.4, 8], [0.6, 5], [0.8, 3]]) {
      const c = Math.max(barre, enDessous(w * pc, e.inc));
      if (c >= w || out.some((x) => x.w === c)) continue;
      out.push({ w: c, reps });
    }
    return out;
  }
  function disques(total, barre = 20, dispo = [25, 20, 15, 10, 5, 2.5, 1.25]) {
    let r = Math.round((total - barre) / 2 * 100) / 100;
    if (r < 0) return null;
    const out = [];
    for (const d of dispo) while (r >= d - 1e-9) {
      out.push(d);
      r = Math.round((r - d) * 100) / 100;
    }
    return r > 1e-3 ? null : out;
  }
  function records(log) {
    const out = {};
    for (const s of log) for (const x of s.exos) for (const f of travail(x)) {
      const e = e1rm(f.w, f.reps, Math.min(f.rir, 3));
      if (e > 0 && (!out[x.id] || e > out[x.id].e1)) out[x.id] = { e1: e, w: f.w, reps: f.reps, t: s.t };
    }
    return out;
  }
  function estRecord(log, id, f) {
    if (f.ech) return null;
    const r = records(log)[id];
    const e = e1rm(f.w, f.reps, Math.min(f.rir, 3));
    return r && e > r.e1 + 0.25 ? e : null;
  }
  var H = 36e5;
  function volumeSemaine(log, now) {
    const v = Object.fromEntries(MUSCLES.map(([m]) => [m, 0]));
    for (const s of log) if (now - s.t < 7 * 24 * H && s.t <= now) for (const x of s.exos) {
      const e = EXO[x.id];
      if (!e) continue;
      const n = travail(x).filter((f) => f.rir <= 4).length;
      for (const m of e.m) v[m] += n;
      for (const m of e.s) v[m] += n / 2;
    }
    return v;
  }
  function recuperation(log, now) {
    const f = Object.fromEntries(MUSCLES.map(([m]) => [m, 0]));
    for (const s of log) {
      const h = (now - s.t) / H;
      if (h < 0 || h > 24 * 7) continue;
      const k = Math.pow(0.5, h / 24);
      for (const x of s.exos) {
        const e = EXO[x.id];
        if (!e) continue;
        const n = travail(x).length * k;
        for (const m of e.m) f[m] += n;
        for (const m of e.s) f[m] += n / 2;
      }
    }
    return Object.fromEntries(MUSCLES.map(([m]) => [m, Math.round(Math.max(0, 100 - f[m] * 10))]));
  }
  function fatigue(log) {
    const baisse = (i) => {
      const s = log[i];
      let n = 0, b = 0;
      for (const x of s.exos) {
        const cur = Math.max(0, ...travail(x).map((f) => e1rm(f.w, f.reps, f.rir)));
        if (!cur) continue;
        const avant = records(log.slice(0, i))[x.id];
        if (!avant) continue;
        n++;
        if (cur < avant.e1 * 0.97) b++;
      }
      return n >= 2 && b / n >= 0.5;
    };
    return log.length >= 3 && baisse(log.length - 1) && baisse(log.length - 2);
  }
  var SEM = 7 * 24 * H;
  var semaineMeso = (debut, now) => Math.max(0, Math.floor((now - debut) / SEM)) % SEMAINES;
  var debutPourDecharge = (now) => now - (SEMAINES - 1) * SEM;
  function prochaine(log, n) {
    const d = log[log.length - 1];
    return d ? (d.idx + 1) % n : 0;
  }
  var tonnage = (s) => s.exos.reduce((a, x) => a + travail(x).reduce((b, f) => b + f.w * f.reps, 0), 0);
  var nbSeries = (s) => s.exos.reduce((a, x) => a + travail(x).length, 0);

  // ../../carnet-de-coach/app/src/core/muscuVoix.ts
  var muscuVoix_exports = {};
  __export(muscuVoix_exports, {
    ALERTES: () => ALERTES,
    BRAVO: () => BRAVO,
    apres: () => apres,
    exercice: () => exercice,
    fin: () => fin,
    intro: () => intro,
    kg: () => kg,
    record: () => record,
    reposTxt: () => reposTxt,
    serie: () => serie
  });
  var kg = (w) => (Math.round(w * 100) / 100).toString().replace(".", ",");
  var charge = (e, w) => e.pdc ? w > 0 ? [`Avec ${kg(w)} kilos de lest`] : [] : [`\xC0 ${kg(w)} kilos${e.parMain ? " par main" : ""}`];
  function intro(nom, nEx, min, sem, rir, decharge) {
    return [
      nom,
      `${nEx} exercices, environ ${min} minutes`,
      decharge ? "Semaine de d\xE9charge : charges l\xE9g\xE8res, on laisse le corps r\xE9cup\xE9rer" : `Semaine ${sem + 1} sur 5 : garde environ ${rir} r\xE9p\xE9titions en r\xE9serve`,
      "Commence par 5 minutes de cardio l\xE9ger pour te chauffer"
    ];
  }
  function exercice(i, n, p, niv) {
    const [lo, hi] = p.reps;
    const out = [
      i === 0 ? "Premier exercice" : i === n - 1 ? "Dernier exercice" : `Exercice ${i + 1} sur ${n}`,
      p.exo.nom,
      lo === hi ? `${p.series} s\xE9ries de ${lo} r\xE9p\xE9titions` : `${p.series} s\xE9ries de ${lo} \xE0 ${hi} r\xE9p\xE9titions`
    ];
    if (niv === "complet") out.push(p.exo.cue);
    return out;
  }
  function serie(k, n, reps, w, e, ech = false) {
    if (ech) return ["\xC9chauffement", `${reps} r\xE9p\xE9titions`, ...charge(e, w ?? 0)];
    const tete = k === n - 1 && n > 1 ? "Derni\xE8re s\xE9rie" : `S\xE9rie ${k + 1} sur ${n}`;
    if (w == null) return [tete, "Choisis une charge que tu pourrais soulever environ 12 fois", `Fais-en ${reps}`, "puis dis-moi comment c\u2019\xE9tait"];
    return [tete, `${reps} r\xE9p\xE9titions`, ...charge(e, w), "C\u2019est parti quand tu es pr\xEAt"];
  }
  function reposTxt(sec) {
    if (sec < 120 && sec % 60) return `Repos : ${sec} secondes`;
    const m = Math.floor(sec / 60), s = sec % 60;
    return s ? `Repos : ${m} minutes ${s}` : m === 1 ? "Repos : 1 minute" : `Repos : ${m} minutes`;
  }
  var BRAVO = ["Belle s\xE9rie", "Propre", "Bien contr\xF4l\xE9", "Solide", "C\u2019est not\xE9"];
  function apres(note, w, e, i) {
    if (note === "monte") return ["Tu avais de la marge", e.pdc ? `On ajoute du lest : ${kg(w)} kilos` : `On monte \xE0 ${kg(w)} kilos`];
    if (note === "baisse") return ["C\u2019\xE9tait dur", `On descend \xE0 ${kg(w)} kilos`];
    if (note === "calcul") return [`Charge de travail : ${kg(w)} kilos${e.parMain ? " par main" : ""}`];
    return [BRAVO[i % BRAVO.length]];
  }
  var record = (e1) => [`Nouveau record : 1RM estim\xE9 \xE0 ${kg(Math.round(e1 * 2) / 2)} kilos`];
  var ALERTES = { 30: "Plus que 30 secondes", 10: "10 secondes, mets-toi en place" };
  function fin(series, tonnes, recs, min) {
    const out = ["S\xE9ance termin\xE9e", `${series} s\xE9ries en ${min} minutes`];
    if (tonnes >= 1) out.push(`${kg(Math.round(tonnes * 10) / 10)} tonnes soulev\xE9es`);
    if (recs) out.push(recs === 1 ? "1 record battu" : `${recs} records battus`);
    out.push("Bravo. Mange des prot\xE9ines dans les deux heures et dors bien");
    return out;
  }

  // muscu-entry.ts
  window.TempoMuscuCore = { ...muscu_exports, ...exosMuscu_exports, voix: muscuVoix_exports };
})();
