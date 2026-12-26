/* Sans montre : noter une sortie à la main (durée, distance facultative, ressenti), la retrouver, la supprimer ; et le ressenti
   du matin, gardé pour la journée. Une sortie notée compte dans la semaine et le plan, jamais dans le niveau (core/manuel.ts). */
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const D = () => window.TempoDonnees || {}, V = window.TempoVrai || {};
  const RPE = ['Très facile', 'Facile', 'Correct', 'Dur', 'Très dur'];
  const jourIso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const recharger = () => {
    const el = $('.screen.active'), id = el ? el.id.replace('s-', '') : 'jour';
    try { sessionStorage.setItem('tempo-onglet', id); } catch (e) { /* */ } TempoRetour.recharge();
  };
  // « Ajouter une sortie sans montre » : inutile sous la liste quand une montre est reliée (elle reste dans « Toutes tes séances »)
  const lien = $('#sm-plan'); if (lien && V.connecte) lien.remove();

  function ouvrir() {
    const auj = jourIso(Date.now());
    openSheet('Tes sorties', 'Ajouter une sortie', `<form class="sm-f" id="sm-f" novalidate>
      <label><span>Jour</span><input type="date" name="jour" value="${auj}" max="${auj}" required></label>
      <label><span>Durée, en minutes</span><input type="text" inputmode="numeric" name="min" placeholder="30" autocomplete="off" required></label>
      <label><span>Distance en km, si tu la connais</span><input type="text" inputmode="decimal" name="km" placeholder="—" autocomplete="off"></label>
      <p class="fl-l" id="sm-r">Ton ressenti</p>
      <div class="chips3" role="group" aria-labelledby="sm-r">${RPE.map((l, i) => `<button type="button" class="ch3" data-sm-rpe="${i + 1}" aria-pressed="false">${l}</button>`).join('')}</div>
      <p class="nl-err" id="sm-err" role="alert"></p>
      <button type="submit" class="pill">Enregistrer</button>
      <p class="src"><span>Elle compte dans ta semaine et dans ton plan.</span> <span>Elle ne change pas ton niveau : Tempo ne le calcule que sur des sorties mesurées.</span></p>
    </form>`);
  }
  function voir(id) {
    const m = (D().manuelles ? D().manuelles() : []).find((x) => x.id === id); if (!m) return;
    const d = new Date(m.date), km = m.km ? String(Math.round(m.km * 10) / 10).replace('.', ',') + ' km' : '—';
    openSheet(d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }), 'Sortie notée à la main', `<div class="kv"><span>Durée</span><span>${m.min} min</span><span>Distance</span><span>${km}</span><span>Ressenti</span><span>${m.rpe ? RPE[m.rpe - 1] : '—'}</span></div>
      <div class="ph-act"><button type="button" class="pill danger" data-sm-retire="${m.id}">Supprimer cette sortie</button><button type="button" class="pill ghost" data-histo>Toutes tes séances</button></div>`);
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-sortie]')) { ouvrir(); return; }
    const r = e.target.closest('[data-sm]'); if (r) { voir(r.dataset.sm); return; }
    const p = e.target.closest('[data-sm-rpe]'); if (p) { const on = p.getAttribute('aria-pressed') !== 'true'; $$('[data-sm-rpe]').forEach((b) => b.setAttribute('aria-pressed', String(on && b === p))); return; }
    const x = e.target.closest('[data-sm-retire]'); if (x) { x.disabled = true; D().retirerSortie(x.dataset.smRetire).then(recharger); return; }
    const c = e.target.closest('.ck'); if (c) { try { localStorage.setItem('tempo-matin', JSON.stringify({ jour: jourIso(Date.now()), v: c.dataset.ck })); } catch (err) { /* */ } matin(); }
  });
  document.addEventListener('submit', async (e) => {
    if (e.target.id !== 'sm-f') return; e.preventDefault();
    const f = e.target, b = $('button[type=submit]', f), p = $('[data-sm-rpe][aria-pressed=true]', f); if (b.disabled) return; b.disabled = true;
    let r; try { r = await D().ajouterSortie({ jour: f.jour.value, min: f.min.value, km: f.km.value, rpe: p ? +p.dataset.smRpe : null }); } catch (err) { console.error(err); r = { erreur: 'Enregistrement impossible : la mémoire du téléphone est peut-être pleine.' }; }
    if (r.erreur) { b.disabled = false; $('#sm-err').textContent = r.erreur; return; }
    recharger();
  });

  // ressenti du matin : gardé pour la journée, avec ce que ça change
  const DIT = {
    fatigue: 'Repose-toi, ou marche 20 à 30 minutes. Si tu cours quand même : court, et en pouvant parler.',
    normal: 'Une sortie facile te va bien : tu dois pouvoir parler en courant.',
    forme: 'Profites-en pour courir, sans forcer : garde de l’envie pour la prochaine sortie.'
  };
  function matin() {
    let v = null; try { const j = JSON.parse(localStorage.getItem('tempo-matin') || 'null'); v = j && j.jour === jourIso(Date.now()) ? j.v : null; } catch (e) { v = null; }
    $$('.ck').forEach((b, i) => { const on = b.dataset.ck === v; b.setAttribute('aria-checked', String(on)); b.tabIndex = on || (!DIT[v] && !i) ? 0 : -1; });
    const p = $('#ck-dit'); if (p) p.textContent = (V.sante && V.sante.bloque) ? '' : DIT[v] || '';
  }
  // flèches du clavier dans le groupe de choix
  document.addEventListener('keydown', (e) => {
    const c = e.target.closest && e.target.closest('.ck'), s = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!c || !s) return;
    e.preventDefault(); const L = $$('.ck'), n = L[(L.indexOf(c) + s + L.length) % L.length]; n.click(); n.focus();
  });
  matin();

  // « Compléter ton profil » : seulement s'il manque vraiment quelque chose, et ce qui manque
  document.addEventListener('tempo-profil-lu', () => {
    const li = $('#deb-profil'), M = window.TempoOnboarding && window.TempoOnboarding.manque ? window.TempoOnboarding.manque() : []; if (!li) return;
    li.hidden = !M.length; if (!M.length) return;
    $('.tg-b', li).dataset.obGoto = M[0][0]; $('small', li).innerHTML = '<span>à remplir</span> : ' + M.map(([, n]) => `<span>${n}</span>`).join(', ');
  });
})();
