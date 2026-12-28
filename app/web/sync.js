/* Synchronisation de la montre après l'onboarding : à l'ouverture de l'appli, au retour au premier plan (au plus toutes
   les 10 min), et à la demande dans Moi. Nouvelles séances : la page se recharge pour que tous les écrans les montrent
   (sauf si une fiche ou l'onboarding est ouvert : un bandeau propose alors de les afficher). */
(function () {
  const D = () => window.TempoDonnees || {};
  const ongletActif = () => { const s = document.querySelector('.screen.active'); return s ? s.id.replace(/^s-/, '') : 'jour'; };
  const occupe = () => { const sh = document.getElementById('sheet'), ob = document.getElementById('ob'); return (sh && !sh.hidden) || (ob && !ob.hidden && ob.innerHTML.trim()) || !!document.querySelector('.sp-pg, .sp-plein'); };
  const recharger = () => { try { sessionStorage.setItem('tempo-onglet', ongletActif()); } catch (e) { /* */ } TempoRetour.recharge(); };
  function bandeau(n) {
    let b = document.getElementById('sync-b');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'sync-b'; b.className = 'sync-b'; b.addEventListener('click', recharger); document.body.appendChild(b); }
    b.innerHTML = `<span>${n > 1 ? n + ' nouvelles séances reçues' : 'Nouvelle séance reçue'}</span><b>Afficher</b>`;
    b.hidden = false;
  }
  async function lancer(force) {
    const r = await (D().synchroAuto ? D().synchroAuto(force) : null);
    majMoi();
    if (r && r.nouvelles > 0) { if (occupe()) bandeau(r.nouvelles); else recharger(); }
    return r;
  }
  // Moi : dernière synchro et « Synchroniser maintenant »
  const ilya = (t) => { if (!t) return 'jamais'; const m = Math.round((Date.now() - t) / 60e3); return m < 1 ? 'à l’instant' : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`; };
  function majMoi(txt) {
    const ul = document.getElementById('services'); if (!ul || !(D().connecte && D().connecte())) return;
    let b = document.getElementById('sync-now');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'sync-now'; b.className = 'link-row reveal in'; ul.after(b); }
    let last = null; try { last = JSON.parse(localStorage.getItem('coach-sync') || '{}').last; } catch (e) { /* */ }
    b.innerHTML = `<span><span>Synchroniser maintenant</span> <span class="mono sync-l">${txt || 'dernière synchro ' + ilya(last)}</span></span><span class="arr" aria-hidden="true">↻</span>`;
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('#sync-now'); if (!b || b.disabled) return;
    b.disabled = true; majMoi('synchronisation…');
    const r = await lancer(true); b.disabled = false;
    if (r && r.erreur) majMoi(r.erreur); else if (r && !r.nouvelles) majMoi('à jour · aucune nouvelle séance');
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) lancer(false); });
  majMoi();
  setTimeout(() => lancer(false), 1500);
  window.TempoSync = { lancer };
})();
