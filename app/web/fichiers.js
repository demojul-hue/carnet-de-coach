/* Fichiers .fit dans Moi : ajouter des séances exportées de l'appli Suunto, de Polar Flow ou d'une autre montre.
   Les fichiers sont lus sur le téléphone (app/src/v2/donnees.ts › importerFichiers) ; ils ne sont envoyés nulle part. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const D = () => window.TempoDonnees || {};
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const NOTE = `<ol class="nl-note">
    <li><span>Suunto : dans l’appli Suunto, ouvre une séance, touche les trois points en haut à droite, puis choisis le format FIT.</span></li>
    <li><span>Polar : sur flow.polar.com, ouvre une séance et exporte-la en FIT.</span></li>
    <li><span>Choisis ici un ou plusieurs fichiers .fit, ou un .zip qui les contient.</span></li></ol>
    <p class="src"><span>Les fichiers sont lus sur ton téléphone ; ils ne sont envoyés nulle part.</span> <span>Une séance déjà présente n’est pas ajoutée deux fois.</span></p>`;
  // une phrase par <span> : chacune est traduite à part
  const bilan = (r) => [`séances lues : ${r.lues}`, `ajoutées : ${r.ajoutees}`, r.completees ? `complétées : ${r.completees}` : '', r.ignorees ? `fichiers ignorés (sport non suivi ou fichier illisible) : ${r.ignorees}` : '']
    .filter(Boolean).map((t) => `<span>${t}</span>`).join(' · ');
  function ouvrir(res, err) {
    openSheet('Fichiers .fit', 'Ajouter des séances', `${res ? `<p class="st-ok" role="status">${bilan(res)}</p>` : NOTE}
      ${err ? `<p class="nl-err" role="alert">${esc(err)}</p>` : ''}
      <p class="st-prog mono" id="fi-prog" aria-live="polite"></p>
      <div class="ph-act"><label class="pill${res ? ' ghost' : ''} st-file"><input type="file" multiple id="fi-fit" class="sr"><span>Choisir des fichiers</span></label>${res ? '<button type="button" class="pill" data-fi="fin">Terminé</button>' : ''}</div>`);
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-fichiers]')) { e.preventDefault(); ouvrir(); return; }
    if (!e.target.closest('[data-fi="fin"]')) return;
    try { sessionStorage.setItem('tempo-onglet', 'moi'); } catch (err) { /* */ }
    TempoRetour.recharge();
  });
  document.addEventListener('change', async (e) => {
    if (e.target.id !== 'fi-fit') return;
    const l = [...(e.target.files || [])]; if (!l.length) return;
    const prog = $('#fi-prog'); document.querySelectorAll('#sheet-b .ph-act .pill').forEach((x) => x.classList.add('busy'));
    let res = null, err = null;
    try { res = await D().importerFichiers(l, (m) => { if (prog) prog.textContent = m; }); } catch (x) { err = x.message || String(x); }
    closeSheet(); setTimeout(() => ouvrir(res, err), 350);
  });
  window.TempoFichiers = { bilan };
})();
