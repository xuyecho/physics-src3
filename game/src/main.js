// main.js — boots Gravity Yard: builds the toolbar from the part catalogue,
// presets, gravity modes and challenges; runs the fixed-step physics loop;
// tracks challenge progress and score; and stages deterministic scenes when
// the page is opened with ?shot=<name> (see shots.js and shots.json).

import { stepWorld } from './physics.js';
import { TOOL_PARTS } from './parts.js';
import {
  clearDynamics, createEffects, createWorld, dynamicBodies, explode,
  GRAVITY_MODES, setGravity,
} from './world.js';
import { CHALLENGES, PRESETS, buildCar, buildTower, startChallenge } from './challenges.js';
import { drawWorld } from './render.js';
import { createInput } from './input.js';
import { createSound } from './sound.js';
import { parseShotRequest, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = createSound();
const shotRequest = parseShotRequest();

const world = createWorld(shotRequest ? shotRequest.seed : 7);
const effects = createEffects(world);

const state = {
  tool: 'grab',
  spawnAngle: 0,
  paused: false,
  ghost: null,
  dragging: null,
  springFirst: null,
  setTool(tool) {
    state.tool = tool;
    document.querySelectorAll('#tools button').forEach((b) =>
      b.classList.toggle('active', b.dataset.tool === tool));
  },
  togglePause() {
    state.paused = !state.paused;
    document.getElementById('btn-pause').textContent = state.paused ? '▶ Play' : '⏸ Pause';
  },
  cycleGravity() {
    const names = Object.keys(GRAVITY_MODES);
    const next = names[(names.indexOf(world.gravityName) + 1) % names.length];
    setGravity(world, next);
    markGravity(next);
    setStatus(GRAVITY_MODES[next].label + ' — watch them drift!');
  },
  clear() {
    clearDynamics(world);
    activeChallenge = null;
    setStatus('Yard cleared. Build something tall, then break it.');
  },
};

let activeChallenge = null;
let completedChallenges = new Set();
let score = 0;
let statusTimer = 0;

function setStatus(text) {
  document.getElementById('hud-status').textContent = text;
  statusTimer = 6;
}

function buildToolbar() {
  const tools = document.getElementById('tools');
  const addButton = (parent, label, dataset, onClick) => {
    const button = document.createElement('button');
    button.textContent = label;
    Object.assign(button.dataset, dataset);
    button.addEventListener('click', () => { sound.unlock(); onClick(button); });
    parent.appendChild(button);
    return button;
  };
  addButton(tools, '✋ Grab / Throw', { tool: 'grab' }, () => state.setTool('grab'))
    .classList.add('active');
  for (const part of TOOL_PARTS) {
    addButton(tools, part.label, { tool: part.tool }, () => state.setTool(part.tool));
  }
  addButton(tools, '🔗 Spring Link', { tool: 'spring' }, () => state.setTool('spring'));
  addButton(tools, '🧽 Eraser', { tool: 'erase' }, () => state.setTool('erase'));

  const presets = document.getElementById('presets');
  for (const preset of PRESETS) {
    addButton(presets, preset.label, {}, () => {
      preset.build(world);
      setStatus(preset.label + ' built. Now break it, improve it, launch it.');
    });
  }
  const gravities = document.getElementById('gravities');
  for (const name of Object.keys(GRAVITY_MODES)) {
    addButton(gravities, GRAVITY_MODES[name].label.replace(' gravity', ''), { gravity: name }, () => {
      setGravity(world, name);
      markGravity(name);
    });
  }
  const challenges = document.getElementById('challenges');
  for (const challenge of CHALLENGES) {
    addButton(challenges, challenge.title, {}, () => {
      activeChallenge = startChallenge(world, challenge);
      setStatus(challenge.title + ': ' + challenge.brief);
    });
  }
  document.getElementById('btn-pause').addEventListener('click', state.togglePause);
  document.getElementById('btn-clear').addEventListener('click', state.clear);
  document.getElementById('btn-boom').addEventListener('click', () => {
    const bombs = world.bodies.filter((b) => b.kind === 'bomb');
    for (const bomb of bombs) explode(world, bomb, effects);
    if (bombs.length) sound.boom();
    setStatus(bombs.length ? 'BOOM! Every bomb in the yard went off.' : 'No bombs in the yard — spawn one first.');
  });
}

function markGravity(name) {
  document.querySelectorAll('#gravities button').forEach((b) =>
    b.classList.toggle('active', b.dataset.gravity === name));
}

function updateChallenge() {
  if (!activeChallenge) return;
  const result = activeChallenge.check(world);
  if (result.done && !completedChallenges.has(activeChallenge.id)) {
    completedChallenges.add(activeChallenge.id);
    score += 100;
    document.getElementById('hud-score').textContent = 'Score: ' + score + ' ⭐'.repeat(completedChallenges.size);
    const banner = document.getElementById('banner');
    banner.textContent = '🏆 ' + activeChallenge.title + ' complete! +100';
    banner.classList.add('show');
    setTimeout(() => banner.classList.remove('show'), 2600);
    sound.win();
    setStatus(result.progress);
    activeChallenge = null;
  }
}

createInput(canvas, world, effects, sound, state);
buildToolbar();
markGravity('earth');

if (shotRequest) {
  // Screenshot mode: stage one deterministic frame and hold it.
  const shotTools = { cover: 'crate', collapse: 'bomb', flight: 'grab', challenge: 'crate' };
  state.setTool(shotTools[shotRequest.name] ?? 'grab');
  if (shotRequest.name === 'challenge') {
    activeChallenge = CHALLENGES[0];
    setStatus(CHALLENGES[0].title + ': ' + CHALLENGES[0].brief);
  }
  const staged = stageShot(world, effects, shotRequest, stepWorld);
  const shotStatus = {
    cover: 'Tower, pyramid and car built — grab a bomb and knock them down!',
    collapse: 'BOOM! The tower is coming down — rebuild it taller!',
    flight: 'The yard car catches air off the ramp!',
    challenge: CHALLENGES[0].title + ': ' + CHALLENGES[0].brief,
  };
  setStatus(shotStatus[shotRequest.name] ?? 'Gravity Yard');
  document.getElementById('hud-parts').textContent =
    'Parts: ' + dynamicBodies(world).length + ' · ' + GRAVITY_MODES[world.gravityName].label;
  drawWorld(ctx, world, { ghost: null, zone: staged.zone, zoneLabel: staged.zoneLabel, dragLine: null });
  document.body.dataset.shot = shotRequest.name;
  window.__shotReady = true;
} else {
  // Opening scene: a tower and a car, ready to play with.
  buildTower(world);
  buildCar(world);
  setStatus('Welcome to Gravity Yard! Grab parts, build tall, then hit BOOM.');
  let last = performance.now();
  let accumulator = 0;
  let challengeClock = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!state.paused) {
      accumulator += elapsed;
      const dt = 1 / 60;
      let steps = 0;
      while (accumulator >= dt && steps < 3) {
        const impacts = stepWorld(world, dt);
        for (const impact of impacts) {
          effects.burst(impact.x, impact.y, impact.strength);
          sound.impact(impact.strength);
        }
        world.time += dt;
        accumulator -= dt;
        steps++;
      }
      effects.update(elapsed);
      challengeClock += elapsed;
      if (challengeClock > 0.25) {
        challengeClock = 0;
        updateChallenge();
        document.getElementById('hud-parts').textContent =
          'Parts: ' + dynamicBodies(world).length + ' · ' + GRAVITY_MODES[world.gravityName].label;
        if (statusTimer > 0) {
          statusTimer -= 0.25;
          if (statusTimer <= 0 && activeChallenge) {
            setStatus(activeChallenge.check(world).progress);
            statusTimer = 2;
          }
        }
      }
    }
    const zone = activeChallenge && activeChallenge.zone ? activeChallenge.zone : null;
    drawWorld(ctx, world, {
      ghost: state.dragging ? null : state.ghost,
      zone,
      zoneLabel: activeChallenge ? activeChallenge.title.toUpperCase() + ' ZONE' : null,
      dragLine: state.springFirst
        ? { x1: state.springFirst.x, y1: state.springFirst.y, x2: state.springFirst.x, y2: state.springFirst.y }
        : null,
    });
  }
  requestAnimationFrame(frame);
}
