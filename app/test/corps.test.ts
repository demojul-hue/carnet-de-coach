import test from 'node:test';
import assert from 'node:assert/strict';
import { corpsSvg } from '../src/ui/accueil/corps.ts';

test('Corps : le remplissage monte de bas en haut selon le niveau', () => {
  const svg = corpsSvg('t', 0.78, []);
  assert.match(svg, /<mask id="mt">/);
  const y = Number(/<rect class="corps-fill"[^>]* y="(\d+)"/.exec(svg)?.[1]);
  assert.ok(Math.abs(y - 610 * (1 - 0.78)) <= 1, `y = ${y}`);
});

test('Corps : sans niveau, la silhouette reste vide', () => {
  assert.doesNotMatch(corpsSvg('t', null, []), /corps-fill/);
});

test('Corps : un niveau hors bornes est ramené entre 0 et 1', () => {
  assert.match(corpsSvg('t', 7, []), /corps-fill[^>]* y="0"/);
  assert.match(corpsSvg('t', -3, []), /corps-fill[^>]* y="610"/);
  assert.doesNotMatch(corpsSvg('t', NaN, []), /corps-fill/);
});

test('Corps : deux silhouettes ont des masques différents', () => {
  assert.match(corpsSvg('a', 0.5, []), /id="ma"/);
  assert.match(corpsSvg('b', 0.5, []), /id="mb"/);
});

test('Corps : chaque point porte la couleur de son état et son organe', () => {
  const svg = corpsSvg('t', 0.5, [
    { x: 1, y: 2, etat: 'ok', id: 'coeur' }, { x: 3, y: 4, etat: 'warn', id: 'jambes' },
    { x: 5, y: 6, etat: 'bad', id: 'charge' }, { x: 7, y: 8, etat: 'none', id: 'niveau' },
  ]);
  assert.match(svg, /data-case="coeur"[^>]*var\(--grass\)/);
  assert.match(svg, /data-case="jambes"[^>]*var\(--amber\)/);
  assert.match(svg, /data-case="charge"[^>]*var\(--bad\)/);
  assert.match(svg, /data-case="niveau"[^>]*var\(--line-2\)/);
});

test('Bonhomme : la photo de profil est sa tête', () => {
  const svg = corpsSvg('t', 0.5, [], { photo: 'data:image/jpeg;base64,AAAA', nom: 'Léa' });
  assert.match(svg, /<image[^>]* href="data:image\/jpeg;base64,AAAA"/);
  assert.doesNotMatch(svg, /corps-ini/);
});

test('Bonhomme : sans photo, l’initiale du prénom', () => {
  const svg = corpsSvg('t', 0.5, [], { nom: '  léa ' });
  assert.match(svg, /class="corps-ini"[^>]*>L</);
  assert.doesNotMatch(svg, /<image/);
});

test('Bonhomme : une adresse de photo piégée est refusée', () => {
  for (const photo of ['javascript:alert(1)', 'data:text/html;base64,AAAA', 'x" onload="alert(1)', 'https://a.b/c d.png', '']) {
    const svg = corpsSvg('t', 0.5, [], { photo, nom: 'Léa' });
    assert.doesNotMatch(svg, /<image/, photo); assert.doesNotMatch(svg, /onload=/, photo);
  }
  assert.match(corpsSvg('t', 0.5, [], { photo: 'https://exemple.fr/moi.jpg' }), /<image[^>]* href="https:\/\/exemple\.fr\/moi\.jpg"/);
});

test('Bonhomme : un bras et une jambe par côté, articulés pour courir', () => {
  const svg = corpsSvg('t', 0.5, []);
  assert.equal([...svg.matchAll(/class="arm /g)].length, 2); assert.equal([...svg.matchAll(/class="leg /g)].length, 2);
  assert.equal([...svg.matchAll(/class="fore"/g)].length, 2); assert.equal([...svg.matchAll(/class="shin"/g)].length, 2);
});

test('Bonhomme : l’allure suit le verdict (pret rapide, doucement plus lent, repos immobile)', () => {
  const run = (humeur: 'pret' | 'doucement' | 'repos' | 'inconnu') => corpsSvg('t', 0.5, [], { humeur });
  assert.match(run('pret'), /class="corps pret"[^>]*--run:0\.62s/);
  assert.match(run('doucement'), /class="corps doucement"[^>]*--run:0\.9s/);
  assert.match(run('repos'), /class="corps repos"/); assert.match(run('repos'), /class="zzz"/);
  assert.match(run('doucement'), /class="sueur"/); assert.match(run('pret'), /class="vent"/);
});

test('Corps : bonnet par temps froid, soleil par temps chaud, étirements un jour de repos', async () => {
  const { teteSvg } = await import('../src/ui/accueil/corps.ts');
  assert.match(corpsSvg('t', 0.5, [], { meteo: 'froid' }), /class="bonnet"/);
  assert.match(corpsSvg('t', 0.5, [], { meteo: 'chaud' }), /class="soleil"/);
  const e = corpsSvg('t', 0.5, [], { humeur: 'pret', pose: 'etire' });
  assert.match(e, /class="corps etire"/); assert.doesNotMatch(e, /--run/);
  assert.match(corpsSvg('t', 0.5, [], { humeur: 'repos', pose: 'etire' }), /class="corps repos"/, 'fatigué : la sieste l’emporte');
  const t = teteSvg('t', 0.25, { nom: 'Léa' }); assert.match(t, /tete-jauge/); assert.match(t, />L</); assert.match(t, /25 %/);
  assert.doesNotMatch(teteSvg('t', null), /tete-jauge/);
});
