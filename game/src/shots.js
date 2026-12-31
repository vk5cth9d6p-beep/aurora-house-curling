// Deterministic in-engine scenes used for the four browser captures in screenshots/.
import { SHEET } from './config.js';
import { createStone, resetStoneIds } from './physics.js';

const STAGED = new Set(['cover', 'aim', 'sweep', 'final']);

export function hasStagedShot(name) {
  return STAGED.has(name);
}

function bezierTrail(p0, p1, p2, p3, segments = 44, swept = true) {
  const points = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const u = 1 - t;
    points.push({
      x: u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      y: u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
      sweep: swept && t > 0.05,
    });
  }
  return points;
}

function placeRock(game, team, x, y, extra = {}) {
  const stone = createStone(team, x, y, { grain: ((x * 13 + y * 7) % 97) / 97, ...extra });
  game.stones.push(stone);
  return stone;
}

function baseMatch(game, delivered) {
  game.match = {
    end: 4,
    hammer: 'red',
    scores: { red: 3, blue: 2 },
    endScores: { red: [0, 3, 0, null], blue: [1, 0, 1, null] },
    hammers: ['blue', 'red', 'blue', 'red'],
    delivered,
    winner: null,
  };
  game.pendingHammer = 'red';
}

function cleanStage(game) {
  resetStoneIds(300);
  game.frozen = true;
  game.stones = [];
  game.trail = [];
  game.particles.clear();
  game.currentStone = null;
  game.aiPlan = null;
  game.broomsVisible = false;
  game.broomAnchor = null;
  game.broomEffort = 1;
  game.sweepActive = false;
  game.sweepHeld = false;
  game.countingIds = [];
  game.callout = '';
  game.turn = 'red';
  game.curlDir = 1;
  game.power = 0;
  game.launchedPower = 0;
  game.hud.hideOverlay();
}

function stageCover(game) {
  cleanStage(game);
  baseMatch(game, 14);
  game.phase = 'sliding';
  game.launchedPower = 0.66;
  game.note = 'FINAL END · RED HOLDS THE HAMMER';

  placeRock(game, 'blue', 604, 258, { spin: 0.4 });
  placeRock(game, 'blue', 670, 228, { spin: 1.1 });
  placeRock(game, 'blue', 702, 304, { spin: 2.2 });
  placeRock(game, 'blue', 572, 320, { spin: 0.9 });
  placeRock(game, 'blue', 646, 344, { spin: 1.7 });
  placeRock(game, 'red', 650, 280, { spin: 0.2 });
  placeRock(game, 'red', 596, 290, { spin: 1.4 });
  placeRock(game, 'red', 668, 328, { spin: 2.6 });
  placeRock(game, 'red', 554, 250, { spin: 0.8 });

  const running = placeRock(game, 'red', 676, 394, { moving: true, delivered: true, vx: -5, vy: -118, curlDir: 1, spin: 0.5 });
  game.currentStone = running;
  game.trail = bezierTrail([640, 642], [624, 562], [708, 470], [676, 394], 46, true);
  game.broomsVisible = true;
  game.broomAnchor = { x: running.x, y: running.y };
  game.broomEffort = 1.08;
  game.sweepActive = true;
  game.power = 0;

  game.story = {
    title: 'End 4 · the last stone',
    blurb: 'Red 3 — Blue 2. Red holds the hammer with one stone left.',
    story: 'The final stone is on its way. Two Red stones count in the house — sweep it through the gap and finish the night.',
  };
  game.desk = {
    title: 'Red stone in flight',
    copy: 'Hold Space or the mouse to sweep. The brooms carry the stone farther and hold its line through the curl.',
    weightHint: 'SWEEPING CARRIES FARTHER',
    weightName: 'CONTROL WEIGHT',
  };
  game.particles.burstIce(running.x - 25, running.y - 18, -0.5, -0.8, 16, 1.2, 68);
  game.particles.burstIce(running.x + 25, running.y - 18, 0.5, -0.8, 16, 1.2, 68);
  game.particles.addFloater('SWEEP!', 690, 520, '#fff2c9', 22);
}

function stageAim(game) {
  cleanStage(game);
  baseMatch(game, 9);
  game.phase = 'charging';
  game.power = 0.34;
  game.curlDir = 1;
  game.aim = { x: 652, y: 298 };
  game.previewPower = 0.34;
  game.note = 'END 4 · RED AT THE DESK · STONE 10 OF 16';

  placeRock(game, 'blue', 600, 262, { spin: 0.6 });
  placeRock(game, 'blue', 674, 232, { spin: 1.5 });
  placeRock(game, 'blue', 712, 302, { spin: 2.1 });
  placeRock(game, 'blue', 566, 326, { spin: 0.3 });
  placeRock(game, 'blue', 640, 340, { spin: 1.9 });
  placeRock(game, 'red', 642, 280, { spin: 0.1 });
  placeRock(game, 'red', 612, 318, { spin: 1.2 });
  placeRock(game, 'red', 684, 322, { spin: 2.4 });
  placeRock(game, 'red', 548, 264, { spin: 0.7 });

  game.story = {
    title: 'End 4 · Red at the desk',
    blurb: 'Red 3 — Blue 2. One end left, and the hammer belongs to Red.',
    story: 'Red holds the button with one stone, but Blue has three buried in the house. A swept control-weight draw can steal the count.',
  };
  game.desk = {
    title: 'Loading the weight…',
    copy: 'Release at the weight you want. A gentle draw settles on the button; heavy granite carries through the house.',
    weightHint: 'RELEASE TO DELIVER',
  };
}

function stageSweep(game) {
  cleanStage(game);
  baseMatch(game, 15);
  game.phase = 'sliding';
  game.launchedPower = 0.86;
  game.note = 'FINAL STONE · RED HOLDS THE HAMMER';
  game.callout = 'SWEEP! HARD!';

  placeRock(game, 'blue', 612, 262, { spin: 0.5 });
  placeRock(game, 'blue', 676, 238, { spin: 1.4 });
  placeRock(game, 'blue', 708, 304, { spin: 2.2 });
  placeRock(game, 'blue', 568, 324, { spin: 0.8 });
  placeRock(game, 'blue', 640, 346, { spin: 1.8 });
  placeRock(game, 'blue', 586, 244, { spin: 2.6 });
  placeRock(game, 'red', 650, 282, { spin: 0.2 });
  placeRock(game, 'red', 690, 324, { spin: 1.1 });
  placeRock(game, 'red', 604, 316, { spin: 2.0 });
  placeRock(game, 'red', 550, 274, { spin: 0.6 });
  placeRock(game, 'red', 664, 364, { spin: 1.6 });

  const running = placeRock(game, 'red', 678, 404, { moving: true, delivered: true, vx: -7, vy: -142, curlDir: 1, spin: 0.8 });
  game.currentStone = running;
  game.trail = bezierTrail([640, 642], [606, 556], [696, 480], [678, 404], 48, true);
  game.broomsVisible = true;
  game.broomAnchor = { x: running.x, y: running.y };
  game.broomEffort = 1.25;
  game.sweepActive = true;

  game.story = {
    title: 'End 4 · sweep it home',
    blurb: 'Red 3 — Blue 2. The last stone of the night is on its way.',
    story: 'Blue has two stones counting. Red needs this final stone to curl through the gap, carry the weight and steal the button.',
  };
  game.desk = {
    title: 'Sweep! Hard!',
    copy: 'Hold Space or the mouse — the brooms carry the stone farther and tighten the line as it enters the house.',
    weightHint: 'SWEEPING CARRIES FARTHER',
    weightName: 'CONTROL WEIGHT',
  };
  for (const side of [-1, 1]) {
    game.particles.burstIce(running.x + side * 25, running.y - 18, side * 0.6, -0.9, 22, 1.25, 96);
    game.particles.burstIce(running.x + side * 26, running.y + 2, side * 0.3, -0.4, 14, 1.2, 72);
  }
  game.particles.addFloater('HARD!', 716, 512, '#aef8e3', 26);
}

function stageFinal(game) {
  cleanStage(game);
  game.match = {
    end: 4,
    hammer: 'red',
    scores: { red: 5, blue: 3 },
    endScores: { red: [0, 3, 0, 2], blue: [1, 0, 1, 0] },
    hammers: ['blue', 'red', 'blue', 'red'],
    delivered: 16,
    winner: 'red',
  };
  game.pendingHammer = 'blue';
  game.phase = 'final';
  game.launchedPower = 0.66;
  game.note = 'FINAL · RED 5 — BLUE 3';

  const blue1 = placeRock(game, 'blue', 604, 260, { spin: 0.6 });
  placeRock(game, 'blue', 690, 236, { spin: 1.5 });
  placeRock(game, 'blue', 706, 312, { spin: 2.3 });
  placeRock(game, 'blue', 562, 318, { spin: 0.9 });
  placeRock(game, 'blue', 636, 348, { spin: 1.9 });
  placeRock(game, 'blue', 668, 462, { spin: 2.7 });
  const red1 = placeRock(game, 'red', 638, 276, { spin: 0.2 });
  const red2 = placeRock(game, 'red', 664, 288, { spin: 1.3 });
  placeRock(game, 'red', 596, 310, { spin: 2.4 });
  placeRock(game, 'red', 676, 346, { spin: 0.7 });
  placeRock(game, 'red', 620, 468, { spin: 1.7 });
  game.countingIds = [red1.id, red2.id];

  game.story = {
    title: 'Final card · the house has spoken',
    blurb: 'Red 5 — Blue 3. Four ends are in the book at Meridian Ice Palace.',
    story: 'Red scored twice on the final end, turning a one-point night into a clear cup. The counting stones wear gold rings.',
  };
  game.desk = {
    title: 'The final card',
    copy: 'Four ends are in the book. The house has spoken under the northern lights.',
    weightHint: 'FULL TIME',
    weightName: 'CHAMPION · RED',
  };
  game.particles.celebrate(165);
  game.particles.burstIce(640, 420, 0, -1, 12, 2.2, 55);
  game.hud.showOverlay({
    kind: 'final',
    kicker: 'END 4 COMPLETE · FINAL CARD',
    title: 'RED TAKES THE CUP',
    copy: 'Two on the final end. Red turns the hammer into the cup beneath the northern lights.',
    scoreHtml: '<div><small>RED · YOU</small><span class="os-red">5</span></div><span class="os-sep">—</span><div><small>BLUE · RIVAL</small><span class="os-blue">3</span></div>',
    note: 'RED SCORED 2 ON THE FINAL END · FOUR ENDS IN THE BOOK',
    action: 'PLAY THE NIGHT AGAIN',
    hint: 'ENTER / SPACE',
  });
}

export function applyStagedShot(game, name) {
  if (name === 'cover') stageCover(game);
  else if (name === 'aim') stageAim(game);
  else if (name === 'sweep') stageSweep(game);
  else if (name === 'final') stageFinal(game);
  else return false;
  game.frozen = true;
  game.demoTime = 8.2;
  return true;
}
