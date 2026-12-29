/* Onglet Feedback : un bug, une idée, envoyés au serveur avec ce qui aide à corriger (version, écran d'où l'on vient,
   appareil, langue). Moi › Administration : la liste des retours, lue avec le code administrateur (ADMIN_CODE),
   gardé sur ce téléphone. Serveur : worker/src/feedback.js. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const scr = $('#s-feedback'); if (!scr) return;
  const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const NOMS = { jour: 'Aujourd’hui', plan: 'Plan', muscu: 'Muscu', nutrition: 'Nutrition', progres: 'Progrès', moi: 'Moi', coach: 'Le mot du coach', feedback: 'Feedback' };
  const TYPES = [['bug', 'Un bug'], ['idee', 'Une idée'], ['autre', 'Autre chose']];
  const version = () => ($('meta[name="tempo-version"]') || {}).content || 'dev';
  const appareil = () => {
    const ua = navigator.userAgent || '';
    const os = /iPhone|iPad/.test(ua) ? 'iOS ' + ((/OS (\d+[_\d]*)/.exec(ua) || [])[1] || '').replace(/_/g, '.') : /Android/.test(ua) ? 'Android ' + ((/Android ([\d.]+)/.exec(ua) || [])[1] || '') : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : 'autre';
    const nav = /CriOS|Chrome/.test(ua) ? 'Chrome' : /FxiOS|Firefox/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : 'navigateur';
    const pwa = matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'appli installée' : 'dans le navigateur';
    return `${os.trim()} · ${nav} · ${innerWidth}×${innerHeight} · ${pwa}`;
  };
  const jeton = () => { try { return (JSON.parse(localStorage.getItem('coach-sync') || '{}') || {}).token || ''; } catch (e) { return ''; } };
  const appel = async (path, body) => {
    const h = { 'Content-Type': 'application/json' }, t = jeton(); if (t) h.Authorization = 'Bearer ' + t;
    const r = await fetch(path, { method: 'POST', headers: h, body: JSON.stringify(body) });
    if (!r.ok) throw new Error((await r.text().catch(() => '')) || 'Envoi impossible (' + r.status + ').');
    return r.json();
  };

  // écran d'où l'on vient : le dernier onglet ouvert avant Feedback
  let avant = 'jour';
  new MutationObserver(() => { const a = $('.screen.active'); const id = a && a.id.replace(/^s-/, ''); if (id && id !== 'feedback') avant = id; })
    .observe($('.viewport') || document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });

  /* Mes retours : gardés sur ce téléphone (id, clé, début du message) ; le statut est relu sur le serveur
     (Envoyé, Vu, Corrigé, tel que l'administrateur l'a mis). */
  const MES = 'tempo-feedback-mes';
  const lireMes = () => { try { const v = JSON.parse(localStorage.getItem(MES) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const ecrireMes = (L) => { try { localStorage.setItem(MES, JSON.stringify(L.slice(0, 50))); } catch (e) { /* */ } };
  const STU = { nouveau: 'Envoyé', vu: 'Vu', corrige: 'Corrigé', efface: 'Clos' };
  const TYPN = { bug: 'Bug', idee: 'Idée', autre: 'Autre' };
  const jourTxt = (t) => new Date(t).toLocaleDateString(document.documentElement.lang || 'fr', { day: 'numeric', month: 'short' });
  const mesHTML = () => { const L = lireMes(); if (!L.length) return '';
    return `<div class="sec-h fb-mes-h"><span class="mono">Mes retours</span><span class="mono">${L.length}</span></div>
      <ol class="fb-mes">${L.map((m) => `<li><div><p class="fb-h mono"><span>${TYPN[m.type] || 'Autre'}</span> · <span>${jourTxt(m.at)}</span></p><p class="fb-m" translate="no">${esc(m.msg)}</p></div><span class="fb-stu st-${m.statut || 'nouveau'}">${STU[m.statut || 'nouveau']}</span></li>`).join('')}</ol>
      <p class="body-s grey fb-mes-n"><span>« Corrigé » : la correction est dans la dernière version de Tempo.</span></p>`; };
  let relu = 0;
  async function relire() {
    const L = lireMes(); if (!L.length || Date.now() - relu < 20000) return; relu = Date.now();
    try {
      const j = await appel('/feedback/mes', { ids: L.map((m) => ({ id: m.id, cle: m.cle })) });
      const S = Object.fromEntries((j.items || []).map((x) => [x.id, x.statut]));
      const N = lireMes().map((m) => S[m.id] ? { ...m, statut: S[m.id] } : m); ecrireMes(N);
      const z = $('.fb-mes-z', scr); if (z) z.innerHTML = mesHTML();
    } catch (e) { /* hors ligne : on garde les derniers statuts connus */ }
  }
  new MutationObserver(() => { if (scr.classList.contains('active')) relire(); }).observe(scr, { attributes: true, attributeFilter: ['class'] });

  let type = 'bug', envoye = false;
  const box = $('#fb', scr);
  function dessiner() {
    if (envoye) {
      box.innerHTML = `<div class="fb-ok"><p class="fb-big">Merci.</p><p class="body-s"><span>Ton retour est arrivé.</span> <span>Il sera lu et, si c’est un bug, corrigé dans une prochaine version.</span></p>
        <button type="button" class="pill" data-fb="encore">Envoyer un autre retour</button></div><div class="fb-mes-z">${mesHTML()}</div>`;
      return;
    }
    box.innerHTML = `<p class="fb-intro"><span>Un bug, une idée, quelque chose de pas clair ?</span> <span>Dis-le ici : chaque retour aide à améliorer Tempo.</span></p>
      <div class="sec-h"><span class="mono">C’est…</span></div>
      <div class="fb-types" role="group" aria-label="Type de retour">${TYPES.map(([k, l]) => `<button type="button" class="ch3" data-fb="type" data-v="${k}" aria-pressed="${type === k}">${l}</button>`).join('')}</div>
      <label class="fb-l" for="fb-msg">${type === 'bug' ? 'Ce qui s’est passé, et ce que tu attendais' : type === 'idee' ? 'Ton idée' : 'Ton message'}</label>
      <textarea id="fb-msg" class="fb-in" rows="6" maxlength="2000" placeholder="${type === 'bug' ? 'Ex. : sur Plan, je touche « Déplacer » et rien ne se passe.' : ''}"></textarea>
      <label class="fb-l" for="fb-contact">Pour te répondre (facultatif)</label>
      <input id="fb-contact" class="fb-in" type="text" maxlength="120" autocomplete="email" placeholder="E-mail ou prénom">
      <details class="fb-info"><summary class="mono">Envoyé avec ton message</summary><ul class="mono">
        <li><span>Écran : </span><span>${esc(NOMS[avant] || avant)}</span></li><li><span>Version : </span><span translate="no">${esc(version())}</span></li>
        <li><span>Appareil : </span><span translate="no">${esc(appareil())}</span></li></ul>
        <p class="body-s grey"><span>Rien d’autre : ni tes séances, ni ton bilan de santé.</span></p></details>
      <p class="nl-err fb-err" role="alert" hidden></p>
      <button type="button" class="pill fb-send" data-fb="envoyer" disabled>Envoyer</button><div class="fb-mes-z">${mesHTML()}</div>`;
  }
  dessiner();
  scr.addEventListener('input', (e) => { if (e.target.id === 'fb-msg') $('.fb-send', scr).disabled = e.target.value.trim().length < 3; });
  scr.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-fb]'); if (!b) return;
    const a = b.dataset.fb;
    if (a === 'type') { const msg = $('#fb-msg', scr).value, c = $('#fb-contact', scr).value; type = b.dataset.v; dessiner(); $('#fb-msg', scr).value = msg; $('#fb-contact', scr).value = c; $('.fb-send', scr).disabled = msg.trim().length < 3; return; }
    if (a === 'encore') { envoye = false; dessiner(); return; }
    if (a === 'envoyer') {
      const msg = $('#fb-msg', scr).value.trim(), err = $('.fb-err', scr); if (msg.length < 3) return;
      b.disabled = true; b.textContent = 'Envoi…'; err.hidden = true;
      try {
        const r = await appel('/feedback', { type, msg, contact: $('#fb-contact', scr).value.trim(), ecran: avant, version: version(), appareil: appareil(), lang: document.documentElement.lang || 'fr' });
        if (r && r.id && r.cle) ecrireMes([{ id: r.id, cle: r.cle, at: Date.now(), type, msg: msg.slice(0, 140), statut: 'nouveau' }, ...lireMes()]);
        envoye = true; dessiner();
      } catch (x) { err.textContent = navigator.onLine === false ? 'Pas de connexion : réessaie quand tu as du réseau.' : x.message; err.hidden = false; b.disabled = false; b.textContent = 'Envoyer'; }
    }
  });

  /* ═════ Moi › Administration : les retours reçus ═════ */
  const moi = $('#s-moi');
  if (moi) {
    moi.insertAdjacentHTML('beforeend', `<div class="sec-h reveal"><span class="mono">Administration</span><span class="mono">retours des utilisateurs</span></div>
      <button type="button" class="link-row reveal" data-fb="admin"><span>Lire les retours</span><span class="arr" aria-hidden="true">→</span></button>
      <button type="button" class="link-row reveal" data-fb="modules" hidden><span></span><span class="arr" aria-hidden="true">→</span></button>`);
  }
  const CODE = 'tempo-admin';
  const code = () => { try { return localStorage.getItem(CODE) || ''; } catch (e) { return ''; } };
  /* Version en test « modules » (modules.js), réservée à l'administrateur : proposée seulement si un code est gardé ici, ouverte et
     gardée seulement si le serveur accepte ce code. Un code refusé retire la version et le code ; hors ligne, rien ne change. */
  const enTest = () => document.documentElement.classList.contains('modules');
  const TXT_TEST = () => enTest() ? 'Revenir au mode pro' : 'Essayer le mode pro en modules (en test)';
  const majTest = () => { const b = moi && $('[data-fb="modules"]', moi); if (b) { b.hidden = !code(); b.firstElementChild.textContent = TXT_TEST(); } };
  const choisir = (v) => { try { if (v) localStorage.setItem('tempo-version', v); else localStorage.removeItem('tempo-version'); sessionStorage.setItem('tempo-onglet', 'jour'); } catch (e) { /* */ } window.TempoRetour.recharge(); };
  const refuse = (x) => { if (!/incorrect/.test(x.message)) return false; try { localStorage.removeItem(CODE); } catch (e) { /* */ } majTest(); return true; };
  async function modules() {
    if (enTest()) { choisir(''); return; }
    try { await appel('/feedback/admin', { code: code(), action: 'verifier' }); choisir('modules'); }
    catch (x) { refuse(x); window.openSheet('Administration', 'Impossible d’ouvrir', `<p>${esc(navigator.onLine === false ? 'Pas de connexion : réessaie quand tu as du réseau.' : x.message)}</p>`); }
  }
  majTest();
  if (enTest()) appel('/feedback/admin', { code: code(), action: 'verifier' }).catch((x) => { if (refuse(x)) choisir(''); });
  const dateTxt = (t) => new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const ST = { nouveau: 'Nouveau', vu: 'Vu', corrige: 'Corrigé' };
  async function admin(action) {
    const c = code();
    if (!c) {
      window.openSheet('Administration', 'Code administrateur', `<p><span>Entre le code ADMIN_CODE réglé sur le serveur.</span> <span>Il reste sur ce téléphone.</span></p>
        <input class="nl-inp" id="fb-code" type="password" autocomplete="off"><p class="nl-err" id="fb-code-err" hidden></p>
        <div class="te-act"><button type="button" class="pill" data-fb="code">Valider</button></div>`);
      return;
    }
    let j;
    try { j = await appel('/feedback/admin', { code: c, ...(action || {}) }); }
    catch (x) {
      refuse(x);
      window.openSheet('Administration', 'Impossible de lire', `<p>${esc(x.message)}</p>`); return;
    }
    majTest();
    window.openSheet('Administration', `${j.items.length} retour${j.items.length > 1 ? 's' : ''}`, `<div class="te-act"><button type="button" class="pill" data-fb="modules">${TXT_TEST()}</button></div><p class="body-s grey"><span>${j.nouveaux} nouveau${j.nouveaux > 1 ? 'x' : ''}.</span></p>
      <ol class="fb-list">${j.items.map((it) => `<li class="st-${it.statut}"><div class="fb-h mono"><span>${{ bug: 'Bug', idee: 'Idée', autre: 'Autre' }[it.type] || it.type} · ${esc(NOMS[it.ecran] || it.ecran || '—')}</span><span>${dateTxt(it.at)}</span></div>
        <p class="fb-m" translate="no">${esc(it.msg)}</p>
        <p class="fb-meta mono" translate="no">${esc([it.contact && 'contact : ' + it.contact, it.compte && 'compte ' + it.compte, it.version, it.appareil, it.lang].filter(Boolean).join(' · '))}</p>
        <div class="fb-st">${Object.keys(ST).map((s) => `<button type="button" class="ch3" data-fb="statut" data-id="${it.id}" data-v="${s}" aria-pressed="${it.statut === s}">${ST[s]}</button>`).join('')}<button type="button" class="ch3" data-fb="effacer" data-id="${it.id}">Effacer</button></div></li>`).join('') || '<li><p class="body-s">Aucun retour pour l’instant.</p></li>'}</ol>`);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fb]'); if (!b || scr.contains(b)) return;
    const a = b.dataset.fb;
    if (a === 'admin') admin();
    else if (a === 'modules') modules();
    else if (a === 'code') { const v = ($('#fb-code') || {}).value || ''; if (v.length < 12) { const er = $('#fb-code-err'); er.textContent = 'Code trop court (12 caractères au moins).'; er.hidden = false; return; } try { localStorage.setItem(CODE, v); } catch (x) { /* */ } admin(); }
    else if (a === 'statut') admin({ action: 'statut', id: b.dataset.id, statut: b.dataset.v });
    else if (a === 'effacer') admin({ action: 'effacer', id: b.dataset.id });
  });
})();
