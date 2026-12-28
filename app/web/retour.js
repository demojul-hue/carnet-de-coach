/* Bouton retour du téléphone (Android) et geste retour : chaque chose ouverte par-dessus la page (rubrique, fiche,
   recette, exercice, étape de questionnaire) ajoute une entrée à l'historique ; « retour » referme la dernière ouverte.
   Une fois tout refermé, « retour » quitte l'appli, comme dans les autres applis.
   Deux piles : les rubriques (nav) dessous, ce qui les recouvre (dessus) au-dessus. sync() aligne l'historique du
   navigateur sur leur taille, une fois les changements du moment finis (fermer une fiche et ouvrir une page = zéro entrée). */
(() => {
  const nav = [], dessus = [];
  let prof = (history.state && history.state.tempo) || 0, attente = false, prevu = 0, gel = false;
  const pile = () => nav.length + dessus.length;
  function sync() {
    prevu = 0; if (attente || gel) return;
    const n = pile();
    while (prof < n) { prof++; history.pushState({ tempo: prof }, ''); }
    if (prof > n) { attente = true; history.go(n - prof); }
  }
  const plusTard = () => { if (!prevu) prevu = setTimeout(sync, 0); };
  addEventListener('popstate', (e) => {
    if (gel) return;
    prof = (e.state && e.state.tempo) || 0;
    if (attente) { attente = false; sync(); return; }
    while (pile() > prof) { const x = dessus.pop() || nav.pop(); try { x.fermer(); } catch (err) { console.error(err); } }
    plusTard();
  });
  const T = window.TempoRetour = {
    /** Quelque chose s'ouvre par-dessus : `fermer` est appelé par « retour ». Rend un jeton à passer à ferme(). */
    ouvre(fermer) { const x = { fermer }; dessus.push(x); plusTard(); return x; },
    /** Fermé autrement (croix, bouton, glissement). */
    ferme(x) { const i = dessus.indexOf(x); if (i > -1) { dessus.splice(i, 1); plusTard(); } },
    /** Rubriques sous la rubrique affichée, de la plus ancienne à la plus récente. */
    rubriques(L) { nav.length = 0; L.forEach((fermer) => nav.push({ fermer })); plusTard(); },
    arriere() { if (pile()) history.back(); },
    /** Recharge la page. Un retour en arrière lancé pendant un rechargement l'annule (vu à la fin de l'onboarding) :
        on revient d'abord à la première entrée, puis on recharge. */
    recharge() {
      if (gel) return; gel = true; clearTimeout(prevu); let fait = false;
      const va = () => { if (!fait) { fait = true; location.reload(); } };
      if (!attente && prof <= 0) { va(); return; }
      addEventListener('popstate', () => setTimeout(va, 0), { once: true }); setTimeout(va, 600);
      if (!attente) history.go(-prof);
    },
    get taille() { return pile(); }
  };

  /* Pages plein écran (exercice, recette, mode cuisine) : une entrée chacune ; « retour » actionne leur croix. */
  const vp = document.querySelector('.viewport'); if (!vp) return;
  const jetons = new Map();
  /* Ce qui est sous une fiche ou une page plein écran ne reçoit plus le focus ni le lecteur d'écran. */
  function inertie() {
    const ob = document.getElementById('ob'), sh = document.getElementById('sheet');
    const plein = !!vp.querySelector(':scope > .mu-ov') || (ob && !ob.hidden), fiche = sh && !sh.hidden;
    const pages = vp.querySelectorAll(':scope > .sp-pg'); // mode simplifié : pages posées par-dessus une rubrique (simple.js)
    vp.querySelectorAll(':scope > .screen, :scope > .tabbar5').forEach((el) => { el.inert = !!(plein || fiche || pages.length); });
    pages.forEach((el, i) => { el.inert = !!(plein || fiche || i < pages.length - 1); });
  }
  T.inertie = inertie;
  new MutationObserver((ms) => {
    ms.forEach((m) => {
      m.addedNodes.forEach((n) => { if (n.classList && n.classList.contains('mu-ov')) jetons.set(n, T.ouvre(() => { jetons.delete(n); const x = n.querySelector('[data-x],[data-r="close"],[data-c="x"]'); if (x) x.click(); else n.remove(); })); });
      m.removedNodes.forEach((n) => { if (jetons.has(n)) { T.ferme(jetons.get(n)); jetons.delete(n); } });
    });
    inertie();
  }).observe(vp, { childList: true });
  ['ob', 'sheet'].forEach((id) => { const el = document.getElementById(id); if (el) new MutationObserver(inertie).observe(el, { attributes: true, attributeFilter: ['hidden'] }); });
  plusTard(); // page rechargée alors que des entrées restaient : on revient à la première
})();
