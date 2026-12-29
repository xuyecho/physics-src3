// world.js — Gravity Yard's world state: the body list, springs, gravity
// modes, explosions, particles and the seeded random source that keeps
// screenshot scenes deterministic.

import { makeGround, makeWall } from './parts.js';
import { springPoint } from './physics.js';

export const WORLD_WIDTH = 1120;
export const WORLD_HEIGHT = 600;
export const GROUND_Y = 556;

export function makeRng(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export const GRAVITY_MODES = {
  earth: { x: 0, y: 900, label: 'Earth gravity' },
  moon: { x: 0, y: 260, label: 'Moon gravity' },
  sideways: { x: 700, y: 0, label: 'Sideways gravity' },
  float: { x: 0, y: 0, label: 'Zero-G' },
  reverse: { x: 0, y: -650, label: 'Reverse gravity' },
};

export function createWorld(seed = 7) {
  const world = {
    bodies: [],
    springs: [],
    particles: [],
    gravity: { ...GRAVITY_MODES.earth },
    gravityName: 'earth',
    rng: makeRng(seed),
    time: 0,
    score: 0,
    shake: 0,
    flash: 0,
  };
  addBoundaries(world);
  return world;
}

export function addBoundaries(world) {
  world.bodies.push(makeGround(WORLD_WIDTH / 2, GROUND_Y + 22, WORLD_WIDTH + 240, 44));
  world.bodies.push(makeWall(-24, WORLD_HEIGHT / 2, 48, WORLD_HEIGHT * 2));
  world.bodies.push(makeWall(WORLD_WIDTH + 24, WORLD_HEIGHT / 2, 48, WORLD_HEIGHT * 2));
}

export function dynamicBodies(world) {
  return world.bodies.filter((b) => !b.isStatic);
}

export function clearDynamics(world) {
  world.bodies = world.bodies.filter((b) => b.isStatic);
  world.springs = [];
  world.particles = [];
}

export function addBody(world, body) {
  body.bornAt = world.time;
  world.bodies.push(body);
  return body;
}

export function removeBody(world, body) {
  world.bodies = world.bodies.filter((b) => b !== body);
  world.springs = world.springs.filter((s) => s.a !== body && s.b !== body);
  for (const other of world.bodies) other.wake();
}

export function setGravity(world, name) {
  const mode = GRAVITY_MODES[name];
  if (!mode) return;
  world.gravity = { x: mode.x, y: mode.y };
  world.gravityName = name;
  for (const body of world.bodies) body.wake();
}

export function addSpring(world, a, b, anchors = {}) {
  const pa = springPoint(a, anchors.ax ?? 0, anchors.ay ?? 0);
  const pb = springPoint(b, anchors.bx ?? 0, anchors.by ?? 0);
  const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
  world.springs.push({
    a, b,
    ax: anchors.ax ?? 0, ay: anchors.ay ?? 0,
    bx: anchors.bx ?? 0, by: anchors.by ?? 0,
    rest, stiffness: anchors.stiffness ?? 2600,
  });
  a.wake();
  b.wake();
}

export function explode(world, bomb, effects) {
  const radius = 190, power = 520;
  removeBody(world, bomb);
  world.shake = 14;
  world.flash = 0.85;
  for (const body of world.bodies) {
    if (body.isStatic) continue;
    const dx = body.x - bomb.x, dy = body.y - bomb.y;
    const dist = Math.hypot(dx, dy);
    if (dist > radius || dist === 0) continue;
    const fall = 1 - dist / radius;
    const j = power * fall * body.mass;
    body.wake();
    body.applyImpulse((dx / dist) * j, (dy / dist) * j - 60 * fall * body.mass, body.x, body.y);
    body.va += (world.rng() - 0.5) * 9 * fall;
  }
  for (let i = 0; i < 42; i++) {
    const angle = world.rng() * Math.PI * 2;
    const speed = 60 + world.rng() * 380;
    effects.spawnParticle(
      bomb.x, bomb.y,
      Math.cos(angle) * speed, Math.sin(angle) * speed,
      0.5 + world.rng() * 0.7,
      ['#ffb347', '#ff7847', '#5c554e', '#ffe08a'][i % 4],
      2 + world.rng() * 4,
    );
  }
}

export function createEffects(world) {
  return {
    spawnParticle(x, y, vx, vy, life, color, size) {
      world.particles.push({ x, y, vx, vy, life, maxLife: life, color, size });
    },
    burst(x, y, strength) {
      const count = Math.min(10, 2 + Math.floor(strength / 60));
      for (let i = 0; i < count; i++) {
        const angle = world.rng() * Math.PI * 2;
        const speed = 30 + world.rng() * 120;
        this.spawnParticle(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed - 40,
          0.3 + world.rng() * 0.4, '#d8cfc0', 1.5 + world.rng() * 2.5);
      }
    },
    update(dt) {
      for (const p of world.particles) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 300 * dt;
      }
      world.particles = world.particles.filter((p) => p.life > 0);
      world.shake = Math.max(0, world.shake - dt * 30);
      world.flash = Math.max(0, world.flash - dt * 2.2);
    },
  };
}

export function bodyAtPoint(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.isStatic) continue;
    if (b.shape === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.radius + 3) return b;
    } else {
      const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
      const dx = x - b.x, dy = y - b.y;
      const lx = dx * c - dy * s, ly = dx * s + dy * c;
      if (Math.abs(lx) <= b.hw + 3 && Math.abs(ly) <= b.hh + 3) return b;
    }
  }
  return null;
}
