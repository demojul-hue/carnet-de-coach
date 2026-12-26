/* Test d'effort saisi à la main (Progrès › Allures) : FC max, FC de repos, SV1 et SV2 (FC et allure), VMA,
   puis les 5 zones déduites des seuils, chacune corrigeable. Gardé dans tempo-test (core/testeffort.ts, window.TempoTest) ;
   les zones de Progrès et le moteur du plan le prennent avant leurs estimations. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const TT = () => window.TempoTest;
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lire = () => (TT() ? TT().lire(get) : null);
  const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const dateTxt = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  /** Bloc affiché dans Progrès › Allures, sous les seuils. */
  function bloc() {
    if (!TT()) return '';
    const t = lire();
    if (!t) return `<button type="button" class="pr-test pr-in" data-test="ouvrir"><span><b>Tu as fait un test d’effort ?</b><small>Saisis tes seuils : ils remplacent les estimations.</small></span><span aria-hidden="true">→</span></button>`;
    const z = TT().zones(t), err = TT().controle(t);
    // plan fait avant l'enregistrement du test : on propose de le recalculer (le moteur lit input.test)
    let ep = null; try { const j = JSON.parse(get('tempo-profil') || 'null'); ep = j && j.EP && !j.EP.nolio ? j.EP : null; } catch (e) { ep = null; }
    const at = +(get('tempo-test-at') || 0), aJour = ep && ep.cree && at && ep.cree >= at;
    const btn = !err.length && ep && !aJour && window.TempoOnboarding ? `<button type="button" class="pill te-plan pr-in" data-test="plan">Recalculer mon plan avec ce test</button><p class="pr-n pr-in te-plan-n"><span>Même objectif.</span> <span>Le plan repart de cette semaine, avec tes seuils et tes allures mesurés.</span></p>` : '';
    return btn + `<button type="button" class="pr-test on pr-in" data-test="ouvrir"><span><b>Ton test d’effort${t.date ? ` · <span>${dateTxt(t.date)}</span>` : ''}</b><small>${err.length ? '<span>Valeurs à vérifier : elles ne sont pas utilisées.</span>' : `<span>Utilisé pour tes zones et tes allures de Progrès.</span>${z && z.main ? ' <span>Zones corrigées à la main.</span>' : ''}`}</small></span><span aria-hidden="true">Modifier</span></button>`;
  }

  const CH = [['date', 'Date du test', 'date', ''], ['hrMax', 'FC max (bpm)', 'numeric', '192'], ['hrRest', 'FC de repos (bpm)', 'numeric', '48'],
    ['vt1', 'SV1 · FC (bpm)', 'numeric', '152'], ['paceVt1', 'SV1 · allure (min/km)', 'text', '5:00'],
    ['vt2', 'SV2 · FC (bpm)', 'numeric', '174'], ['paceVt2', 'SV2 · allure (min/km)', 'text', '4:05'], ['vma', 'VMA (km/h)', 'decimal', '17,5']];
  const ZN = ['Z2', 'Z3', 'Z4', 'Z5'];

  function lireForm(sh) {
    const v = (k) => ($(`[data-tk="${k}"]`, sh) || {}).value || '';
    const d = v('date');
    const raw = { date: d ? Date.parse(d + 'T12:00:00') : null };
    CH.slice(1).forEach(([k]) => { raw[k] = v(k).trim() === '' ? null : v(k).trim(); });
    const zs = ZN.map((_, i) => v('z' + i).trim());
    raw.zones = zs.every((x) => x !== '') ? zs.map(Number) : null;
    return TT().nettoyer(raw);
  }
  function zonesForm(sh, t, force) {
    const d = TT().zonesDeduites(t);
    ZN.forEach((_, i) => { const inp = $(`[data-tk="z${i}"]`, sh); if (inp && (force || !inp.value) && d) inp.value = d[i]; });
    const box = $('.te-z', sh); if (box) box.hidden = !d && !(t.zones);
  }
  function verifier(sh) {
    const t = lireForm(sh), err = TT().controle(t);
    const e = $('.te-err', sh); e.innerHTML = err.map((m) => `<span>${esc(m)}</span>`).join(' '); e.hidden = !err.length;
    $('[data-test="ok"]', sh).disabled = TT().vide(t) || err.length > 0;
    return t;
  }

  function ouvrir() {
    const t = lire() || TT().nettoyer({});
    const val = (k) => k === 'date' ? (t.date ? iso(t.date) : '') : k === 'paceVt1' || k === 'paceVt2' ? TT().allureTxt(t[k]) : t[k] != null ? String(t[k]).replace('.', ',') : '';
    const z = t.zones || TT().zonesDeduites(t) || ['', '', '', ''];
    window.openSheet('Test d’effort', 'Tes valeurs mesurées', `<p><span>Recopie ton compte rendu.</span> <span>Laisse vide ce que tu n’as pas.</span></p>
      <div class="te-g">${CH.map(([k, l, im, ph]) => `<label class="te-f${k === 'date' ? ' w' : ''}"><span>${l}</span><input class="nl-inp" data-tk="${k}" ${im === 'date' ? 'type="date"' : `inputmode="${im}"`} placeholder="${ph}" value="${esc(val(k))}"></label>`).join('')}</div>
      <div class="te-z"${t.vt1 && t.vt2 ? '' : ' hidden'}><p class="nl-lab"><span>Zones : début de chaque zone (bpm).</span> <span>Calculées depuis SV1 et SV2, corrige-les si ton compte rendu dit autre chose.</span></p>
        <div class="te-g z">${ZN.map((n, i) => `<label class="te-f"><span>${n}</span><input class="nl-inp" data-tk="z${i}" inputmode="numeric" value="${esc(z[i])}"></label>`).join('')}</div>
        <button type="button" class="te-lien mono" data-test="recalc">Recalculer depuis les seuils</button></div>
      <p class="nl-err te-err" role="alert" hidden></p>
      <div class="te-act"><button type="button" class="pill" data-test="ok">Enregistrer</button>${lire() ? '<button type="button" class="pill ghost" data-test="suppr">Effacer mon test</button>' : ''}</div>
      <p class="src">Seuils SV1 et SV2 : modèle à 3 zones de Seiler (2010). Découpage en 5 zones : règle de terrain de Tempo.</p>`);
    const sh = $('#sheet'); if (sh) verifier(sh);
  }
  document.addEventListener('input', (e) => {
    const k = e.target.dataset && e.target.dataset.tk, sh = e.target.closest && e.target.closest('#sheet'); if (!k || !sh || !TT()) return;
    if (k === 'vt1' || k === 'vt2' || k === 'hrMax') zonesForm(sh, lireForm(sh), true);
    verifier(sh);
  });

  function recharger() { try { sessionStorage.setItem('tempo-onglet', 'progres'); } catch (e) { /* */ } TempoRetour.recharge(); }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-test]'); if (!b || b.disabled || !TT()) return;
    const a = b.dataset.test, sh = b.closest('#sheet');
    if (a === 'ouvrir') { e.preventDefault(); ouvrir(); }
    else if (a === 'recalc' && sh) zonesForm(sh, lireForm(sh), true);
    else if (a === 'ok' && sh) {
      const t = verifier(sh); if (TT().controle(t).length || TT().vide(t)) return;
      // zones identiques à celles déduites : on ne garde pas de « correction à la main »
      const d = TT().zonesDeduites(t); if (t.zones && d && t.zones.every((x, i) => x === d[i])) t.zones = null;
      try { localStorage.setItem(TT().CLE, JSON.stringify(t)); localStorage.setItem('tempo-test-at', String(Date.now())); localStorage.removeItem('tempo-fcmax'); } catch (err) { /* stockage plein */ }
      recharger();
    } else if (a === 'plan') {
      e.preventDefault(); b.disabled = true;
      const TO = window.TempoOnboarding;
      if (!TO || !TO.majPlan()) { b.disabled = false; b.textContent = 'Impossible : définis d’abord un objectif à venir'; }
    } else if (a === 'suppr') {
      try { localStorage.removeItem(TT().CLE); localStorage.removeItem('tempo-test-at'); localStorage.removeItem('tempo-fcmax'); } catch (err) { /* */ }
      recharger();
    }
  });
  window.TempoTestUI = { bloc, ouvrir };
})();
