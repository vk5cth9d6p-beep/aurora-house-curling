// Aurora House — match state, physics loop, Rival turns and the staged screenshot scenes.
import { DESIGN, MATCH, PALETTE, PHYSICS, SHEET, TEAMS } from './config.js';
import {
  advanceWorld, anyStoneMoving, applyHogLine, deliverStone, resetStoneIds,
} from './physics.js';
import { nextHammer, scoreHouse, teamForThrow, throwOrder, totalScores } from './rules.js';
import { chooseAiShot } from './ai.js';
import { ParticleField } from './particles.js';
import { AuroraRenderer } from './renderer.js';
import { SoundKit } from './audio.js';
import { Hud } from './hud.js';
import { InputController } from './input.js';
import { applyStagedShot, hasStagedShot } from './shots.js';

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export class AuroraGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.audio = new SoundKit();
    this.particles = new ParticleField();
    this.hud = new Hud();
    this.renderer = new AuroraRenderer(canvas);
    this.clock = 0;
    this.frozen = false;
    this.demoTime = 8.2;
    this.phase = 'title';
    this.turn = 'red';
    this.stones = [];
    this.trail = [];
    this.match = this.freshMatch();
    this.curlDir = 1;
    this.power = 0;
    this.chargeDir = 1;
    this.previewPower = 0.34;
    this.launchedPower = 0;
    this.aim = { x: SHEET.cx, y: SHEET.houseY };
    this.currentStone = null;
    this.aiPlan = null;
    this.aiAimTimer = 0;
    this.aiSweep = false;
    this.turnDelay = 0;
    this.settleTimer = 0;
    this.sweepHeld = false;
    this.sweepActive = false;
    this.broomsVisible = false;
    this.broomAnchor = null;
    this.broomEffort = 1;
    this.sprayTick = 0;
    this.crackCooldown = 0;
    this.callout = '';
    this.note = '';
    this.countingIds = [];
    this.pendingHammer = 'blue';
    this.story = { title: 'A long night on Sheet A', blurb: '', story: '' };
    this.desk = { title: 'Red to deliver', copy: '', weightHint: 'HOLD MOUSE OR SPACE' };
    this.pausedFrom = null;
    this.guideReturn = null;
  }

  freshMatch() {
    return {
      end: 1,
      hammer: MATCH.openingHammer,
      scores: { red: 0, blue: 0 },
      endScores: { red: [null, null, null, null], blue: [null, null, null, null] },
      hammers: [MATCH.openingHammer, null, null, null],
      delivered: 0,
      winner: null,
    };
  }

  fitStage() {
    const scale = Math.min(window.innerWidth / DESIGN.width, window.innerHeight / DESIGN.height);
    document.documentElement.style.setProperty('--stage-scale', String(scale));
  }

  resetMatch(showTitle = true) {
    resetStoneIds(1);
    this.match = this.freshMatch();
    this.stones = [];
    this.trail = [];
    this.particles.clear();
    this.turn = teamForThrow(MATCH.openingHammer, 0);
    this.curlDir = 1;
    this.power = 0;
    this.chargeDir = 1;
    this.launchedPower = 0;
    this.aim = { x: SHEET.cx, y: SHEET.houseY };
    this.currentStone = null;
    this.aiPlan = null;
    this.aiAimTimer = 0;
    this.aiSweep = false;
    this.turnDelay = 0;
    this.settleTimer = 0;
    this.sweepHeld = false;
    this.sweepActive = false;
    this.broomsVisible = false;
    this.broomAnchor = null;
    this.callout = '';
    this.countingIds = [];
    this.pendingHammer = MATCH.openingHammer;
    this.frozen = false;
    this.guideReturn = null;
    this.pausedFrom = null;
    this.note = 'FIRST STONE OF THE NIGHT';
    if (showTitle) {
      this.phase = 'title';
      this.updateStory();
      this.updateDesk();
      this.hud.showOverlay(this.titleOverlay());
    } else {
      this.phase = 'aiming';
      this.updateStory();
      this.updateDesk();
      this.hud.hideOverlay();
      this.hud.announce('End 1 of 4. Blue holds the hammer. Red to deliver.');
    }
  }

  titleOverlay() {
    return {
      kind: 'title',
      kicker: 'MERIDIAN ICE PALACE · SHEET A',
      title: 'Aurora House',
      copy: 'A top-down curling duel of weight, curl and nerve beneath the northern lights. Four ends, eight stones each, one glowing house.',
      scoreHtml: '',
      note: 'Read the ice · pick your hand · sweep the line home',
      action: 'TAKE TO THE ICE',
      hint: 'ENTER / SPACE',
    };
  }

  startMatch() {
    this.audio.unlock();
    this.phase = 'aiming';
    this.turn = teamForThrow(this.match.hammer, 0);
    this.power = 0;
    this.chargeDir = 1;
    this.note = 'FIRST STONE OF THE NIGHT';
    this.hud.hideOverlay();
    this.updateStory();
    this.updateDesk();
    this.hud.announce('End 1 of 4. Red to deliver.');
  }

  setAimFromPoint(x, y) {
    if ((this.phase !== 'aiming' && this.phase !== 'charging') || this.turn !== 'red') return;
    this.aim.x = clamp(x, SHEET.left + 38, SHEET.right - 38);
    this.aim.y = clamp(y, SHEET.houseY - 108, SHEET.hogLineY + 26);
  }

  nudgeAim(dx) {
    if ((this.phase !== 'aiming' && this.phase !== 'charging') || this.turn !== 'red') return;
    this.aim.x = clamp(this.aim.x + dx, SHEET.left + 38, SHEET.right - 38);
  }

  setCurl(direction) {
    if (this.phase !== 'aiming' && this.phase !== 'charging') return;
    this.curlDir = direction < 0 ? -1 : 1;
    this.audio.tone(direction < 0 ? 520 : 640, 0.06, { type: 'sine', gain: 0.05 });
    this.updateDesk();
  }

  getAimShot(powerOverride) {
    const angle = Math.atan2(this.aim.y - SHEET.releaseY, this.aim.x - SHEET.cx);
    const power = powerOverride ?? (this.phase === 'charging' ? this.power : this.previewPower);
    return { angle, power, curlDir: this.curlDir, sweep: false, team: 'red' };
  }

  startCharge() {
    if (this.phase !== 'aiming' || this.turn !== 'red') return;
    this.audio.unlock();
    this.phase = 'charging';
    this.power = 0;
    this.chargeDir = 1;
    this.sweepHeld = false;
    this.updateStory();
    this.updateDesk();
    this.hud.announce('Loading weight. Release to deliver.');
  }

  releaseCharge() {
    if (this.phase !== 'charging') return;
    const shot = this.getAimShot(clamp(this.power, PHYSICS.minPower, 1));
    this.launchShot(shot);
  }

  launchShot(shot) {
    const team = shot.team ?? this.turn;
    const stone = deliverStone(this.stones, shot, team);
    this.currentStone = stone;
    this.launchedPower = shot.power;
    this.phase = 'sliding';
    this.power = 0;
    this.sweepHeld = false;
    this.sweepActive = false;
    this.aiSweep = Boolean(shot.sweep);
    this.trail = [{ x: stone.x, y: stone.y, sweep: false }];
    this.broomsVisible = false;
    this.broomAnchor = null;
    this.broomEffort = 1;
    this.settleTimer = 0;
    this.sprayTick = 0;
    this.crackCooldown = 0;
    this.callout = '';
    this.note = `${TEAMS[team].label} DELIVERS · ${Math.round(shot.power * 100)}% WEIGHT`;
    this.audio.playRelease(shot.power);
    this.updateStory();
    this.updateDesk();
    this.hud.announce(`${TEAMS[team].full} delivers.`);
  }

  beginAiTurn() {
    this.turn = 'blue';
    this.phase = 'ai_aiming';
    this.aiPlan = chooseAiShot(this.stones.filter((stone) => stone.inPlay), { team: 'blue' });
    this.aiAimTimer = 0.95;
    this.aim = { x: this.aiPlan.targetX, y: this.aiPlan.targetY };
    this.note = `BLUE CALLS A ${this.aiPlan.label}`;
    this.updateStory();
    this.updateDesk();
    this.hud.announce(`Blue calls a ${this.aiPlan.label.toLowerCase()}.`);
  }

  setSweepHeld(held) {
    if (this.phase === 'sliding' && this.turn === 'red') this.sweepHeld = held;
  }

  updateSliding(dt) {
    const stone = this.currentStone;
    if (!stone) {
      this.finishSlide();
      return;
    }
    const wantsSweep = stone.team === 'red' ? this.sweepHeld : this.aiSweep;
    this.sweepActive = Boolean(wantsSweep && stone.inPlay && stone.moving);
    const speed = Math.hypot(stone.vx, stone.vy);
    this.broomEffort = this.sweepActive ? clamp(0.72 + speed / 500, 0.72, 1.25) : 1;
    this.broomsVisible = this.sweepActive;
    this.broomAnchor = this.sweepActive ? { x: stone.x, y: stone.y } : null;
    this.audio.setSweep(this.sweepActive, Math.min(1, this.broomEffort));

    const step = Math.min(dt, 0.045);
    const { collisions, removed } = advanceWorld(this.stones, step, stone, this.sweepActive);
    for (const event of collisions) {
      this.particles.burstCollision(event.x, event.y, event.nx, event.ny, event.impact);
      this.audio.playCollision(event.impact);
      if (event.impact > 105 && this.crackCooldown <= 0) {
        this.particles.addFloater(event.impact > 180 ? 'CRACK!' : 'TAKE-OUT!', event.x, event.y - 28, PALETTE.goldBright, 25);
        this.crackCooldown = 0.6;
      }
    }
    this.crackCooldown = Math.max(0, this.crackCooldown - step);
    for (const gone of removed) {
      if (gone === stone) {
        this.audio.playHogCall();
        this.hud.showToast(gone.hogged ? 'Hog line — stone removed' : 'Out of play');
      }
    }

    if (stone.inPlay) {
      const last = this.trail[this.trail.length - 1];
      if (!last || Math.hypot(stone.x - last.x, stone.y - last.y) > 1.3) {
        this.trail.push({ x: stone.x, y: stone.y, sweep: this.sweepActive });
        if (this.trail.length > 260) this.trail.shift();
      } else if (this.sweepActive && !last.sweep) {
        last.sweep = true;
      }
      if (this.sweepActive) {
        this.sprayTick += step;
        if (this.sprayTick > 0.032) {
          this.sprayTick = 0;
          const dx = stone.vx / Math.max(1, speed);
          const dy = stone.vy / Math.max(1, speed);
          for (const side of [-1, 1]) {
            this.particles.burstIce(stone.x + side * 25, stone.y - 17, side * 0.5 + dx, dy - 0.25, 2, 1.0, 74);
          }
        }
      }
    }

    if (!anyStoneMoving(this.stones)) {
      this.settleTimer += step;
      if (this.settleTimer >= 0.3) this.finishSlide();
    } else {
      this.settleTimer = 0;
    }
  }

  finishSlide() {
    const stone = this.currentStone;
    const hogged = applyHogLine(this.stones);
    if (hogged.length) {
      this.audio.playHogCall();
      if (stone?.hogged) this.hud.showToast('Hog line — stone did not fully cross');
      else if (!stone?.out) this.hud.showToast('A stone was hogged out');
    }
    this.stones = this.stones.filter((rock) => rock.inPlay);
    this.match.delivered = Math.min(16, this.match.delivered + 1);
    this.currentStone = null;
    this.broomsVisible = false;
    this.broomAnchor = null;
    this.sweepActive = false;
    this.sweepHeld = false;
    this.aiSweep = false;
    this.aiPlan = null;
    this.power = 0;
    this.audio.setSweep(false);

    if (this.match.delivered >= MATCH.stonesPerTeam * 2) {
      this.completeEnd();
      return;
    }
    this.turn = teamForThrow(this.match.hammer, this.match.delivered);
    if (this.turn === 'red') {
      this.phase = 'aiming';
      this.note = `RED TO DELIVER · STONE ${this.match.delivered + 1} OF 16`;
      this.hud.announce('Red to deliver.');
    } else {
      this.phase = 'waiting';
      this.turnDelay = 0.55;
      this.note = 'BLUE IS READING THE ICE';
      this.hud.announce('Blue is reading the ice.');
    }
    this.updateStory();
    this.updateDesk();
  }

  completeEnd() {
    const scored = scoreHouse(this.stones);
    const index = this.match.end - 1;
    this.match.endScores.red[index] = scored.red;
    this.match.endScores.blue[index] = scored.blue;
    this.match.scores = totalScores(this.match.endScores.red, this.match.endScores.blue);
    this.countingIds = scored.countingIds ?? [];
    this.pendingHammer = nextHammer(this.match.hammer, scored.red, scored.blue);
    this.note = 'END COMPLETE';
    this.callout = '';

    if (this.match.end >= MATCH.ends) {
      this.phase = 'final';
      const { red, blue } = this.match.scores;
      this.match.winner = red > blue ? 'red' : (blue > red ? 'blue' : 'draw');
      this.particles.celebrate(170);
      this.audio.playChime('win');
      this.updateStory();
      this.updateDesk();
      this.hud.showOverlay(this.finalOverlay(scored));
      this.hud.announce(`Final: Red ${red}, Blue ${blue}. ${this.match.winner === 'draw' ? 'A draw.' : `${TEAMS[this.match.winner].full} takes the cup.`}`);
      return;
    }

    this.phase = 'endcard';
    this.audio.playChime('end');
    this.updateStory();
    this.updateDesk();
    this.hud.showOverlay(this.endOverlay(scored));
    this.hud.announce(scored.winner ? `${TEAMS[scored.winner].full} scores ${scored.points}.` : 'Blank end.');
  }

  endOverlay(scored) {
    const total = this.match.scores;
    const scorer = scored.winner ? TEAMS[scored.winner] : null;
    const title = scorer ? `${scorer.label} SCORES ${scored.points}` : 'BLANK END';
    const copy = scorer
      ? `${scored.points} counting ${scored.points === 1 ? 'stone sits' : 'stones sit'} closer to the button than the Rival's best.`
      : 'Neither side has a stone counting. The hammer stays put.';
    const note = this.pendingHammer === this.match.hammer
      ? `HAMMER STAYS WITH ${this.pendingHammer.toUpperCase()}`
      : `HAMMER MOVES TO ${this.pendingHammer.toUpperCase()}`;
    return {
      kind: 'end',
      kicker: `END ${this.match.end} COMPLETE · ${this.match.hammer.toUpperCase()} HAD HAMMER`,
      title,
      copy,
      scoreHtml: `<div><small>RED · YOU</small><span class="os-red">${total.red}</span></div><span class="os-sep">—</span><div><small>BLUE · RIVAL</small><span class="os-blue">${total.blue}</span></div>`,
      note,
      action: `START END ${this.match.end + 1}`,
      hint: 'ENTER / SPACE',
    };
  }

  finalOverlay(scored) {
    const { red, blue, winner } = this.match;
    const title = winner === 'red' ? 'RED TAKES THE CUP' : (winner === 'blue' ? 'BLUE TAKES THE CUP' : 'THE HOUSE KEEPS ITS SECRET');
    const copy = winner === 'red'
      ? 'Four ends beneath the northern lights, and the last stone has spoken. Meridian Ice Palace rises for Red.'
      : (winner === 'blue'
        ? 'The Rival read the sheet to the final stone and took the long night home.'
        : 'Four ends cannot separate Red and Blue. The cup stays behind the glass tonight.');
    const lastEnd = scored.winner ? `${TEAMS[scored.winner].label} SCORED ${scored.points} ON THE FINAL END` : 'THE FINAL END WAS BLANK';
    return {
      kind: 'final',
      kicker: 'END 4 COMPLETE · FINAL CARD',
      title,
      copy,
      scoreHtml: `<div><small>RED · YOU</small><span class="os-red">${red}</span></div><span class="os-sep">—</span><div><small>BLUE · RIVAL</small><span class="os-blue">${blue}</span></div>`,
      note: `${lastEnd} · FOUR ENDS IN THE BOOK`,
      action: 'PLAY THE NIGHT AGAIN',
      hint: 'ENTER / SPACE',
    };
  }

  nextEnd() {
    if (this.phase !== 'endcard') return;
    this.match.end += 1;
    this.match.hammer = this.pendingHammer;
    this.match.hammers[this.match.end - 1] = this.match.hammer;
    this.match.delivered = 0;
    this.stones = [];
    this.trail = [];
    this.countingIds = [];
    this.currentStone = null;
    this.particles.clear();
    this.power = 0;
    this.chargeDir = 1;
    this.launchedPower = 0;
    this.turn = teamForThrow(this.match.hammer, 0);
    this.curlDir = 1;
    this.aim = { x: SHEET.cx, y: SHEET.houseY };
    this.phase = 'aiming';
    this.note = `END ${this.match.end} · ${this.match.hammer.toUpperCase()} HOLDS THE HAMMER`;
    this.hud.hideOverlay();
    this.updateStory();
    this.updateDesk();
    this.hud.announce(`End ${this.match.end} of 4. ${TEAMS[this.turn].full} to deliver.`);
  }

  primaryAction() {
    switch (this.phase) {
      case 'title': this.startMatch(); break;
      case 'endcard': this.nextEnd(); break;
      case 'final': this.resetMatch(false); this.audio.playChime('end'); break;
      case 'paused': this.togglePause(); break;
      case 'guide': this.closeGuide(); break;
      default: break;
    }
  }

  closeOverlayByKey() {
    if (this.phase === 'paused' || this.phase === 'guide') this.primaryAction();
  }

  togglePause() {
    if (this.phase === 'paused') {
      this.phase = this.pausedFrom ?? 'aiming';
      this.pausedFrom = null;
      this.hud.hideOverlay();
      this.updateStory();
      this.updateDesk();
      return;
    }
    if (!['aiming', 'charging', 'waiting', 'ai_aiming', 'sliding'].includes(this.phase)) return;
    this.pausedFrom = this.phase;
    this.phase = 'paused';
    this.sweepHeld = false;
    this.sweepActive = false;
    this.broomsVisible = false;
    this.audio.setSweep(false);
    this.updateStory();
    this.updateDesk();
    this.hud.showOverlay({
      kind: 'pause',
      kicker: 'THE ICE WAITS',
      title: 'Paused',
      copy: 'Take a breath. The house will still be glowing when you return.',
      scoreHtml: '',
      note: 'P or Esc returns to the sheet',
      action: 'BACK TO THE SHEET',
      hint: 'P / ESC',
    });
  }

  openGuide() {
    if (this.phase === 'guide') return;
    this.guideReturn = { phase: this.phase, overlay: this.hud.overlayState };
    if (this.phase === 'sliding') {
      this.sweepHeld = false;
      this.sweepActive = false;
      this.audio.setSweep(false);
    }
    this.phase = 'guide';
    this.updateStory();
    this.updateDesk();
    const guideHtml = '<div class="guide-grid">'
      + '<div><strong>AIM</strong>Move the mouse across the sheet. The dotted line shows where this curl and weight finish.</div>'
      + '<div><strong>WEIGHT</strong>Hold mouse or Space, then release. About 34% settles on the button; 100% is take-out weight.</div>'
      + '<div><strong>CURL</strong>Q / E picks the hand. Stones bite more as they slow, so draw weight bends farther.</div>'
      + '<div><strong>SWEEP</strong>Hold Space or the mouse while your stone runs. Sweeping adds carry and holds the curl.</div>'
      + '<div><strong>SCORING</strong>Only the team closest to the button counts, one point per counting stone. The scorer gives up the hammer.</div>'
      + '<div><strong>THE RIVAL</strong>Blue reads the sheet and tries draws, guards and take-outs on the same physics engine.</div>'
      + '</div>';
    this.hud.showOverlay({
      kind: 'guide', kicker: 'ICE BOOK', title: 'How to skip a stone',
      copy: 'Everything in Aurora House runs on weight and line. Read the house, choose your hand, then trust the sweep.',
      scoreHtml: guideHtml, note: '', action: 'BACK TO THE SHEET', hint: 'ESC / P',
    });
  }

  closeGuide() {
    if (this.phase !== 'guide') return;
    const back = this.guideReturn ?? { phase: 'title', overlay: this.titleOverlay() };
    this.guideReturn = null;
    this.phase = back.phase;
    if (back.overlay && ['title', 'end', 'final', 'paused'].includes(back.overlay.kind)) this.hud.showOverlay(back.overlay);
    else this.hud.hideOverlay();
    this.updateStory();
    this.updateDesk();
  }

  restartMatch() {
    this.audio.unlock();
    this.resetMatch(false);
    this.note = 'A FRESH SHEET · FIRST STONE';
    this.updateStory();
    this.updateDesk();
    this.audio.playChime('end');
    this.hud.announce('New match. End 1 of 4. Red to deliver.');
  }

  toggleSound() {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.hud.showToast(muted ? 'Sound muted' : 'Sound on');
  }

  displayPower() {
    if (this.phase === 'charging') return this.power;
    if (['sliding', 'endcard', 'final'].includes(this.phase)) return this.launchedPower;
    if (this.phase === 'paused') return this.pausedFrom === 'charging' ? this.power : (this.launchedPower || 0);
    return 0;
  }

  updateStory() {
    const m = this.match;
    const house = scoreHouse(this.stones);
    let title = 'A long night on Sheet A';
    let blurb = 'Four ends, eight stones each, one glowing house. The team throwing last holds the hammer.';
    let story = 'Red and Blue trade granite under the northern lights. Sweep hard, aim true.';
    if (this.phase === 'title') {
      // keep the opening lines
    } else if (this.phase === 'final') {
      title = 'Final card · the house has spoken';
      blurb = `Red ${m.scores.red} — Blue ${m.scores.blue}. Four ends are in the book at Meridian Ice Palace.`;
      story = m.winner === 'red'
        ? 'The cup stays on the red side of Sheet A. Every sweep, draw and take-out came down to this card.'
        : (m.winner === 'blue' ? 'The Rival read the ice to the last stone. Blue takes the long night home.' : 'Four ends could not split Red and Blue. The cup waits for another night.');
    } else if (this.phase === 'endcard') {
      title = `End ${m.end} in the books`;
      blurb = `The house has been counted. Red ${m.scores.red}, Blue ${m.scores.blue}.`;
      story = `End ${m.end} is complete. The counting stones wear gold rings, and the hammer ${this.pendingHammer === m.hammer ? 'stays put' : 'changes hands'}.`;
    } else if (m.delivered === 0) {
      title = `End ${m.end} · a clean house`;
      blurb = `The sheet is swept clean. ${m.hammer === 'red' ? 'Red' : 'Blue'} throws last and carries the hammer.`;
      story = `End ${m.end} begins at the hack. ${this.turn === 'red' ? 'You have the first stone' : 'Blue has the first stone'} — build the house and protect the button.`;
    } else if (this.turn === 'red') {
      title = `End ${m.end} · Red at the desk`;
      blurb = `${m.delivered} stones thrown. ${m.hammer === 'red' ? 'Red holds the hammer.' : 'Blue holds the hammer.'}`;
      if (house.winner === 'red') story = `Red currently counts ${house.points} with ${house.inHouse.length} stones in the house. Keep the button and guard the line.`;
      else if (house.winner === 'blue') story = `Blue counts ${house.points} right now. A weighty take-out or a quiet draw can turn the end around.`;
      else story = 'The house is empty. Draw the button, set a guard, or send a take-out through the rings.';
    } else {
      title = `End ${m.end} · the Rival ponders`;
      blurb = `${m.delivered} stones thrown. Blue is reading the ice before its delivery.`;
      story = house.winner === 'blue'
        ? `Blue has ${house.points} counting and wants to protect the house. Red will need a reply.`
        : (house.winner === 'red' ? `Red has ${house.points} counting. Blue is looking for a draw or a take-out to answer.` : 'Blue is searching for the first advantage of the end.');
    }
    this.story = { title, blurb, story };
  }

  updateDesk() {
    const team = TEAMS[this.turn] ?? TEAMS.red;
    let title = `${team.full} to deliver`;
    let copy = 'Move the mouse to pick a line. Q / E chooses the curling hand; hold and release to load weight.';
    let weightHint = 'HOLD MOUSE OR SPACE';
    if (this.phase === 'title') {
      title = 'The long night begins';
      copy = 'Take to the ice when ready. Every stone has its own weight, curl and line.';
      weightHint = 'STAND BY';
    } else if (this.phase === 'charging') {
      title = 'Loading the weight…';
      copy = 'Release at the weight you want. A gentle draw settles on the button; heavy granite carries through the house.';
      weightHint = 'RELEASE TO DELIVER';
    } else if (this.phase === 'sliding' && this.turn === 'red') {
      title = 'Red stone in flight';
      copy = 'Hold Space or the mouse to sweep. The brooms carry the stone farther and hold its line through the curl.';
      weightHint = 'SWEEPING CARRIES FARTHER';
    } else if (this.phase === 'waiting') {
      title = 'Blue is reading the ice';
      copy = 'The Rival rehearses its candidates on this same sheet before it chooses a shot.';
      weightHint = 'STAND BY';
    } else if (this.phase === 'ai_aiming' && this.aiPlan) {
      title = `Blue calls a ${this.aiPlan.label.toLowerCase()}`;
      copy = 'Watch the dotted line: the Rival has chosen its hand, curl and weight.';
      weightHint = 'STAND BY';
    } else if (this.phase === 'sliding') {
      title = 'Blue stone in flight';
      copy = this.sweepActive ? 'The Rival is sweeping hard — the stone will carry farther and straighten.' : 'The stone is running. Read its line and weight for your reply.';
      weightHint = 'READ THE LINE';
    } else if (this.phase === 'endcard') {
      title = 'End complete';
      copy = 'Counting stones wear gold rings. The hammer moves to the team that conceded, or stays after a blank end.';
      weightHint = 'TALLY COMPLETE';
    } else if (this.phase === 'final') {
      title = 'The final card';
      copy = 'Four ends are in the book. The house has spoken under the northern lights.';
      weightHint = 'FULL TIME';
    } else if (this.phase === 'paused') {
      title = 'Paused';
      copy = 'The ice waits. Press P or Esc to return to the sheet.';
      weightHint = 'PAUSED';
    } else if (this.phase === 'guide') {
      title = 'Ice book';
      copy = 'Read the house, pick your curl, load the right weight and sweep the line home.';
      weightHint = 'GUIDE';
    }
    this.desk = { title, copy, weightHint };
  }

  update(dt) {
    if (this.frozen) return;
    this.clock += dt;
    this.particles.update(dt);
    if (this.phase === 'charging') {
      this.power += (this.chargeDir * dt) / PHYSICS.chargeSeconds;
      if (this.power >= 1) {
        this.power = 1;
        this.chargeDir = -1;
      } else if (this.power <= PHYSICS.minPower) {
        this.power = PHYSICS.minPower;
        this.chargeDir = 1;
      }
    } else if (this.phase === 'waiting') {
      this.turnDelay -= dt;
      if (this.turnDelay <= 0) this.beginAiTurn();
    } else if (this.phase === 'ai_aiming') {
      this.aiAimTimer -= dt;
      if (this.aiAimTimer <= 0 && this.aiPlan) {
        const plan = this.aiPlan;
        this.launchShot({ angle: plan.angle, power: plan.power, curlDir: plan.curlDir, sweep: plan.sweep, team: 'blue' });
      }
    } else if (this.phase === 'sliding') {
      this.updateSliding(dt);
    }
  }
}

function boot() {
  const canvas = document.getElementById('rink-canvas');
  const game = new AuroraGame(canvas);
  const input = new InputController(game, canvas);
  window.__auroraHouse = { game, renderer: game.renderer, hud: game.hud, audio: game.audio, input };
  game.fitStage();
  window.addEventListener('resize', () => game.fitStage());

  const shot = new URLSearchParams(window.location.search).get('shot');
  if (shot && hasStagedShot(shot)) {
    applyStagedShot(game, shot);
  } else {
    game.resetMatch(true);
  }

  let previous = performance.now();
  function frame(now) {
    const dt = Math.min(0.045, Math.max(0, (now - previous) / 1000));
    previous = now;
    game.update(dt);
    const time = game.frozen ? game.demoTime : now / 1000;
    game.renderer.draw(game, time);
    game.hud.update(game);
    document.documentElement.dataset.ready = '1';
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') boot();
