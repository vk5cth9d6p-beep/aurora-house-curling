// Curling house scoring, hammer arithmetic and delivery order.
import { MATCH, SHEET } from './config.js';

export function distanceToButton(stone, centerX = SHEET.cx, centerY = SHEET.houseY) {
  return Math.hypot(stone.x - centerX, stone.y - centerY);
}

export function stonesInHouse(stones, radius = SHEET.rings.outer) {
  return stones
    .filter((stone) => stone.inPlay && distanceToButton(stone) <= radius)
    .map((stone) => ({ ...stone, distance: distanceToButton(stone) }))
    .sort((a, b) => a.distance - b.distance);
}

export function scoreHouse(stones) {
  const inHouse = stonesInHouse(stones);
  const red = inHouse.filter((stone) => stone.team === 'red');
  const blue = inHouse.filter((stone) => stone.team === 'blue');
  if (!red.length && !blue.length) {
    return { red: 0, blue: 0, winner: null, points: 0, inHouse, redDistances: [], blueDistances: [] };
  }
  const nearestRed = red.length ? red[0].distance : Infinity;
  const nearestBlue = blue.length ? blue[0].distance : Infinity;
  const winner = nearestRed <= nearestBlue ? 'red' : 'blue';
  const otherBest = winner === 'red' ? nearestBlue : nearestRed;
  const counting = (winner === 'red' ? red : blue).filter((stone) => stone.distance < otherBest);
  return {
    red: winner === 'red' ? counting.length : 0,
    blue: winner === 'blue' ? counting.length : 0,
    winner,
    points: counting.length,
    inHouse,
    countingIds: counting.map((stone) => stone.id),
    redDistances: red.map((stone) => stone.distance),
    blueDistances: blue.map((stone) => stone.distance),
  };
}

export function nextHammer(currentHammer, redPoints, bluePoints) {
  if (redPoints > 0) return 'blue';
  if (bluePoints > 0) return 'red';
  return currentHammer;
}

export function teamForThrow(hammer, throwIndex) {
  const firstTeam = hammer === 'red' ? 'blue' : 'red';
  return throwIndex % 2 === 0 ? firstTeam : hammer;
}

export function throwOrder(hammer) {
  return Array.from({ length: MATCH.stonesPerTeam * 2 }, (_, index) => teamForThrow(hammer, index));
}

export function totalScores(redEnds, blueEnds) {
  const sum = (ends) => ends.reduce((total, value) => total + (Number.isFinite(value) ? value : 0), 0);
  return { red: sum(redEnds), blue: sum(blueEnds) };
}

export function countingStones(stones) {
  const scored = scoreHouse(stones);
  return scored.inHouse.filter((stone) => stone.team === scored.winner && stone.distance < (
    scored.winner === 'red' ? (scored.blueDistances[0] ?? Infinity) : (scored.redDistances[0] ?? Infinity)
  ));
}
