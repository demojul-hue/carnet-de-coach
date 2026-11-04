import test from 'node:test';
import assert from 'node:assert/strict';
import { Parcours, Suivi, nouvelEnreg, ajoute, bilan, cap } from '../src/core/trace.ts';
import { lireGpx, ecrireGpx } from '../src/core/gpx.ts';
import { decale, type LonLat } from '../src/core/routage.ts';

const ligne: LonLat[] = [[5.5, 50.5], [5.52, 50.5], [5.54, 50.5]]; // ≈ 2,84 km vers l'est

test('Suivi : distance faite et restante, alerte hors parcours à 50 m sur deux positions, fin de l’alerte', () => {
  const p = new Parcours(ligne); const s = new Suivi(p);
  const e1 = s.position([5.51, 50.5])!; assert.ok(Math.abs(e1.fait - 711) < 15 && Math.abs(e1.reste - (p.total - e1.fait)) < 1);
  const loin = decale([5.52, 50.5], 80, 0);
  assert.equal(s.position(loin)!.alerte, false); // une position : pas encore
  const e3 = s.position(loin)!; assert.ok(e3.alerte && e3.hors);
  assert.equal(s.position(loin)!.alerte, false); // une seule alerte
  assert.equal(s.position(decale([5.525, 50.5], 40, 0))!.hors, true); // entre 30 et 50 m : encore hors parcours
  assert.equal(s.position([5.53, 50.5])!.hors, false);
  assert.equal(s.position([5.53, 50.6], 120), null); // position imprécise ignorée
  assert.equal(s.position([5.54, 50.5])!.arrive, true);
});

test('Suivi d’une boucle : on ne saute pas à la fin quand on passe près du départ', () => {
  const b: LonLat[] = [[5.5, 50.5], [5.52, 50.5], [5.52, 50.51], [5.5003, 50.5003]];
  const s = new Suivi(new Parcours(b)); s.position([5.501, 50.5]); const e = s.position([5.502, 50.5])!; assert.ok(e.fait < 300, String(e.fait));
});

test('Enregistrement : positions imprécises et sauts écartés, D+, temps en mouvement', () => {
  const e = nouvelEnreg(0); let t = 0; let pos: LonLat = [5.5, 50.5];
  for (let i = 0; i < 60; i++) { t += 10000; pos = decale(pos, 25, 90); ajoute(e, { lon: pos[0], lat: pos[1], alt: 100 + i, t, acc: 8 }); } // 2,5 m/s, +59 m
  assert.equal(ajoute(e, { lon: 6.5, lat: 50.5, t: t + 1000, acc: 5 }), false); // saut
  { const f = nouvelEnreg(0); ajoute(f, { lon: 6, lat: 50, t: 1000 }); let ok = false; for (let k = 1; k <= 3; k++) ok = ajoute(f, { lon: 5.5, lat: 50.5 + k * 1e-4, t: 1000 + k * 1000 }); assert.ok(ok && f.m === 0); } // point de départ faux (cache) : on repart
  assert.equal(ajoute(e, { lon: pos[0], lat: pos[1] + 0.001, t: t + 2000, acc: 90 }), false); // imprécise
  t += 600000; ajoute(e, { lon: pos[0], lat: pos[1], t }); // 10 min immobile
  const b = bilan(e); assert.ok(Math.abs(b.km - 1.475) < 0.03, String(b.km)); assert.ok(Math.abs(b.enMouvement - 590) < 15); assert.ok(b.dplus! >= 52 && b.dplus! <= 59);
  assert.ok(Math.abs(cap([5.5, 50.5], [5.6, 50.5]) - 90) < 0.1);
});

test('GPX : lecture (Wikiloc, espaces de noms, itinéraire), écriture relue à l’identique', () => {
  const w = `<?xml version="1.0"?><gpx xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>Tour du lac &amp; col</name></metadata><wpt lat="27.7" lon="85.3"><name>Source</name></wpt><trk><name>x</name><trkseg><trkpt lon="85.31" lat="27.71"><ele>1400.5</ele><time>2026-01-01T00:00:00Z</time></trkpt><trkpt lat='27.72' lon='85.32'/></trkseg></trk></gpx>`;
  const g = lireGpx(w)!; assert.equal(g.nom, 'Tour du lac & col'); assert.deepEqual(g.pts, [[85.31, 27.71, 1400.5], [85.32, 27.72, null]]); assert.equal(g.points[0].nom, 'Source');
  assert.equal(lireGpx('<gpx:gpx><gpx:rte><gpx:rtept lat="1" lon="2"/><gpx:rtept lat="1.1" lon="2.1"/></gpx:rte></gpx:gpx>')!.pts.length, 2);
  assert.equal(lireGpx('<html>pas un gpx</html>'), null);
  const x = ecrireGpx('Ma <sortie>', [{ lon: 5.5, lat: 50.5, alt: 100, t: 0 }, { lon: 5.51, lat: 50.51, t: 1000 }]);
  const r = lireGpx(x)!; assert.equal(r.nom, 'Ma <sortie>'); assert.deepEqual(r.pts, [[5.5, 50.5, 100], [5.51, 50.51, null]]);
});
