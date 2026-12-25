/* Strava dans Moi : importer (ou réimporter) l'archive .zip à tout moment, sans repasser par l'onboarding.
   Le fichier est lu sur le téléphone (app/src/v2/donnees.ts › importerStrava) ; il n'est envoyé nulle part. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const D = () => window.TempoDonnees || {};
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const NOTE = `<ol class="nl-note">
    <li><span>Sur strava.com, dans un navigateur : l’appli Strava ne permet pas l’export.</span></li>
    <li><span>Touche ta photo de profil en haut à droite, puis Paramètres, puis Mon compte.</span></li>
    <li><span>Sous « Télécharger ou supprimer ton compte », touche Commencer, puis « Demander ton archive ». Rien n’est supprimé.</span></li>
    <li><span>Strava t’envoie un e-mail avec un lien, parfois après quelques heures.</span></li>
    <li><span>Télécharge le fichier .zip et choisis-le ici, tel quel, sans le décompresser.</span></li></ol>
    <p class="src"><span>Le fichier est lu sur ton téléphone ; il n’est envoyé nulle part.</span> <span>Les séances déjà reçues de ta montre ne sont pas ajoutées deux fois.</span></p>`;
  const quand = (t) => new Date(t).toLocaleDateString('fr-BE', { day: 'numeric', month: 'long', year: 'numeric' });
  function ouvrir(res, err) {
    const imp = D().stravaImport && D().stravaImport();
    const etat = imp ? `<p><b>${imp.at ? `Archive importée le ${quand(imp.at)}` : 'Archive importée'}</b>${imp.n != null ? ` <span>· ${imp.n} courses lues, ${imp.ajoutees} nouvelles séances.</span>` : ''}</p>` : '<p><span>Aucune archive importée pour l’instant.</span></p>';
    const ok = res ? `<p class="st-ok" role="status"><b>Import terminé :</b> <span>${res.sorties} courses lues, ${res.ajoutees} nouvelles séances.</span> <span>${res.ajoutees ? '' : 'Elles étaient toutes déjà là, venues de ta montre.'}</span></p>` : '';
    const plan = res && window.TempoOnboarding && window.TempoVrai && window.TempoVrai.plan ? '<button type="button" class="pill" data-st="plan">Refaire mon plan avec ces données</button>' : '';
    openSheet('Strava', imp ? 'Réimporter ton archive' : 'Importer ton archive', `${ok}${etat}${res ? '' : NOTE}
      ${err ? `<p class="nl-err" role="alert">${esc(err)}</p>` : ''}
      <p class="st-prog mono" id="st-prog" aria-live="polite"></p>
      <div class="ph-act">${plan}<label class="pill${plan ? ' ghost' : ''} st-file"><input type="file" accept=".zip,application/zip" id="st-zip" class="sr"><span>${imp || res ? 'Choisir une autre archive (.zip)' : 'Choisir l’archive (.zip)'}</span></label>${res ? '<button type="button" class="pill ghost" data-st="fin">Terminé</button>' : ''}</div>`);
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-strava]')) { e.preventDefault(); ouvrir(); return; }
    const b = e.target.closest('[data-st]'); if (!b) return;
    if (b.dataset.st === 'plan') { b.disabled = true; if (!window.TempoOnboarding.majPlan()) { closeSheet(); TempoRetour.recharge(); } }
    else { try { sessionStorage.setItem('tempo-onglet', 'moi'); } catch (err) { /* */ } TempoRetour.recharge(); }
  });
  document.addEventListener('change', async (e) => {
    if (e.target.id !== 'st-zip') return;
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const prog = $('#st-prog'); $$('.ph-act .pill, .st-file', $('#sheet-b')).forEach((x) => x.classList.add('busy'));
    try {
      const res = await D().importerStrava(f, (m) => { if (prog) prog.textContent = m; });
      closeSheet(); setTimeout(() => ouvrir(res), 350);
    } catch (err) { closeSheet(); setTimeout(() => ouvrir(null, err.message || String(err)), 350); }
  });
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
})();
