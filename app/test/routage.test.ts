import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PMTiles, FileSource } from 'pmtiles';
import { voiesDe } from '../src/core/tuiles.ts';
import { graphe, itineraire, boucle, connexite, dist, facteur, type Voie } from '../src/core/routage.ts';

// Échantillon réel : Sart-Tilman (Liège), carte Protomaps v4, © les contributeurs d'OpenStreetMap (ODbL)
const pm = new PMTiles(new FileSource(new File([fs.readFileSync(new URL('./fixtures/sart-tilman.pmtiles', import.meta.url))], 'sart-tilman.pmtiles')));
const voies = await (async () => { const h = await pm.getHeader(); return voiesDe(pm, [h.minLon, h.minLat, h.maxLon, h.maxLat]); })();

test('Carte réelle : voies lues, graphe presque d’un seul tenant', () => {
  assert.ok(voies.length > 2000);
  assert.ok(voies.some((v) => v.kind === 'path' && v.detail === 'footway') && voies.some((v) => v.kind === 'highway'));
  const g = graphe(voies, 'run'); assert.ok(connexite(g) > 0.93, `connexité ${connexite(g)}`);
});

test('Itinéraire à pied : relie deux points, jamais par l’autoroute', () => {
  const g = graphe(voies, 'run'); const a: [number, number] = [5.565, 50.572], b: [number, number] = [5.597, 50.585];
  const r = itineraire(g, a, b); assert.ok(r);
  const vol = dist(a, b) / 1000; assert.ok(r!.km > vol && r!.km < vol * 3, `${r!.km} km pour ${vol} km à vol d'oiseau`);
  assert.ok(dist(r!.pts[0], a) < 300 && dist(r!.pts[r!.pts.length - 1], b) < 300);
  // aucun point de l'itinéraire n'est sur une autoroute (sommets propres aux autoroutes)
  const auto = new Set(voies.filter((v) => v.kind === 'highway').flatMap((v) => v.pts.slice(1, -1).map((p) => p.join())));
  assert.ok(!r!.pts.some((p) => auto.has(p.join())));
});

test('Boucle : environ la distance voulue, revient au départ, peu d’aller-retour', () => {
  const g = graphe(voies, 'run'); const d: [number, number] = [5.58, 50.578];
  for (const km of [4, 6]) {
    const b = boucle(g, d, km, 45); assert.ok(b, `boucle de ${km} km`);
    assert.ok(Math.abs(b!.km - km) / km < 0.25, `${b!.km} km pour ${km}`);
    assert.ok(dist(b!.pts[0], b!.pts[b!.pts.length - 1]) < 1);
    const seg = new Set<string>(); let doubles = 0; for (let i = 1; i < b!.pts.length; i++) { const k = [b!.pts[i - 1].join(), b!.pts[i].join()].sort().join('|'); if (seg.has(k)) doubles++; seg.add(k); }
    assert.ok(doubles / b!.pts.length < 0.35, `${doubles} segments repris sur ${b!.pts.length}`);
  }
});

test('Règles : escaliers interdits à vélo, sens unique à vélo seulement, impasse raccordée, pont non raccordé', () => {
  assert.equal(facteur({ pts: [], kind: 'path', detail: 'steps' }, 'bike'), null);
  assert.equal(facteur({ pts: [], kind: 'highway', detail: 'motorway' }, 'run'), null);
  // route est-ouest, chemin nord-sud qui s'arrête à 2 m de la route (jonction en T perdue par la simplification)
  const route: Voie = { pts: [[5, 50], [5.002, 50]], kind: 'minor_road' };
  const chemin: Voie = { pts: [[5.001, 50.001], [5.001, 50.000018]], kind: 'path' };
  const g = graphe([route, chemin], 'run'); const r = itineraire(g, [5.001, 50.001], [5.002, 50]); assert.ok(r && r.km < 0.25);
  const pont: Voie = { ...chemin, pont: true }; assert.equal(itineraire(graphe([route, pont], 'run'), [5.001, 50.001], [5.002, 50]), null);
  const su: Voie = { pts: [[5, 50], [5.002, 50]], kind: 'minor_road', sensUnique: true };
  assert.ok(itineraire(graphe([su], 'run'), [5.002, 50], [5, 50])); assert.equal(itineraire(graphe([su], 'bike'), [5.002, 50], [5, 50])?.km ?? null, null);
});
