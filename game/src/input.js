// input.js — mouse and keyboard control for Gravity Yard.
// Spawn tools drop a part where you click and let you fling it; the hand
// tool grabs and throws any body; the spring tool links two clicked bodies;
// the eraser removes. R rotates the next part, Space pauses, G flips gravity.

import { TOOL_PARTS } from './parts.js';
import { addBody, addSpring, bodyAtPoint, explode, removeBody } from './world.js';

export function createInput(canvas, world, effects, sound, state) {
  const pointer = { x: 0, y: 0, down: false };
  let drag = null; // { body, dx, dy, lastX, lastY, lastT, vx, vy }
  let springFirst = null;

  function toWorld(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function ghostFor(tool, x, y) {
    const entry = TOOL_PARTS.find((p) => p.tool === tool);
    if (!entry) return null;
    const probe = entry.make(x, y);
    return {
      x, y, angle: state.spawnAngle,
      shape: probe.shape, radius: probe.radius, hw: probe.hw, hh: probe.hh,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    sound.unlock();
    const { x, y } = toWorld(event);
    pointer.down = true;
    canvas.setPointerCapture(event.pointerId);
    const tool = state.tool;
    if (tool === 'erase') {
      const hit = bodyAtPoint(world, x, y);
      if (hit) { removeBody(world, hit); sound.pop(); }
      return;
    }
    if (tool === 'spring') {
      const hit = bodyAtPoint(world, x, y);
      if (!hit) return;
      if (!springFirst) { springFirst = hit; state.springFirst = hit; }
      else if (hit !== springFirst) {
        addSpring(world, springFirst, hit);
        springFirst = null;
        state.springFirst = null;
        sound.pop();
      }
      return;
    }
    if (tool === 'grab') {
      const hit = bodyAtPoint(world, x, y);
      if (hit && hit.kind === 'bomb') {
        explode(world, hit, effects);
        sound.boom();
        return;
      }
      if (hit) startDrag(hit, x, y);
      return;
    }
    // A spawn tool: create the part, then drag it so it can be placed or flung.
    const entry = TOOL_PARTS.find((p) => p.tool === tool);
    if (entry) {
      const body = entry.make(x, y);
      body.angle = state.spawnAngle;
      addBody(world, body);
      sound.pop();
      startDrag(body, x, y);
    }
  });

  function startDrag(body, x, y) {
    body.wake();
    drag = { body, dx: body.x - x, dy: body.y - y, lastX: x, lastY: y, vx: 0, vy: 0, samples: [] };
    state.dragging = body;
  }

  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = toWorld(event);
    pointer.x = x; pointer.y = y;
    state.ghost = ghostFor(state.tool, x, y);
    if (drag) {
      const now = performance.now();
      drag.samples.push({ x, y, t: now });
      if (drag.samples.length > 6) drag.samples.shift();
      const b = drag.body;
      b.x = x + drag.dx;
      b.y = y + drag.dy;
      b.vx = 0; b.vy = 0; b.va = 0;
      b.wake();
    }
  });

  function endDrag() {
    if (!drag) return;
    const b = drag.body;
    const samples = drag.samples;
    if (samples.length >= 2) {
      const first = samples[0], last = samples[samples.length - 1];
      const dt = Math.max(1, last.t - first.t) / 1000;
      b.vx = ((last.x - first.x) / dt) * 0.55;
      b.vy = ((last.y - first.y) / dt) * 0.55;
      const cap = 700;
      b.vx = Math.max(-cap, Math.min(cap, b.vx));
      b.vy = Math.max(-cap, Math.min(cap, b.vy));
    }
    drag = null;
    state.dragging = null;
  }

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  window.addEventListener('keydown', (event) => {
    if (event.key === ' ') {
      event.preventDefault();
      state.togglePause();
    } else if (event.key === 'r' || event.key === 'R') {
      state.spawnAngle += Math.PI / 12;
    } else if (event.key === 'g' || event.key === 'G') {
      state.cycleGravity();
    } else if (event.key === 'c' || event.key === 'C') {
      state.clear();
    } else {
      const idx = Number(event.key) - 1;
      const tools = ['grab', ...TOOL_PARTS.map((p) => p.tool), 'spring', 'erase'];
      if (idx >= 0 && idx < tools.length) state.setTool(tools[idx]);
    }
  });

  return { pointer };
}
