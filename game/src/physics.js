// physics.js — a small rigid-body engine for Gravity Yard.
// Bodies are circles or oriented boxes. The solver runs fixed steps:
// integrate forces, find contacts (circle/circle, circle/box, box/box via
// SAT), then resolve them with sequential impulses, friction and a little
// restitution, plus positional correction so stacks stay stable.

export const TAU = Math.PI * 2;

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function rotate(x, y, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x: x * c - y * s, y: x * s + y * c };
}

let nextBodyId = 1;

export class Body {
  constructor(shape, x, y, options = {}) {
    this.id = nextBodyId++;
    this.shape = shape; // 'circle' | 'box'
    this.x = x;
    this.y = y;
    this.vx = options.vx ?? 0;
    this.vy = options.vy ?? 0;
    this.angle = options.angle ?? 0;
    this.va = options.va ?? 0; // angular velocity
    this.radius = options.radius ?? 16; // circles
    this.hw = options.hw ?? 20; // box half width
    this.hh = options.hh ?? 14; // box half height
    this.isStatic = options.isStatic ?? false;
    this.density = options.density ?? 1;
    this.friction = options.friction ?? 0.55;
    this.restitution = options.restitution ?? 0.12;
    this.kind = options.kind ?? 'crate';
    this.color = options.color ?? '#c98f3d';
    this.label = options.label ?? '';
    this.sleeping = false;
    this.sleepTimer = 0;
    this.bornAt = options.bornAt ?? 0;
    const area = shape === 'circle'
      ? Math.PI * this.radius * this.radius
      : 4 * this.hw * this.hh;
    this.mass = this.isStatic ? Infinity : Math.max(0.05, (area / 900) * this.density);
    this.invMass = this.isStatic ? 0 : 1 / this.mass;
    // Moment of inertia, approximated for both shapes.
    const inertia = shape === 'circle'
      ? 0.5 * this.mass * this.radius * this.radius
      : (this.mass * ((2 * this.hw) ** 2 + (2 * this.hh) ** 2)) / 12;
    this.invInertia = this.isStatic ? 0 : 1 / inertia;
  }

  corners() {
    const c = Math.cos(this.angle), s = Math.sin(this.angle);
    const pts = [];
    for (const [lx, ly] of [[-this.hw, -this.hh], [this.hw, -this.hh], [this.hw, this.hh], [-this.hw, this.hh]]) {
      pts.push({ x: this.x + lx * c - ly * s, y: this.y + lx * s + ly * c });
    }
    return pts;
  }

  speed() {
    return Math.hypot(this.vx, this.vy);
  }

  wake() {
    this.sleeping = false;
    this.sleepTimer = 0;
  }

  applyImpulse(jx, jy, px, py) {
    if (this.isStatic) return;
    // Note: deliberately does not wake the body — the solver's resting
    // micro-impulses would reset the sleep timer every step and nothing
    // would ever sleep. Callers that mean to disturb a body wake it first.
    this.vx += jx * this.invMass;
    this.vy += jy * this.invMass;
    const rx = px - this.x, ry = py - this.y;
    this.va += (rx * jy - ry * jx) * this.invInertia;
  }
}

function circleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const r = a.radius + b.radius;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r || d2 === 0) return null;
  const d = Math.sqrt(d2);
  return { nx: dx / d, ny: dy / d, depth: r - d, px: a.x + (dx / d) * a.radius, py: a.y + (dy / d) * a.radius };
}

function circleBox(circle, box, flip) {
  const local = rotate(circle.x - box.x, circle.y - box.y, -box.angle);
  const cx = clamp(local.x, -box.hw, box.hw);
  const cy = clamp(local.y, -box.hh, box.hh);
  let nx, ny, depth, px, py;
  if (cx === local.x && cy === local.y) {
    // Circle centre is inside the box: push out along the shallowest face.
    const dxEdge = box.hw - Math.abs(local.x);
    const dyEdge = box.hh - Math.abs(local.y);
    if (dxEdge < dyEdge) { nx = Math.sign(local.x) || 1; ny = 0; depth = dxEdge + circle.radius; }
    else { nx = 0; ny = Math.sign(local.y) || 1; depth = dyEdge + circle.radius; }
    px = circle.x; py = circle.y;
  } else {
    const dx = local.x - cx, dy = local.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 >= circle.radius * circle.radius) return null;
    const d = Math.sqrt(d2) || 0.0001;
    nx = dx / d; ny = dy / d; depth = circle.radius - d;
    const world = rotate(cx, cy, box.angle);
    px = box.x + world.x; py = box.y + world.y;
  }
  const worldN = rotate(nx, ny, box.angle);
  if (flip) { worldN.x *= -1; worldN.y *= -1; }
  return { nx: worldN.x, ny: worldN.y, depth, px, py };
}

function boxBox(a, b) {
  const axes = [];
  for (const body of [a, b]) {
    const c = Math.cos(body.angle), s = Math.sin(body.angle);
    axes.push({ x: c, y: s }, { x: -s, y: c });
  }
  const ca = a.corners(), cb = b.corners();
  let best = null;
  for (const axis of axes) {
    let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
    for (const p of ca) { const v = p.x * axis.x + p.y * axis.y; if (v < minA) minA = v; if (v > maxA) maxA = v; }
    for (const p of cb) { const v = p.x * axis.x + p.y * axis.y; if (v < minB) minB = v; if (v > maxB) maxB = v; }
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return null;
    if (!best || overlap < best.depth) {
      const dir = (b.x - a.x) * axis.x + (b.y - a.y) * axis.y >= 0 ? 1 : -1;
      best = { nx: axis.x * dir, ny: axis.y * dir, depth: overlap };
    }
  }
  // Contact points: every corner of one box inside the other (capped at 2).
  // Two points keep a resting stack from torquing itself apart, which a
  // single midpoint contact never could.
  const points = [];
  for (const p of cb) {
    const local = rotate(p.x - a.x, p.y - a.y, -a.angle);
    if (Math.abs(local.x) < a.hw && Math.abs(local.y) < a.hh) points.push(p);
  }
  for (const p of ca) {
    const local = rotate(p.x - b.x, p.y - b.y, -b.angle);
    if (Math.abs(local.x) < b.hw && Math.abs(local.y) < b.hh) points.push(p);
  }
  if (points.length === 0) points.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const chosen = points.slice(0, 2);
  // Each contact carries an equal share of the slop-adjusted correction, so
  // resolving both never pushes the pair further than the penetration.
  return chosen.map((p) => ({ ...best, px: p.x, py: p.y, corr: Math.max(best.depth - 0.4, 0) / chosen.length }));
}

// Returns an array of contacts (1 or 2), each with a unit normal pointing
// from body a toward body b, a penetration depth and a contact point.
export function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') {
    const hit = circleCircle(a, b);
    return hit ? [hit] : null;
  }
  if (a.shape === 'circle' && b.shape === 'box') {
    // circleBox's normal points box -> circle; the pair needs a -> b.
    const hit = circleBox(a, b, true);
    return hit ? [hit] : null;
  }
  if (a.shape === 'box' && b.shape === 'circle') {
    const hit = circleBox(b, a, false);
    return hit ? [hit] : null;
  }
  return boxBox(a, b);
}

function resolveContact(a, b, hit, impacts) {
  const rx1 = hit.px - a.x, ry1 = hit.py - a.y;
  const rx2 = hit.px - b.x, ry2 = hit.py - b.y;
  const rvx = (b.vx - b.va * ry2) - (a.vx - a.va * ry1);
  const rvy = (b.vy + b.va * rx2) - (a.vy + a.va * rx1);
  const relNormal = rvx * hit.nx + rvy * hit.ny;
  const invMassSum = a.invMass + b.invMass;
  if (invMassSum === 0) return;
  if (relNormal < 0) {
    const restitution = Math.max(a.restitution, b.restitution);
    const bounce = relNormal < -60 ? restitution : 0;
    const rn1 = rx1 * hit.ny - ry1 * hit.nx;
    const rn2 = rx2 * hit.ny - ry2 * hit.nx;
    const massNormal = invMassSum + a.invInertia * rn1 * rn1 + b.invInertia * rn2 * rn2;
    const j = (-(1 + bounce) * relNormal) / massNormal;
    const jx = j * hit.nx, jy = j * hit.ny;
    a.applyImpulse(-jx, -jy, hit.px, hit.py);
    b.applyImpulse(jx, jy, hit.px, hit.py);
    if (relNormal < -140) impacts.push({ x: hit.px, y: hit.py, strength: -relNormal });
    // Friction along the tangent.
    const tx = -hit.ny, ty = hit.nx;
    const rvx2 = (b.vx - b.va * ry2) - (a.vx - a.va * ry1);
    const rvy2 = (b.vy + b.va * rx2) - (a.vy + a.va * rx1);
    const relTangent = rvx2 * tx + rvy2 * ty;
    const rt1 = rx1 * ty - ry1 * tx;
    const rt2 = rx2 * ty - ry2 * tx;
    const massTangent = invMassSum + a.invInertia * rt1 * rt1 + b.invInertia * rt2 * rt2;
    let jt = -relTangent / massTangent;
    const maxFriction = Math.sqrt(a.friction * b.friction) * j;
    jt = clamp(jt, -maxFriction, maxFriction);
    a.applyImpulse(-jt * tx, -jt * ty, hit.px, hit.py);
    b.applyImpulse(jt * tx, jt * ty, hit.px, hit.py);
  }
  // Positional correction (split by inverse mass) keeps stacks from sinking.
  // hit.corr, when present, is this contact's pre-slopped share of the depth.
  const percent = 0.8, slop = 0.4;
  const depth = hit.corr ?? Math.max(hit.depth - slop, 0);
  const correction = (depth / invMassSum) * percent;
  a.x -= hit.nx * correction * a.invMass;
  a.y -= hit.ny * correction * a.invMass;
  b.x += hit.nx * correction * b.invMass;
  b.y += hit.ny * correction * b.invMass;
}

export function stepWorld(world, dt) {
  // Two substeps: half the penetration per step, far steadier stacks.
  const impacts = [];
  const half = dt / 2;
  stepOnce(world, half, impacts);
  stepOnce(world, half, impacts);
  return impacts;
}

function stepOnce(world, dt, impacts) {
  const touched = new Set();
  const { bodies, springs, gravity } = world;
  for (const body of bodies) {
    if (body.isStatic || body.sleeping) continue;
    body.vx += gravity.x * dt;
    body.vy += gravity.y * dt;
    body.vx *= 0.999;
    body.vy *= 0.999;
    body.va *= 0.995;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.va * dt;
  }
  // Springs pull their two anchor points together like stiff ropes.
  for (const spring of springs) {
    const a = spring.a, b = spring.b;
    // A spring only wakes a sleeping partner when the awake end is moving
    // fast enough to really yank it; resting suspension stays asleep.
    if (a.sleeping !== b.sleeping && (a.speed() > 30 || b.speed() > 30)) {
      a.wake();
      b.wake();
    }
    const pa = springPoint(a, spring.ax, spring.ay);
    const pb = springPoint(b, spring.bx, spring.by);
    const dx = pb.x - pa.x, dy = pb.y - pa.y;
    const dist = Math.hypot(dx, dy) || 0.001;
    const stretch = dist - spring.rest;
    const force = stretch * spring.stiffness;
    const fx = (dx / dist) * force * dt, fy = (dy / dist) * force * dt;
    a.applyImpulse(fx, fy, pa.x, pa.y);
    b.applyImpulse(-fx, -fy, pb.x, pb.y);
  }
  for (let iter = 0; iter < 3; iter++) {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], b = bodies[j];
        if (a.isStatic && b.isStatic) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const reach = 90;
        if (dx * dx + dy * dy > reach * reach * 4 && (a.shape !== 'box' || b.shape !== 'box')) {
          // Broadphase skip for far-apart small bodies; boxes re-checked below by SAT anyway.
          if (Math.abs(dx) > 160 || Math.abs(dy) > 160) continue;
        }
        const hits = collide(a, b);
        if (hits) {
          // Contact is recorded even for two sleeping bodies, so a stack
          // held up by another sleeper is not mistaken for unsupported.
          touched.add(a.id);
          touched.add(b.id);
          if (a.sleeping && b.sleeping) continue;
          if (a.sleeping && b.speed() > 30) a.wake();
          if (b.sleeping && a.speed() > 30) b.wake();
          for (const hit of hits) resolveContact(a, b, hit, iter === 0 ? impacts : []);
        }
      }
    }
  }
  // A sleeping body whose support vanished (erased, exploded) wakes and falls.
  for (const body of bodies) {
    if (body.sleeping && !touched.has(body.id)) body.wake();
  }
  // Sleep: calm bodies settle so big stacks stay cheap and still. A body
  // that is nearly calm gets extra damping so stacks freeze instead of
  // creeping apart over time. The speed window is generous because a
  // resting body still jitters by one gravity step of velocity.
  for (const body of bodies) {
    if (body.isStatic || body.sleeping) continue;
    if (body.speed() < 24 && Math.abs(body.va) < 0.4) {
      body.sleepTimer += dt;
      body.vx *= 0.7;
      body.vy *= 0.7;
      body.va *= 0.65;
      if (body.sleepTimer > 0.35) {
        body.sleeping = true;
        body.vx = 0; body.vy = 0; body.va = 0;
      }
    } else body.sleepTimer = 0;
  }
  return impacts;
}

export function springPoint(body, lx, ly) {
  const world = rotate(lx, ly, body.angle);
  return { x: body.x + world.x, y: body.y + world.y };
}
