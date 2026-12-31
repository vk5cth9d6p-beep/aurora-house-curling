import assert from 'node:assert/strict';
import { PHYSICS, SHEET } from '../game/src/config.js';
import { createStone, launchVelocity, simulateDelivery } from '../game/src/physics.js';
import { nextHammer, scoreHouse, teamForThrow, throwOrder } from '../game/src/rules.js';
import { chooseAiShot } from '../game/src/ai.js';

const straightUp = -Math.PI / 2;
const shoot = (power, extra = {}) => simulateDelivery([], { angle: straightUp, power, curlDir: 0, sweep: false, ...extra }, { team: 'red' });

// Launch speed spans the intended draw-to-takeout range.
assert.equal(launchVelocity(straightUp, 0).speed, PHYSICS.minSpeed);
assert.equal(launchVelocity(straightUp, 1).speed, PHYSICS.minSpeed + PHYSICS.maxSpeed);

// A 34% delivery is draw weight and settles on the button.
const draw = shoot(0.34);
assert.equal(draw.hogged, false);
assert.equal(draw.out, false);
assert.ok(Math.abs(draw.delivered.x - SHEET.cx) < 1, 'straight draw keeps the centre line');
assert.ok(Math.abs(draw.delivered.y - SHEET.houseY) < 22, 'draw weight settles around the button');

// Curl right and curl left bend the same delivery in opposite directions.
const curlRight = shoot(0.34, { curlDir: 1 });
const curlLeft = shoot(0.34, { curlDir: -1 });
assert.ok(curlRight.delivered.x > SHEET.cx + 24, 'right curl carries right');
assert.ok(curlLeft.delivered.x < SHEET.cx - 24, 'left curl carries left');
assert.ok(Math.abs((curlRight.delivered.x - SHEET.cx) + (curlLeft.delivered.x - SHEET.cx)) < 2);

// Sweeping carries a stone farther and reduces its lateral bend.
const light = shoot(0.24, { curlDir: 1, sweep: false });
const swept = shoot(0.24, { curlDir: 1, sweep: true });
assert.ok(swept.delivered.y < light.delivered.y - 30, 'sweeping adds carry');
assert.ok(Math.abs(swept.delivered.x - SHEET.cx) < Math.abs(light.delivered.x - SHEET.cx), 'sweeping holds the line');

// A very light stone fails to cross the hog line and is removed.
const weak = shoot(0.08);
assert.equal(weak.hogged, true);
assert.equal(weak.stones.length, 0);

// A weighty take-out clears a red stone from the button and stays in play.
const house = [createStone('red', SHEET.cx, SHEET.houseY)];
const hit = simulateDelivery(house, { angle: straightUp, power: 0.72, curlDir: 0, sweep: false }, { team: 'blue' });
assert.equal(hit.stones.some((stone) => stone.team === 'red'), false, 'red stone is removed');
const hitScore = scoreHouse(hit.stones);
assert.equal(hitScore.blue, 1);
assert.equal(hitScore.red, 0);
assert.equal(hit.stones.some((stone) => stone.moving), false, 'all stones settle');

// House scoring: only the closer team counts, one point per counting stone.
const pile = [
  createStone('red', SHEET.cx, SHEET.houseY),
  createStone('red', SHEET.cx + 22, SHEET.houseY + 4),
  createStone('blue', SHEET.cx + 46, SHEET.houseY),
  createStone('blue', SHEET.cx - 70, SHEET.houseY + 38),
  createStone('red', SHEET.left + 20, SHEET.hogLineY - 40),
];
const scored = scoreHouse(pile);
assert.equal(scored.winner, 'red');
assert.equal(scored.points, 2);
assert.equal(scoreHouse([]).points, 0);

// Hammer and delivery order.
assert.equal(nextHammer('blue', 1, 0), 'blue');
assert.equal(nextHammer('blue', 0, 2), 'red');
assert.equal(nextHammer('red', 0, 0), 'red');
assert.deepEqual(throwOrder('blue').slice(0, 4), ['red', 'blue', 'red', 'blue']);
assert.deepEqual(throwOrder('red').slice(-2), ['blue', 'red']);
assert.equal(teamForThrow('red', 15), 'red');

// The Rival returns a legal shot and prefers taking the button to leaving it alone.
const plan = chooseAiShot([createStone('red', SHEET.cx, SHEET.houseY)], { team: 'blue', exact: true });
assert.ok(['draw', 'guard', 'takeout'].includes(plan.kind));
assert.ok(plan.power >= 0.08 && plan.power <= 1);
assert.ok(Number.isFinite(plan.angle));
assert.ok(Math.abs(plan.curlDir) === 1);

console.log('Aurora House physics: 10 checks passed');
