// Sliding, curling, sweeping, collisions and full-shot simulation for Aurora House.
import { PHYSICS, SHEET } from './config.js';

let nextStoneId = 1;

export function resetStoneIds(start = 1) {
  nextStoneId = start;
}

export function createStone(team, x, y, overrides = {}) {
  return {
    id: overrides.id ?? nextStoneId++,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    curlDir: 0,
    curlAccel: PHYSICS.curlAccel,
    moving: false,
    inPlay: true,
    delivered: false,
    spin: 0,
    grain: overrides.grain ?? ((nextStoneId * 37) % 97) / 97,
    ...overrides,
  };
}

export function cloneStone(stone) {
  return { ...stone };
}

export function launchVelocity(angle, power) {
  const clamped = Math.max(0, Math.min(1, power));
  const speed = PHYSICS.minSpeed + clamped * PHYSICS.maxSpeed;
  return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, speed };
}

export function deliverStone(stones, shot, team = 'red') {
  const velocity = launchVelocity(shot.angle, shot.power);
  const stone = createStone(team, SHEET.cx, SHEET.releaseY, {
    vx: velocity.vx,
    vy: velocity.vy,
    curlDir: shot.curlDir ?? 1,
    curlAccel: shot.curlAccel ?? PHYSICS.curlAccel,
    moving: true,
    delivered: true,
  });
  stones.push(stone);
  return stone;
}

export function stepStone(stone, dt, swept = false) {
  if (!stone.inPlay || !stone.moving) return;
  let speed = Math.hypot(stone.vx, stone.vy);
  if (speed <= PHYSICS.stopSpeed) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
    return;
  }

  const friction = PHYSICS.friction * (swept ? PHYSICS.sweepFriction : 1);
  const nextSpeed = speed - (friction + PHYSICS.drag * speed) * dt;
  if (nextSpeed <= PHYSICS.stopSpeed) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
    stone.spin += (stone.curlDir || 0) * dt * 0.4;
    return;
  }

  const scale = nextSpeed / speed;
  stone.vx *= scale;
  stone.vy *= scale;

  if (stone.curlDir && stone.curlAccel) {
    // The running band bites more as the stone loses pace: curl deepens late.
    const slow = Math.max(0, Math.min(1, (205 - nextSpeed) / 115));
    const lateral = stone.curlAccel * (0.56 + 0.44 * slow) * (swept ? PHYSICS.sweepCurl : 1) * stone.curlDir;
    const nx = -stone.vy / nextSpeed;
    const ny = stone.vx / nextSpeed;
    stone.vx += nx * lateral * dt;
    stone.vy += ny * lateral * dt;
  }

  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  stone.spin += (stone.curlDir || 0) * dt * (nextSpeed / 58);
}

export function resolveStoneCollisions(stones) {
  const live = stones.filter((stone) => stone.inPlay);
  const collisions = [];
  const diameter = SHEET.stoneRadius * 2;

  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 0; i < live.length; i += 1) {
      const a = live[i];
      for (let j = i + 1; j < live.length; j += 1) {
        const b = live[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let distance = Math.hypot(dx, dy);
        if (distance >= diameter) continue;
        if (distance < 0.0001) {
          dx = 0.001;
          dy = 0;
          distance = 0.001;
        }
        const nx = dx / distance;
        const ny = dy / distance;
        const overlap = diameter - distance;
        a.x -= nx * overlap * 0.5;
        a.y -= ny * overlap * 0.5;
        b.x += nx * overlap * 0.5;
        b.y += ny * overlap * 0.5;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const normalSpeed = rvx * nx + rvy * ny;
        if (normalSpeed < 0) {
          const impulse = (-(1 + PHYSICS.restitution) * normalSpeed) / 2;
          a.vx -= impulse * nx;
          a.vy -= impulse * ny;
          b.vx += impulse * nx;
          b.vy += impulse * ny;

          // A touch of tangential drag makes grazing take-outs feel like granite, not billiards.
          const tx = rvx - normalSpeed * nx;
          const ty = rvy - normalSpeed * ny;
          const keep = 1 - PHYSICS.tangentialKeep;
          a.vx += tx * keep * 0.5;
          a.vy += ty * keep * 0.5;
          b.vx -= tx * keep * 0.5;
          b.vy -= ty * keep * 0.5;

          if (Math.hypot(a.vx, a.vy) > PHYSICS.stopSpeed) a.moving = true;
          if (Math.hypot(b.vx, b.vy) > PHYSICS.stopSpeed) b.moving = true;
          if (pass === 0 && Math.abs(normalSpeed) > 4) {
            collisions.push({
              x: a.x + nx * SHEET.stoneRadius,
              y: a.y + ny * SHEET.stoneRadius,
              nx,
              ny,
              impact: Math.abs(normalSpeed),
              a: a.id,
              b: b.id,
            });
          }
        }
      }
    }
  }
  return collisions;
}

export function enforceBounds(stones) {
  const removed = [];
  const r = SHEET.stoneRadius;
  for (const stone of stones) {
    if (!stone.inPlay) continue;
    const outsideSide = stone.x < SHEET.left + r || stone.x > SHEET.right - r;
    const outsideBack = stone.y < SHEET.backLineY - r;
    const lostBehindHack = stone.y > SHEET.bottom + 18;
    if (outsideSide || outsideBack || lostBehindHack) {
      stone.inPlay = false;
      stone.moving = false;
      stone.out = true;
      stone.vx = 0;
      stone.vy = 0;
      removed.push(stone);
    }
  }
  return removed;
}

export function applyHogLine(stones) {
  const removed = [];
  const limit = SHEET.hogLineY - SHEET.stoneRadius;
  for (const stone of stones) {
    if (stone.inPlay && stone.y > limit) {
      stone.inPlay = false;
      stone.moving = false;
      stone.out = true;
      stone.hogged = true;
      removed.push(stone);
    }
  }
  return removed;
}

function advanceChunk(stones, dt, sweptStone, sweep) {
  for (const stone of stones) {
    if (!stone.inPlay || !stone.moving) continue;
    stepStone(stone, dt, sweep && stone === sweptStone);
  }
  const collisions = resolveStoneCollisions(stones);
  const removed = enforceBounds(stones);
  return { collisions, removed };
}

export function advanceWorld(stones, dt, sweptStone = null, sweep = false) {
  const chunks = Math.max(1, Math.ceil(dt / (1 / 120)));
  const step = dt / chunks;
  const result = { collisions: [], removed: [] };
  for (let i = 0; i < chunks; i += 1) {
    const part = advanceChunk(stones, step, sweptStone, sweep);
    result.collisions.push(...part.collisions);
    result.removed.push(...part.removed);
  }
  return result;
}

export function anyStoneMoving(stones) {
  return stones.some((stone) => stone.inPlay && stone.moving);
}

export function simulateDelivery(stones, shot, options = {}) {
  const team = options.team ?? shot.team ?? 'red';
  const working = stones.filter((stone) => stone.inPlay).map(cloneStone);
  const delivered = deliverStone(working, shot, team);
  const path = [{ x: delivered.x, y: delivered.y }];
  const dt = options.dt ?? PHYSICS.simDt;
  const maxSteps = options.maxSteps ?? PHYSICS.maxSimSteps;
  let steps = 0;

  while (steps < maxSteps && anyStoneMoving(working)) {
    advanceWorld(working, dt, delivered, Boolean(shot.sweep));
    steps += 1;
    if (delivered.moving && steps % 3 === 0) path.push({ x: delivered.x, y: delivered.y });
  }
  path.push({ x: delivered.x, y: delivered.y });

  // Every stone must fully cross the hog line, not only the delivered one.
  applyHogLine(working);
  const hogged = Boolean(delivered.hogged);
  const out = Boolean(delivered.out && !delivered.hogged);
  return {
    stones: working.filter((stone) => stone.inPlay),
    delivered,
    path,
    steps,
    elapsed: steps * dt,
    hogged,
    out,
  };
}

export function previewDelivery(stones, shot, options = {}) {
  const result = simulateDelivery(stones, shot, { ...options, dt: 1 / 60 });
  return result.path;
}
