// Veille de nuit des services dont l'appli dépend : l'appli elle-même, Open-Meteo (météo, altitude), Waymarked Trails (parcours),
// BRouter (boucles), Nominatim (lieux). Une petite requête réelle chacun, 20 s au plus. Lancé par .github/workflows/veille.yml ;
// en cas de panne, le travail échoue et GitHub prévient le propriétaire du dépôt.
// Usage : node scripts/veille/veille.mjs [adresse de l'appli]
const APP = (process.argv[2] || 'https://carnet-sync.demojul.workers.dev').replace(/\/+$/, '');
const UA = 'Tempo-veille (https://github.com/demojul-hue/carnet-de-coach)'; // jamais d'adresse e-mail ici
const tests = [
  ['Appli (serveur)', `${APP}/hello`, (j) => j.app === 'carnet-sync'],
  ['Appli (page)', `${APP}/`, null, (t) => /<html/i.test(t)],
  ['Carte du monde (Protomaps, par le serveur)', `${APP}/cartes/source`, (j) => /^(\d{8}|v4)$/.test(j.build)],
  ['Relief (Terrain Tiles)', 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/2120/1391.png', null, (t) => t.length > 1000],
  ['Open-Meteo prévisions', 'https://api.open-meteo.com/v1/forecast?latitude=50.8&longitude=4.4&hourly=temperature_2m&forecast_days=1', (j) => Array.isArray(j.hourly?.temperature_2m)],
  ['Open-Meteo archives', 'https://archive-api.open-meteo.com/v1/archive?latitude=50.8&longitude=4.4&start_date=2025-06-01&end_date=2025-06-01&hourly=temperature_2m', (j) => Array.isArray(j.hourly?.temperature_2m)],
  ['Open-Meteo altitude', 'https://api.open-meteo.com/v1/elevation?latitude=50.8&longitude=4.4', (j) => Array.isArray(j.elevation)],
  ['Waymarked Trails', 'https://hiking.waymarkedtrails.org/api/v1/list/by_area?bbox=480000,6590000,500000,6610000&limit=5', (j) => Array.isArray(j.results)],
  ['BRouter', 'https://brouter.de/brouter?lonlats=4.40,50.80|4.41,50.81&profile=trekking&alternativeidx=0&format=geojson', (j) => Array.isArray(j.features)],
  ['Nominatim', 'https://nominatim.openstreetmap.org/search?q=Bruxelles&format=json&limit=1', (j) => Array.isArray(j) && j.length > 0],
];
let ko = 0;
for (const [nom, url, okJson, okTexte] of tests) {
  const t0 = Date.now(); const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: okJson ? 'application/json' : 'text/html' }, signal: ctl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const t = await r.text(); const bon = okJson ? okJson(JSON.parse(t)) : okTexte(t);
    if (!bon) throw new Error('réponse inattendue');
    console.log(`✓ ${nom} (${Date.now() - t0} ms)`);
  } catch (e) { ko++; console.log(`✗ ${nom} : ${e.name === 'AbortError' ? 'plus de 20 s' : e.message}`); if (process.env.GITHUB_ACTIONS) console.log(`::error title=Veille ${nom}::${e.message}`); }
  finally { clearTimeout(to); }
  await new Promise((ok) => setTimeout(ok, 1100)); // Nominatim : une requête par seconde au plus
}
console.log(ko ? `${ko} service(s) en panne` : 'Tous les services répondent'); process.exit(ko ? 1 : 0);
