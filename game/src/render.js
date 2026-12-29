// render.js — paints Gravity Yard on the canvas: a sunny work-yard backdrop,
// textured materials (wood grain, riveted steel, glass shine), motion trails,
// impact dust, explosion flash and the challenge zones. The toolbar and HUD
// are DOM; everything inside the yard is drawn here.

import { springPoint, TAU } from './physics.js';
import { GROUND_Y, WORLD_HEIGHT, WORLD_WIDTH } from './world.js';

export function drawWorld(ctx, world, ui) {
  ctx.save();
  if (world.shake > 0.2) {
    ctx.translate((world.rng() - 0.5) * world.shake, (world.rng() - 0.5) * world.shake);
  }
  drawBackdrop(ctx, world);
  if (ui.zone) drawZone(ctx, ui.zone, ui.zoneLabel);
  for (const spring of world.springs) drawSpring(ctx, spring);
  for (const body of world.bodies) drawBody(ctx, body, world.time);
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (ui.ghost) drawGhost(ctx, ui.ghost);
  if (ui.dragLine) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(ui.dragLine.x1, ui.dragLine.y1);
    ctx.lineTo(ui.dragLine.x2, ui.dragLine.y2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255, 190, 90, ${world.flash * 0.55})`;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  }
  if (world.gravityName === 'float') {
    ctx.fillStyle = 'rgba(20, 24, 48, 0.18)';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  }
}

function drawBackdrop(ctx, world) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#8ec9e8');
  sky.addColorStop(0.7, '#cfe9f5');
  sky.addColorStop(1, '#e8f3e4');
  ctx.fillStyle = sky;
  ctx.fillRect(-30, -30, WORLD_WIDTH + 60, WORLD_HEIGHT + 60);
  // Distant hills and a crane silhouette: it is a builder's yard.
  ctx.fillStyle = '#a8c69f';
  ctx.beginPath();
  ctx.ellipse(180, GROUND_Y + 6, 320, 66, 0, Math.PI, TAU);
  ctx.ellipse(880, GROUND_Y + 8, 380, 84, 0, Math.PI, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 80, 60, 0.55)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(1010, GROUND_Y);
  ctx.lineTo(1010, 130);
  ctx.lineTo(760, 130);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(800, 130);
  ctx.lineTo(800, 178);
  ctx.stroke();
  ctx.strokeRect(786, 178, 28, 20);
  // Clouds drift slowly with world time.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 290 + world.time * (4 + i)) % (WORLD_WIDTH + 160)) - 80;
    const cy = 52 + i * 34;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 44, 15, 0, 0, TAU);
    ctx.ellipse(cx + 26, cy + 4, 30, 11, 0, 0, TAU);
    ctx.fill();
  }
  // Yard floor with a measuring grid.
  ctx.fillStyle = '#8a6f4d';
  ctx.fillRect(-30, GROUND_Y, WORLD_WIDTH + 60, WORLD_HEIGHT - GROUND_Y + 30);
  ctx.fillStyle = '#77592f';
  ctx.fillRect(-30, GROUND_Y, WORLD_WIDTH + 60, 6);
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= WORLD_WIDTH; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, GROUND_Y); ctx.stroke();
  }
  for (let y = 40; y < GROUND_Y; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD_WIDTH, y); ctx.stroke();
  }
}

function drawZone(ctx, zone, label) {
  ctx.fillStyle = 'rgba(64, 200, 120, 0.16)';
  ctx.strokeStyle = '#2f9e63';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 7]);
  ctx.fillRect(zone.x, zone.y, zone.w, zone.h);
  ctx.strokeRect(zone.x, zone.y, zone.w, zone.h);
  ctx.setLineDash([]);
  ctx.fillStyle = '#1d6b40';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(label ?? 'GOAL ZONE', zone.x + 8, zone.y + 20);
}

function drawSpring(ctx, spring) {
  const a = springPoint(spring.a, spring.ax, spring.ay);
  const b = springPoint(spring.b, spring.bx, spring.by);
  ctx.strokeStyle = '#44403c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  const midx = (a.x + b.x) / 2, midy = (a.y + b.y) / 2 - 4;
  ctx.quadraticCurveTo(midx, midy, b.x, b.y);
  ctx.stroke();
  ctx.fillStyle = '#292524';
  ctx.beginPath(); ctx.arc(a.x, a.y, 4, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, TAU); ctx.fill();
}

function withBodyTransform(ctx, body, fn) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  fn();
  ctx.restore();
}

function drawBody(ctx, body, time) {
  // Soft shadow on the ground sells the weight.
  const heightAbove = Math.max(0, GROUND_Y - body.y);
  const shadowScale = Math.max(0.3, 1 - heightAbove / 700);
  ctx.fillStyle = `rgba(40, 30, 10, ${0.22 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(body.x, GROUND_Y + 8, (body.shape === 'circle' ? body.radius : body.hw) * shadowScale + 6, 6, 0, 0, TAU);
  ctx.fill();

  if (body.shape === 'circle') withBodyTransform(ctx, body, () => drawCircleKind(ctx, body, time));
  else withBodyTransform(ctx, body, () => drawBoxKind(ctx, body, time));
}

function drawCircleKind(ctx, body, time) {
  const r = body.radius;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  if (body.kind === 'ball') {
    ctx.fillStyle = '#e4572e';
    ctx.fill();
    ctx.strokeStyle = '#b23c17';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0.3, 2.2);
    ctx.stroke();
  } else if (body.kind === 'wheel') {
    ctx.fillStyle = '#2f333d';
    ctx.fill();
    ctx.strokeStyle = '#17191f';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#9aa3b2';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#c7cdd8';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
      ctx.stroke();
    }
  } else if (body.kind === 'bomb') {
    const pulse = 1 + Math.sin(time * 6 + body.id) * 0.04;
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#26262b';
    ctx.fill();
    ctx.strokeStyle = '#0c0c0f';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(r * 0.35, -r * 0.85, 4.5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r * 0.15, -r * 0.6);
    ctx.quadraticCurveTo(r * 0.3, -r * 0.95, r * 0.35, -r * 0.85);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.35, r * 0.28, 0, TAU); ctx.fill();
  } else { // boulder
    ctx.fillStyle = '#7a7267';
    ctx.fill();
    ctx.strokeStyle = '#575046';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.arc(-r * 0.3, r * 0.2, r * 0.3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.35, -r * 0.3, r * 0.22, 0, TAU); ctx.fill();
  }
}

function drawBoxKind(ctx, body) {
  const w = body.hw * 2, h = body.hh * 2;
  if (body.kind === 'ground') {
    ctx.fillStyle = '#8a6f4d';
    ctx.fillRect(-body.hw, -body.hh, w, h);
    ctx.fillStyle = '#6d543a';
    for (let x = -body.hw; x < body.hw; x += 46) ctx.fillRect(x, -body.hh + 4, 22, 5);
    return;
  }
  if (body.kind === 'wall') {
    ctx.fillStyle = '#6b7a8d';
    ctx.fillRect(-body.hw, -body.hh, w, h);
    return;
  }
  if (body.kind === 'star') {
    drawStarShape(ctx, body.hw + 4);
    return;
  }
  ctx.beginPath();
  ctx.rect(-body.hw, -body.hh, w, h);
  if (body.kind === 'crate' || body.kind === 'chassis') {
    ctx.fillStyle = body.kind === 'chassis' ? '#a9713a' : '#c98f3d';
    ctx.fill();
    ctx.strokeStyle = '#8a5a1e';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Wood grain + crate cross-brace.
    ctx.strokeStyle = 'rgba(138, 90, 30, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-body.hw + 3, -body.hh + 3);
    ctx.lineTo(body.hw - 3, body.hh - 3);
    ctx.moveTo(body.hw - 3, -body.hh + 3);
    ctx.lineTo(-body.hw + 3, body.hh - 3);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 230, 170, 0.35)';
    ctx.beginPath();
    ctx.moveTo(-body.hw + 4, -body.hh + h * 0.3);
    ctx.lineTo(body.hw - 4, -body.hh + h * 0.3);
    ctx.stroke();
  } else if (body.kind === 'plank' || body.kind === 'ramp') {
    ctx.fillStyle = body.kind === 'ramp' ? '#9c6b30' : '#d9a45b';
    ctx.fill();
    ctx.strokeStyle = '#8a5a1e';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(138, 90, 30, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-body.hw + 6, -2);
    ctx.lineTo(body.hw - 6, -2);
    ctx.moveTo(-body.hw + 6, 3);
    ctx.lineTo(body.hw - 6, 3);
    ctx.stroke();
  } else if (body.kind === 'steel') {
    ctx.fillStyle = '#8d99ae';
    ctx.fill();
    ctx.strokeStyle = '#5c6779';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#5c6779';
    for (const [rx, ry] of [[-body.hw + 7, -body.hh + 7], [body.hw - 7, -body.hh + 7], [-body.hw + 7, body.hh - 7], [body.hw - 7, body.hh - 7]]) {
      ctx.beginPath(); ctx.arc(rx, ry, 2.6, 0, TAU); ctx.fill();
    }
  } else if (body.kind === 'glass') {
    ctx.fillStyle = 'rgba(159, 216, 232, 0.75)';
    ctx.fill();
    ctx.strokeStyle = '#5fa8bf';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(-body.hw + 3, body.hh - 6);
    ctx.lineTo(body.hw - 5, -body.hh + 6);
    ctx.stroke();
  }
}

function drawStarShape(ctx, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.48;
    const a = (i / 10) * TAU - Math.PI / 2;
    const x = Math.cos(a) * radius, y = Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffd23f';
  ctx.fill();
  ctx.strokeStyle = '#c79a12';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawGhost(ctx, ghost) {
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.translate(ghost.x, ghost.y);
  ctx.rotate(ghost.angle ?? 0);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#22577a';
  ctx.lineWidth = 2;
  if (ghost.shape === 'circle') {
    ctx.beginPath(); ctx.arc(0, 0, ghost.radius, 0, TAU); ctx.fill(); ctx.stroke();
  } else {
    ctx.fillRect(-ghost.hw, -ghost.hh, ghost.hw * 2, ghost.hh * 2);
    ctx.strokeRect(-ghost.hw, -ghost.hh, ghost.hw * 2, ghost.hh * 2);
  }
  ctx.restore();
}
