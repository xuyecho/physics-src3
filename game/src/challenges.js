// challenges.js — one-click builds and scored challenges for Gravity Yard.
// Presets drop a finished construction into the yard (a tower, a pyramid, a
// working little car, a domino run). Challenges give free play a goal:
// stack crates in the zone, topple the star, or roll a ball into the goal.

import { addBody, addSpring, clearDynamics, GROUND_Y } from './world.js';
import {
  makeBall, makeBomb, makeBoulder, makeCrate, makeGlassPane,
  makePlank, makeStar, makeSteelBlock, makeWheel,
} from './parts.js';

const FLOOR = GROUND_Y; // top surface of the ground

export function buildTower(world, baseX = 300) {
  // Stack by tracking the top surface so every part rests exactly on the
  // one below: pairs of crates, a plank cap, repeat, star on top.
  let top = FLOOR;
  for (let level = 0; level < 4; level++) {
    addBody(world, makeCrate(baseX - 22, top - 20));
    addBody(world, makeCrate(baseX + 22, top - 20));
    top -= 40;
    if (level < 3) {
      addBody(world, makePlank(baseX, top - 9, 124));
      top -= 18;
    }
  }
  addBody(world, makeStar(baseX, top - 15));
}

export function buildPyramid(world, baseX = 620) {
  const rows = [5, 4, 3, 2, 1];
  rows.forEach((count, row) => {
    const y = FLOOR - 20 - row * 41;
    for (let i = 0; i < count; i++) {
      addBody(world, makeCrate(baseX + (i - (count - 1) / 2) * 43, y));
    }
  });
  addBody(world, makeBall(baseX, FLOOR - 235, 15));
}

export function buildCar(world, cx = 800) {
  const cy = FLOOR - 60;
  const chassis = addBody(world, makePlank(cx, cy, 150));
  chassis.kind = 'chassis';
  addBody(world, makeCrate(cx - 12, cy - 30, 34));
  const wheelA = addBody(world, makeWheel(cx - 52, FLOOR - 21));
  const wheelB = addBody(world, makeWheel(cx + 52, FLOOR - 21));
  // Suspension springs run from the chassis ends straight down to the wheel
  // hubs, so they hold the body up without shoving the wheels sideways.
  addSpring(world, chassis, wheelA, { ax: -52, ay: 6, stiffness: 2100 });
  addSpring(world, chassis, wheelB, { ax: 52, ay: 6, stiffness: 2100 });
  return { chassis, wheelA, wheelB };
}

export function buildDominoes(world) {
  for (let i = 0; i < 8; i++) {
    addBody(world, makeGlassPane(140 + i * 52, FLOOR - 32, 14, 64));
  }
  const ball = addBody(world, makeBoulder(92, FLOOR - 90, 22));
  ball.vx = 150;
  addBody(world, makeSteelBlock(620, FLOOR - 15));
}

export function buildRampAndWreck(world) {
  const ramp = addBody(world, makePlank(210, FLOOR - 70, 230, -0.42));
  ramp.isStatic = true; ramp.invMass = 0; ramp.invInertia = 0; ramp.kind = 'ramp';
  buildTower(world);
  const bomb = addBody(world, makeBomb(455, FLOOR - 130));
  bomb.vx = 60;
  addBody(world, makeBall(120, FLOOR - 190, 16));
}

export const PRESETS = [
  { id: 'tower', label: 'Tower', build: buildTower },
  { id: 'pyramid', label: 'Pyramid', build: buildPyramid },
  { id: 'car', label: 'Car', build: buildCar },
  { id: 'dominoes', label: 'Dominoes', build: buildDominoes },
];

export const CHALLENGES = [
  {
    id: 'stack',
    title: 'Stack Attack',
    brief: 'Get 5 crates resting inside the green zone.',
    zone: { x: 830, y: FLOOR - 150, w: 190, h: 150 },
    setup(world) {
      // A neat ground pile of spare crates waiting to be stacked.
      for (let i = 0; i < 4; i++) addBody(world, makeCrate(110 + i * 44, FLOOR - 20));
      for (let i = 0; i < 3; i++) addBody(world, makeCrate(132 + i * 44, FLOOR - 61));
    },
    check(world) {
      let inside = 0;
      for (const b of world.bodies) {
        if (b.kind !== 'crate') continue;
        if (b.x > this.zone.x && b.x < this.zone.x + this.zone.w &&
            b.y > this.zone.y && b.y < this.zone.y + this.zone.h && b.speed() < 12) inside++;
      }
      return { progress: `${inside} / 5 crates in the zone`, done: inside >= 5 };
    },
  },
  {
    id: 'topple',
    title: 'Star Topple',
    brief: 'Knock the golden star off its tower to the ground.',
    zone: null,
    setup(world) {
      buildTower(world);
      addBody(world, makeBoulder(120, FLOOR - 24));
      addBody(world, makeBomb(150, FLOOR - 80));
    },
    check(world) {
      const star = world.bodies.find((b) => b.kind === 'star');
      if (!star) return { progress: 'Star is gone!', done: true };
      const down = star.y > FLOOR - 60;
      return { progress: down ? 'The star is down!' : 'Star still up on the tower', done: down };
    },
  },
  {
    id: 'goal',
    title: 'Goal Roll',
    brief: 'Roll any ball into the golden goal ring.',
    zone: { x: 965, y: FLOOR - 46, w: 84, h: 46 },
    setup(world) {
      const ramp = addBody(world, makePlank(300, FLOOR - 120, 300, 0.18));
      ramp.isStatic = true; ramp.invMass = 0; ramp.invInertia = 0; ramp.kind = 'ramp';
      addBody(world, makeBall(180, FLOOR - 210, 17));
      addBody(world, makeBall(240, FLOOR - 260, 14));
    },
    check(world) {
      const scored = world.bodies.some((b) =>
        (b.kind === 'ball' || b.kind === 'boulder') &&
        b.x > this.zone.x && b.x < this.zone.x + this.zone.w &&
        b.y > this.zone.y - 30 && b.y < this.zone.y + this.zone.h);
      return { progress: scored ? 'GOAL! Right in the ring.' : 'No ball in the ring yet', done: scored };
    },
  },
];

export function startChallenge(world, challenge) {
  clearDynamics(world);
  world.springs = world.springs.filter((s) => s.a.isStatic || s.b.isStatic);
  challenge.setup(world);
  return challenge;
}
