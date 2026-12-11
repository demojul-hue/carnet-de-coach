// Retour utilisateur (9 déc. 2026) : « 10 km en 53 min, projections éclatées en 24 min sur 10 km ». Un meilleur segment
// invraisemblable (GPS qui saute, vélo enregistré en course) ne fait plus un record ni ne tire les projections (core/analyse).
import test from 'node:test';
import assert from 'node:assert/strict';
import { recordPlausible } from '../src/core/niveau.ts';
import { vdotOf } from '../src/core/engine.ts';

test('Record plausible : un 10 km en 24 min pour un coureur à 53 min est écarté', () => {
  const niv = vdotOf(10000, 53 * 60);
  assert.equal(recordPlausible(vdotOf(10000, 24 * 60), niv), false);
  assert.equal(recordPlausible(vdotOf(10000, 50 * 60), niv), true); // un vrai progrès de 3 min passe
  assert.equal(recordPlausible(vdotOf(5000, 12 * 60), 0), false); // VDOT 85 et plus : jamais, même sans niveau connu
});
