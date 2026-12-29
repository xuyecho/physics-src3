// shots.js — deterministic screenshot scenes for Gravity Yard.
// A URL like ?shot=collapse&seed=3 stages one frozen moment of real play:
// the scene is built from the same parts and presets a player uses, the
// physics is stepped a fixed number of fixed steps, and the frame is drawn
// once. The maker's screenshot script (shots.json) lists the four scenes.

import { addBody, explode, GROUND_Y } from './world.js';
import { buildCar, buildPyramid, buildTower, CHALLENGES, startChallenge } from './challenges.js';
import { makeBall, makeBomb, makeCrate, makeGlassPane, makePlank, makeSteelBlock } from './parts.js';

export function parseShotRequest() {
  const params = new URLSearchParams(window.location.search);
  const name = params.get('shot');
  if (!name) return null;
  return { name, seed: Number(params.get('seed') ?? 3) || 3 };
}

function stepTimes(world, effects, steps, onStep) {
  const dt = 1 / 60;
  for (let i = 0; i < steps; i++) {
    if (onStep) onStep(i);
    // Imported lazily by main to avoid a cycle: main passes its stepper in.
    world.step(dt);
    effects.update(dt);
    world.time += dt;
  }
}

export function stageShot(world, effects, request, stepWorldFn) {
  world.step = (dt) => stepWorldFn(world, dt);
  const FLOOR = GROUND_Y;
  let zone = null, zoneLabel = null;
  if (request.name === 'cover') {
    buildTower(world, 265);
    buildCar(world, 545);
    buildPyramid(world, 845);
    const ball = addBody(world, makeBall(395, FLOOR - 330, 17));
    ball.vx = 175; ball.vy = -30;
    addBody(world, makeSteelBlock(1015, FLOOR - 15));
    addBody(world, makeGlassPane(1062, FLOOR - 32));
    addBody(world, makeBomb(985, FLOOR - 48));
    stepTimes(world, effects, 30);
  } else if (request.name === 'collapse') {
    buildTower(world, 300);
    buildPyramid(world, 700);
    const bomb = addBody(world, makeBomb(322, FLOOR - 60));
    stepTimes(world, effects, 44, (i) => {
      if (i === 8) explode(world, bomb, effects);
    });
  } else if (request.name === 'flight') {
    const ramp = addBody(world, makePlank(240, FLOOR - 64, 260, -0.38));
    ramp.isStatic = true; ramp.invMass = 0; ramp.invInertia = 0; ramp.kind = 'ramp';
    const car = buildCar(world);
    for (const part of [car.chassis, car.wheelA, car.wheelB]) {
      part.x -= 430; part.y -= 175;
      part.vx = 330; part.vy = -215;
    }
    addBody(world, makeCrate(880, FLOOR - 20));
    addBody(world, makeCrate(880, FLOOR - 61));
    addBody(world, makeCrate(858, FLOOR - 102));
    stepTimes(world, effects, 27);
  } else if (request.name === 'challenge') {
    const challenge = CHALLENGES[0];
    startChallenge(world, challenge);
    zone = challenge.zone; zoneLabel = 'STACK ZONE';
    // A player mid-build: a tidy stack of four in the zone, one on its way.
    addBody(world, makeCrate(878, FLOOR - 20));
    addBody(world, makeCrate(924, FLOOR - 20));
    addBody(world, makeCrate(878, FLOOR - 61));
    addBody(world, makeCrate(924, FLOOR - 61));
    const carried = addBody(world, makeCrate(690, FLOOR - 205));
    carried.vx = 130;
    stepTimes(world, effects, 16);
  } else {
    buildTower(world);
    stepTimes(world, effects, 20);
  }
  return { zone, zoneLabel };
}
