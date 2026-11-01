import test from 'node:test';
import assert from 'node:assert/strict';
import { vdotCardio } from '../src/core/vdotcardio.ts';

const vo2 = (v: number) => -4.6 + 0.182258 * v + 0.000104 * v * v;
const velAt = (x: number) => (-0.182258 + Math.sqrt(0.182258 ** 2 + 4 * 0.000104 * (x + 4.6))) / (2 * 0.000104);
const T = Date.UTC(2026, 10, 1), D = 86400e3;
// sortie à une fraction f de la VO2max d'un coureur de VDOT vd : FC = repos + réserve × %VO2R
const sortie = (vd: number, f: number, min: number, rest: number, max: number, j: number) => { const v = velAt(vd * f); const fcr = (vo2(v) - 3.5) / (vd - 3.5); return { date: T - j * D, km: (v * min) / 1000, mov: min * 60, hrAvg: Math.round(rest + (max - rest) * fcr) }; };

test('VDOT cardio : retrouve le niveau d’un débutant et d’un bon coureur d’après leurs footings', () => {
  const deb = [1, 3, 5, 8, 10, 12].map((j) => sortie(31, 0.66, 35, 64, 190, j));
  assert.ok(Math.abs(vdotCardio(deb, 64, 190, T)!.vdot - 31) < 1, `${vdotCardio(deb, 64, 190, T)!.vdot}`);
  const bon = [1, 2, 4, 6, 8, 9, 11].map((j, i) => sortie(58, i % 3 ? 0.65 : 0.85, 50, 45, 188, j));
  assert.ok(Math.abs(vdotCardio(bon, 45, 188, T)!.vdot - 58) < 1);
});

test('VDOT cardio : rien sans FC de repos, sans assez de sorties ou trop anciennes ; ignore les côtes et les efforts maximaux', () => {
  const l = [1, 3, 5].map((j) => sortie(45, 0.65, 40, 55, 185, j));
  assert.equal(vdotCardio(l, null, 185, T), null);
  assert.equal(vdotCardio(l.slice(0, 2), 55, 185, T), null);
  assert.equal(vdotCardio(l.map((r) => ({ ...r, date: r.date - 120 * D })), 55, 185, T), null);
  assert.equal(vdotCardio(l.map((r) => ({ ...r, elev: r.km * 40 })), 55, 185, T), null);
  assert.equal(vdotCardio([1, 2, 3].map((j) => sortie(45, 0.99, 25, 55, 185, j)), 55, 185, T), null);
});
