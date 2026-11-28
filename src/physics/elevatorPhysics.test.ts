import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDynamics,
  evaluateTripPhase,
  computeTripSummary,
  stepKinematics,
  createInitialKinematics,
  DEFAULT_TRIP_PARAMS,
  MAX_CABIN_Z_M,
  SHAFT_MIN_M,
} from './elevatorPhysics';

test('computeDynamics computes exact PFD values at rest (a = 0)', () => {
  const res = computeDynamics(600, 70, 9.81, 0);
  assert.equal(res.totalMass, 670);
  assert.ok(Math.abs(res.tension - 670 * 9.81) < 1e-6);
  assert.ok(Math.abs(res.reaction - 70 * 9.81) < 1e-6);
  assert.ok(Math.abs(res.apparentMassKg - 70) < 1e-6);
  assert.equal(res.isFreeFall, false);
  assert.equal(res.interpretation.category, 'normal');
  assert.equal(res.interpretation.label, 'Poids normal (Rn = P)');
});

test('computeDynamics detects heaviness when accelerating upward (a = +2 m/s²)', () => {
  const res = computeDynamics(600, 70, 9.81, 2);
  assert.ok(Math.abs(res.tension - 670 * 11.81) < 1e-6);
  assert.ok(Math.abs(res.reaction - 70 * 11.81) < 1e-6);
  assert.ok(res.reaction > res.personWeight);
  assert.equal(res.interpretation.category, 'heaviness');
  assert.equal(res.interpretation.label, 'Sensation de lourdeur (Rn > P)');
});

test('computeDynamics detects lightness when accelerating downward (-g < a < 0)', () => {
  const res = computeDynamics(600, 70, 9.81, -3);
  assert.ok(Math.abs(res.tension - 670 * 6.81) < 1e-6);
  assert.ok(Math.abs(res.reaction - 70 * 6.81) < 1e-6);
  assert.ok(res.reaction < res.personWeight);
  assert.equal(res.interpretation.category, 'lightness');
  assert.equal(res.interpretation.label, 'Sensation de légèreté (Rn < P)');
});

test('computeDynamics clamps T = 0 and Rn = 0 in free fall (a <= -g)', () => {
  const exact = computeDynamics(600, 70, 9.81, -9.81);
  assert.equal(exact.tension, 0);
  assert.equal(exact.reaction, 0);
  assert.equal(exact.apparentMassKg, 0);
  assert.equal(exact.isFreeFall, true);
  assert.equal(exact.interpretation.category, 'weightless');
  assert.equal(exact.interpretation.label, 'Apesanteur (Rn = 0)');

  const stronger = computeDynamics(600, 70, 9.81, -12);
  assert.equal(stronger.tension, 0);
  assert.equal(stronger.reaction, 0);
  assert.equal(stronger.isFreeFall, true);
  assert.equal(stronger.interpretation.category, 'weightless');
});

test('evaluateTripPhase transitions cleanly through phases 1, 2, 3, and done', () => {
  const trip = { ...DEFAULT_TRIP_PARAMS, a1: 2, t1: 3, t2: 4, a3: -2, t3: 3 };
  const p1 = evaluateTripPhase(1.5, trip);
  assert.equal(p1.phase, 1);
  assert.equal(p1.acceleration, 2);

  const p2 = evaluateTripPhase(4.5, trip);
  assert.equal(p2.phase, 2);
  assert.equal(p2.acceleration, 0);

  const p3 = evaluateTripPhase(8.5, trip);
  assert.equal(p3.phase, 3);
  assert.equal(p3.acceleration, -2);

  const done = evaluateTripPhase(10.0, trip);
  assert.equal(done.phase, 'done');
  assert.equal(done.acceleration, 0);
});

test('computeTripSummary computes symmetric stop displacement accurately', () => {
  const summary = computeTripSummary({
    ...DEFAULT_TRIP_PARAMS,
    a1: 1.5,
    t1: 3,
    t2: 3,
    a3: -1.5,
    t3: 3,
  });
  assert.equal(summary.totalDuration, 9);
  assert.ok(Math.abs(summary.vCruise - 4.5) < 1e-9);
  assert.ok(Math.abs(summary.vEnd) < 1e-9);
  // z = 0.5*1.5*9 + 4.5*3 + 4.5*3 - 0.5*1.5*9 = 27 m
  assert.ok(Math.abs(summary.totalDisplacement - 27) < 1e-9);
});

test('stepKinematics integrates position & velocity and clamps shaft limits', () => {
  let state = createInitialKinematics(2, 0, 0);
  for (let i = 0; i < 100; i++) {
    state = stepKinematics(state, 0.02, 2, 9.81); // 2 seconds at +2 m/s^2
  }
  // z = 2 + 0.5 * 2 * 2^2 = 6 m, v = 4 m/s
  assert.ok(Math.abs(state.z - 6) < 1e-3);
  assert.ok(Math.abs(state.v - 4) < 1e-3);

  // Clamp at bottom
  let bottomState = createInitialKinematics(0.1, -2, -5);
  bottomState = stepKinematics(bottomState, 0.5, -5, 9.81);
  assert.equal(bottomState.z, SHAFT_MIN_M);
  assert.equal(bottomState.v, 0);
  assert.equal(bottomState.boundaryHit, 'bottom');

  // Clamp at top
  let topState = createInitialKinematics(MAX_CABIN_Z_M - 0.1, 2, 5);
  topState = stepKinematics(topState, 0.5, 5, 9.81);
  assert.equal(topState.z, MAX_CABIN_Z_M);
  assert.equal(topState.v, 0);
  assert.equal(topState.boundaryHit, 'top');
});
