import test from 'node:test';
import assert from 'node:assert/strict';
import { repartirDeZero, restaurerArchive, ARCHIVE_KEY, ONB_KEY } from '../src/core/repartir.ts';

const stock = (init: Record<string, unknown>) => { const m = new Map(Object.entries(init)); return { m, get: (k: string) => (m.has(k) ? m.get(k) : null), set: (k: string, v: unknown) => { m.set(k, v); }, remove: (k: string) => { m.delete(k); } }; };

test('Onboarding V2 : profil et plan archivés puis effacés, une seule fois ; historique et compte gardés', () => {
  const s = stock({ 'coach-profile': { pName: 'Ana' }, 'coach-goals': [{ d: 42195 }], 'coach-premier-fait': 1, 'coach-runs': [1, 2], 'coach-results': [3], 'coach-sync': { token: 'x' } });
  assert.equal(repartirDeZero(s, 5), true);
  assert.equal(s.get('coach-profile'), null); assert.equal(s.get('coach-goals'), null); assert.equal(s.get('coach-premier-fait'), null);
  assert.deepEqual(s.get('coach-runs'), [1, 2]); assert.deepEqual(s.get('coach-results'), [3]); assert.deepEqual(s.get('coach-sync'), { token: 'x' });
  assert.deepEqual((s.get(ARCHIVE_KEY) as any)['coach-profile'], { pName: 'Ana' });
  assert.equal(s.get(ONB_KEY), 2);
  s.set('coach-profile', { pName: 'Ana B.' });
  assert.equal(repartirDeZero(s, 6), false, 'une seule fois');
  assert.deepEqual(s.get('coach-profile'), { pName: 'Ana B.' });
});

test('Onboarding V2 : nouvel utilisateur, rien à archiver ; archive restaurable', () => {
  const s = stock({});
  assert.equal(repartirDeZero(s), false); assert.equal(s.get(ARCHIVE_KEY), null);
  const t = stock({ 'coach-goals': [1] }); repartirDeZero(t); assert.equal(restaurerArchive(t), true); assert.deepEqual(t.get('coach-goals'), [1]);
});
