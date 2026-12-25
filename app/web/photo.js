/* Photo de profil : touche le rond de Moi pour choisir une photo. Elle est réduite à 256 px (JPEG) et gardée sur ce
   téléphone seulement (clé tempo-photo) : elle n'est envoyée à aucun serveur. Elle s'affiche aussi dans le rond en haut des écrans. */
(function () {
  const KEY = 'tempo-photo';
  const lire = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  const appliquer = () => {
    const url = lire();
    document.querySelectorAll('#s-moi .me-av, .top .avatar').forEach((el) => {
      el.classList.toggle('photo', !!url);
      el.style.backgroundImage = url ? `url("${url}")` : '';
    });
  };
  // réduit l'image (carré centré, 256 px) : quelques dizaines de Ko au lieu de plusieurs Mo
  const reduire = (file) => new Promise((ok, ko) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement('canvas'), S = 256, m = Math.min(img.naturalWidth, img.naturalHeight);
      c.width = c.height = S;
      c.getContext('2d').drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, S, S);
      URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(u); ko(new Error('image illisible')); };
    img.src = u;
  });

  const av = document.querySelector('#s-moi .me-av'); if (!av) return;
  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'image/*'; input.className = 'sr'; input.id = 'me-photo'; input.tabIndex = -1; input.setAttribute('aria-label', 'Choisir une photo');
  av.after(input);
  av.setAttribute('role', 'button'); av.tabIndex = 0; av.removeAttribute('aria-hidden');
  av.setAttribute('aria-label', 'Ta photo : touche pour la changer');
  const choisir = () => {
    if (!lire()) { input.click(); return; }
    openSheet('Ta photo', 'Sur ce téléphone seulement', '<p>Ta photo reste sur ce téléphone : elle n’est envoyée à aucun serveur.</p><div class="ph-act"><button type="button" class="pill" data-photo="changer">Changer la photo</button><button type="button" class="pill ghost" data-photo="retirer">Retirer la photo</button></div>');
  };
  av.addEventListener('click', choisir);
  av.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choisir(); } });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-photo]'); if (!b) return;
    closeSheet();
    if (b.dataset.photo === 'changer') input.click();
    else { try { localStorage.removeItem(KEY); } catch (err) { /* */ } appliquer(); }
  });
  input.addEventListener('change', async () => {
    const f = input.files && input.files[0]; input.value = ''; if (!f) return;
    try { localStorage.setItem(KEY, await reduire(f)); appliquer(); }
    catch (e) { openSheet('Ta photo', 'Pas possible', '<p>Cette image n’a pas pu être lue. Essaie une photo au format JPEG ou PNG.</p>'); }
  });
  appliquer();
})();
