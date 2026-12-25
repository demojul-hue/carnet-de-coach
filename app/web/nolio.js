/* Nolio dans Moi : relier le compte Nolio (clé personnelle) pour afficher le plan préparé par ton coach.
   Le serveur vérifie la clé et la garde dans ton espace ; le calendrier est relu à chaque synchro (app/src/v2/donnees.ts). */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const D = () => window.TempoDonnees || {};
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const NOTE = `<ol class="nl-note"><li><span>Ouvre nolio.io dans un navigateur et connecte-toi avec ton compte.</span></li><li><span>Va sur la page API de Nolio (www.nolio.io/api) et crée une clé personnelle.</span></li><li><span>Copie la clé en entier : elle commence par nolio_sk_. Colle-la ci-dessous.</span></li></ol><p class="src"><span>Nolio réserve son API aux abonnés payants.</span> <span>La clé reste sur le serveur de Tempo, dans ton espace ; elle ne sert qu’à lire tes séances.</span></p>`;
  function ouvrir(err) {
    const on = D().nolioConnecte && D().nolioConnecte();
    if (on) {
      const ep = D().planNolioEP && D().planNolioEP();
      openSheet('Nolio', 'Reliée', `<p>${ep ? `<span>Le plan de ton coach est affiché dans Plan et Aujourd’hui.</span> <span>Il est relu à chaque synchro.</span>` : '<span>Aucune séance prévue par ton coach pour l’instant.</span> <span>Le plan de Tempo reste affiché.</span>'}</p><div class="ph-act"><button type="button" class="pill" data-nl="maj">Relire mon plan Nolio</button><button type="button" class="pill ghost" data-nl="off">Déconnecter Nolio</button></div>`);
      return;
    }
    openSheet('Nolio', 'Le plan de ton coach', `<p><span>Ton coach prépare ton plan sur Nolio ?</span> <span>Relie ton compte : Tempo affichera ses séances à leur date, telles quelles.</span></p>${NOTE}<label class="nl-lab" for="nl-key">Ta clé Nolio</label><input class="nl-inp" id="nl-key" type="password" autocomplete="off" spellcheck="false" placeholder="nolio_sk_…">${err ? `<p class="nl-err" role="alert">${esc(err)}</p>` : ''}<div class="ph-act"><button type="button" class="pill" data-nl="on">Relier Nolio</button></div>`);
  }
  const recharger = () => { try { sessionStorage.setItem('tempo-onglet', 'plan'); } catch (e) { /* */ } TempoRetour.recharge(); };
  document.addEventListener('click', async (e) => {
    if (e.target.closest('[data-nolio]')) { e.preventDefault(); ouvrir(); return; }
    const b = e.target.closest('[data-nl]'); if (!b || b.disabled) return;
    const a = b.dataset.nl;
    if (a === 'on') {
      const k = ($('#nl-key') || {}).value || '';
      b.disabled = true; b.textContent = 'Vérification…';
      try { await D().connecterNolio(k); recharger(); } catch (err) { closeSheet(); setTimeout(() => ouvrir(err.message || String(err)), 350); }
    } else if (a === 'off') { b.disabled = true; await D().deconnecterNolio(); recharger(); }
    else if (a === 'maj') { b.disabled = true; b.textContent = 'Lecture…'; await D().chargerPlanNolio(); recharger(); }
  });
})();
