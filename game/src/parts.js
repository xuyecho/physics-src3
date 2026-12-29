// parts.js — the buildable pieces of Gravity Yard and their materials.
// Every factory returns a physics Body tagged with a kind the renderer
// paints differently: wood crates, steel blocks, rubber balls, planks,
// wheels, bombs, glass panes and the golden star that challenges use.

import { Body } from './physics.js';

export const MATERIALS = {
  wood: { friction: 0.65, restitution: 0.08, density: 0.9, color: '#c98f3d' },
  steel: { friction: 0.35, restitution: 0.18, density: 2.2, color: '#8d99ae' },
  rubber: { friction: 0.9, restitution: 0.55, density: 0.8, color: '#e4572e' },
  glass: { friction: 0.25, restitution: 0.1, density: 0.7, color: '#9fd8e8' },
  stone: { friction: 0.8, restitution: 0.05, density: 1.8, color: '#7a7267' },
};

export function makeCrate(x, y, size = 40, angle = 0) {
  return new Body('box', x, y, {
    hw: size / 2, hh: size / 2, angle, kind: 'crate', ...MATERIALS.wood,
  });
}

export function makeSteelBlock(x, y, w = 44, h = 30, angle = 0) {
  return new Body('box', x, y, {
    hw: w / 2, hh: h / 2, angle, kind: 'steel', ...MATERIALS.steel,
  });
}

export function makeBall(x, y, radius = 17) {
  return new Body('circle', x, y, {
    radius, kind: 'ball', ...MATERIALS.rubber,
  });
}

export function makeBoulder(x, y, radius = 24) {
  return new Body('circle', x, y, {
    radius, kind: 'boulder', ...MATERIALS.stone,
  });
}

export function makePlank(x, y, length = 130, angle = 0) {
  return new Body('box', x, y, {
    hw: length / 2, hh: 9, angle, kind: 'plank', ...MATERIALS.wood,
  });
}

export function makeWheel(x, y, radius = 21) {
  return new Body('circle', x, y, {
    radius, kind: 'wheel', friction: 1.0, restitution: 0.2, density: 1.1, color: '#3a3f4a',
  });
}

export function makeGlassPane(x, y, w = 18, h = 64, angle = 0) {
  return new Body('box', x, y, {
    hw: w / 2, hh: h / 2, angle, kind: 'glass', ...MATERIALS.glass,
  });
}

export function makeBomb(x, y, radius = 19) {
  return new Body('circle', x, y, {
    radius, kind: 'bomb', friction: 0.5, restitution: 0.25, density: 1.3, color: '#26262b',
  });
}

export function makeStar(x, y) {
  return new Body('box', x, y, {
    hw: 15, hh: 15, kind: 'star', friction: 0.5, restitution: 0.2, density: 0.6, color: '#ffd23f',
  });
}

export function makeGround(x, y, w, h) {
  return new Body('box', x, y, {
    hw: w / 2, hh: h / 2, isStatic: true, kind: 'ground', friction: 0.95, restitution: 0, color: '#5b4a35',
  });
}

export function makeWall(x, y, w, h) {
  return new Body('box', x, y, {
    hw: w / 2, hh: h / 2, isStatic: true, kind: 'wall', friction: 0.4, restitution: 0.05, color: '#6b7a8d',
  });
}

// The spawn catalogue the toolbar offers, in display order.
export const TOOL_PARTS = [
  { tool: 'crate', label: 'Crate', make: (x, y) => makeCrate(x, y) },
  { tool: 'plank', label: 'Plank', make: (x, y) => makePlank(x, y) },
  { tool: 'ball', label: 'Ball', make: (x, y) => makeBall(x, y) },
  { tool: 'wheel', label: 'Wheel', make: (x, y) => makeWheel(x, y) },
  { tool: 'steel', label: 'Steel', make: (x, y) => makeSteelBlock(x, y) },
  { tool: 'glass', label: 'Glass', make: (x, y) => makeGlassPane(x, y) },
  { tool: 'boulder', label: 'Rock', make: (x, y) => makeBoulder(x, y) },
  { tool: 'bomb', label: 'Bomb', make: (x, y) => makeBomb(x, y) },
];
