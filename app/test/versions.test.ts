import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Version de base (app/classique) et version simplifiée (app/web) partagent le moteur et le profil : une version du plan
// différente ferait garder un ancien plan d'un côté et le referait de l'autre.
test('PLAN_V identique dans la version de base et la version simplifiée', () => {
  const lire = (d: string) => /const PLAN_V = (\d+)/.exec(readFileSync(join(import.meta.dirname, '../..', d, 'onboarding.js'), 'utf8'))?.[1];
  assert.ok(lire('app/web'));
  assert.equal(lire('app/classique'), lire('app/web'));
});
