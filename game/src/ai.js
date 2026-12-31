// The Rival's shot desk: it rehearses draws, guards and take-outs on the real physics engine.
import { PHYSICS, SHEET } from './config.js';
import { simulateDelivery } from './physics.js';
import { scoreHouse } from './rules.js';

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function angleTo(targetX, targetY) {
  return Math.atan2(targetY - SHEET.releaseY, targetX - SHEET.cx);
}

export function evaluatePosition(stones, team = 'blue') {
  const rival = team === 'red' ? 'blue' : 'red';
  const scored = scoreHouse(stones);
  let value = 0;
  if (scored.winner === team) value += 140 + scored.points * 120;
  else if (scored.winner === rival) value -= 140 + scored.points * 120;

  for (const stone of scored.inHouse) {
    const closeness = clamp(1 - stone.distance / SHEET.rings.outer, 0, 1);
    const fourFoot = stone.distance <= SHEET.rings.four ? 1 : 0;
    if (stone.team === team) value += 34 * closeness + 18 * fourFoot;
    else value -= 30 * closeness + 14 * fourFoot;
  }

  for (const stone of stones) {
    if (!stone.inPlay) continue;
    const isGuard = stone.y > SHEET.houseY + SHEET.rings.outer && stone.y < SHEET.hogLineY - 6 && Math.abs(stone.x - SHEET.cx) < 92;
    if (isGuard) value += stone.team === team ? 7 : -3;
    if (stone.y <= SHEET.houseY + SHEET.rings.outer + 46 && stone.y >= SHEET.houseY - 40) {
      const central = clamp(1 - Math.abs(stone.x - SHEET.cx) / 150, 0, 1);
      value += (stone.team === team ? 5 : -4) * central;
    }
  }
  return value;
}

function collectCandidates(stones, team) {
  const candidates = [];
  const drawOffsets = [
    [0, 0], [-34, 0], [34, 0], [0, -34], [0, 34], [-28, -28], [28, -28], [-28, 28], [28, 28], [-56, 8], [56, 8],
  ];
  for (const [dx, dy] of drawOffsets) {
    for (const power of [0.25, 0.31, 0.37, 0.43]) {
      for (const curlDir of [-1, 1]) {
        for (const sweep of [false, true]) {
          candidates.push({ kind: 'draw', baseX: SHEET.cx + dx, baseY: SHEET.houseY + dy, power, curlDir, sweep });
        }
      }
    }
  }
  for (const [dx, dy] of [[-76, 0], [0, 4], [76, 0], [0, 34]]) {
    for (const power of [0.3, 0.36]) {
      for (const curlDir of [-1, 1]) {
        candidates.push({ kind: 'guard', baseX: SHEET.cx + dx, baseY: SHEET.hogLineY + 46 + dy, power, curlDir, sweep: false });
      }
    }
  }
  const opponents = stones.filter((stone) => stone.inPlay && stone.team !== team && stone.y < SHEET.hogLineY + 8);
  for (const rock of opponents) {
    for (const power of [0.7, 0.84, 0.97]) {
      for (const curlDir of [-1, 1]) {
        candidates.push({
          kind: 'takeout',
          baseX: rock.x - curlDir * 9,
          baseY: rock.y,
          power,
          curlDir,
          sweep: false,
        });
      }
    }
  }
  return candidates;
}

export function chooseAiShot(stones, options = {}) {
  const team = options.team ?? 'blue';
  const rng = options.rng ?? Math.random;
  const candidates = collectCandidates(stones, team);
  let best = null;

  for (const plan of candidates) {
    const targetX = plan.baseX;
    const targetY = plan.baseY;
    const angle = angleTo(targetX, targetY);
    const shot = { angle, power: plan.power, curlDir: plan.curlDir, sweep: plan.sweep };
    const result = simulateDelivery(stones, shot, { team, dt: 1 / 70 });
    let value = evaluatePosition(result.stones, team);
    if (plan.kind === 'draw' && result.delivered.inPlay && !result.hogged && !result.out) {
      const dist = Math.hypot(result.delivered.x - SHEET.cx, result.delivered.y - SHEET.houseY);
      value += Math.max(0, 18 - dist * 0.12);
    }
    if (plan.kind === 'takeout') {
      value += 4 + plan.power * 3;
    }
    if (!best || value > best.value) {
      best = { value, plan, shot, targetX, targetY };
    }
  }

  const jitterAngle = options.exact ? 0 : (rng() - 0.5) * 0.007;
  const jitterPower = options.exact ? 0 : (rng() - 0.5) * 0.024;
  const kindLabel = {
    draw: 'DRAW TO THE HOUSE',
    guard: 'CENTER GUARD',
    takeout: 'TAKE-OUT',
  }[best.plan.kind];
  return {
    kind: best.plan.kind,
    label: kindLabel,
    targetX: best.targetX,
    targetY: best.targetY,
    angle: best.shot.angle + jitterAngle,
    power: clamp(best.shot.power + jitterPower, PHYSICS.minPower, 1),
    curlDir: best.shot.curlDir,
    sweep: best.shot.sweep,
    value: best.value,
  };
}
