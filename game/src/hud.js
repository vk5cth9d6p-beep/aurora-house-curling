// DOM broadcast layer: scorebar, match desk, shot desk, cards and toasts.
import { MATCH, TEAMS } from './config.js';
import { throwOrder } from './rules.js';

export class Hud {
  constructor() {
    this.el = {};
    const ids = [
      'stage', 'bug-red', 'bug-blue', 'bug-end', 'bug-hammer', 'bug-note',
      'score-red', 'score-blue', 'score-row-red', 'score-row-blue',
      'match-title', 'match-blurb', 'match-end', 'match-hammer', 'match-deliveries',
      'red-e1', 'red-e2', 'red-e3', 'red-e4', 'red-total',
      'blue-e1', 'blue-e2', 'blue-e3', 'blue-e4', 'blue-total',
      'hammer-dots', 'story-text', 'shot-title', 'shot-copy',
      'curl-left', 'curl-right', 'weight-name', 'weight-fill', 'weight-needle',
      'weight-value', 'weight-hint', 'sweep-chip', 'sweep-title', 'sweep-hint',
      'stones-left', 'throw-counter', 'callout', 'toast', 'overlay',
      'overlay-kicker', 'overlay-title', 'overlay-copy', 'overlay-score',
      'overlay-note', 'overlay-action', 'overlay-hint', 'sound-button',
      'screen-reader-status',
    ];
    for (const id of ids) this.el[id] = document.getElementById(id);
    this.cache = new Map();
    this.toastTimer = 0;
    this.overlayState = null;
    this.soundLabel = null;
  }

  put(id, value) {
    if (this.cache.get(id) === value) return;
    this.cache.set(id, value);
    const node = this.el[id];
    if (node) node.textContent = value;
  }

  toggleClass(id, className, on) {
    const key = `class:${id}:${className}`;
    if (this.cache.get(key) === on) return;
    this.cache.set(key, on);
    this.el[id]?.classList.toggle(className, on);
  }

  update(game) {
    const e = this.el;
    e.stage.dataset.phase = game.phase;
    const match = game.match;

    this.put('score-red', String(match.scores.red));
    this.put('score-blue', String(match.scores.blue));
    this.put('bug-red', String(match.scores.red));
    this.put('bug-blue', String(match.scores.blue));
    this.put('red-total', String(match.scores.red));
    this.put('blue-total', String(match.scores.blue));
    this.put('match-end', `${match.end} / ${MATCH.ends}`);
    this.put('bug-end', `END ${match.end} / ${MATCH.ends}`);
    this.put('bug-hammer', `HAMMER · ${match.hammer.toUpperCase()}`);
    this.put('match-hammer', match.hammer.toUpperCase());
    this.put('match-deliveries', `${Math.min(16, match.delivered)} / 16`);
    this.put('bug-note', game.note ?? '');

    for (let index = 0; index < MATCH.ends; index += 1) {
      for (const team of ['red', 'blue']) {
        const value = match.endScores[team][index];
        const id = `${team}-e${index + 1}`;
        this.put(id, Number.isFinite(value) ? String(value) : '·');
        const isCurrent = index === match.end - 1 && game.phase !== 'final' && game.phase !== 'title';
        this.toggleClass(id, 'current', isCurrent);
        this.toggleClass(id, 'total', false);
      }
    }

    const redActive = game.turn === 'red' && !['final', 'endcard', 'title'].includes(game.phase);
    const blueActive = game.turn === 'blue' && !['final', 'endcard', 'title'].includes(game.phase);
    this.toggleClass('score-row-red', 'active', redActive);
    this.toggleClass('score-row-blue', 'active', blueActive);

    const dots = e['hammer-dots']?.children ?? [];
    for (let index = 0; index < dots.length; index += 1) {
      const holder = match.hammers?.[index] ?? null;
      const dot = dots[index];
      dot.classList.toggle('h-red', holder === 'red');
      dot.classList.toggle('h-blue', holder === 'blue');
      dot.classList.toggle('current', index === match.end - 1 && !['final', 'title'].includes(game.phase));
    }

    const story = game.story ?? {};
    this.put('match-title', story.title ?? 'A long night on Sheet A');
    this.put('match-blurb', story.blurb ?? '');
    this.put('story-text', story.story ?? '');
    const desk = game.desk ?? {};
    this.put('shot-title', desk.title ?? 'Red to deliver');
    this.put('shot-copy', desk.copy ?? '');
    this.put('shot-copy', desk.copy ?? '');

    this.toggleClass('curl-left', 'active', game.curlDir < 0);
    this.toggleClass('curl-right', 'active', game.curlDir > 0);

    const power = Math.max(0, Math.min(1, game.displayPower()));
    const percent = Math.round(power * 100);
    const weightName = power <= 0.001 ? 'SET WEIGHT' : (percent < 38 ? 'DRAW WEIGHT' : (percent < 68 ? 'CONTROL WEIGHT' : 'TAKE-OUT WEIGHT'));
    this.put('weight-name', desk.weightName ?? weightName);
    this.put('weight-value', `${percent}%`);
    this.put('weight-hint', desk.weightHint ?? (game.phase === 'charging' ? 'RELEASE TO DELIVER' : 'HOLD MOUSE OR SPACE'));
    const fillKey = `fill:${percent}`;
    if (this.cache.get('weightFill') !== fillKey) {
      this.cache.set('weightFill', fillKey);
      e['weight-fill'].style.width = `${percent}%`;
      e['weight-needle'].style.left = `calc(${percent}% - 1.5px)`;
    }

    this.toggleClass('sweep-chip', 'active', Boolean(game.sweepActive));
    this.put('sweep-title', game.sweepActive ? (game.broomEffort > 0.7 ? 'SWEEPING — HARD!' : 'SWEEPING — HOLD IT') : 'HOLD TO SWEEP');
    this.put('sweep-hint', game.phase === 'sliding' && game.turn === 'red' ? 'Carry it farther · hold the line' : 'Space or mouse while the stone runs');

    const order = throwOrder(match.hammer);
    const thrown = { red: 0, blue: 0 };
    for (let index = 0; index < Math.min(match.delivered, order.length); index += 1) thrown[order[index]] += 1;
    const currentTeam = TEAMS[game.turn] ?? TEAMS.red;
    const remaining = Math.max(0, MATCH.stonesPerTeam - thrown[currentTeam.key]);
    this.put('stones-left', `${currentTeam.label} ${remaining} LEFT`);
    const nextStoneNumber = Math.min(16, match.delivered + (['endcard', 'final', 'title', 'paused'].includes(game.phase) ? 0 : 1));
    this.put('throw-counter', `STONE ${Math.max(1, nextStoneNumber)} OF 16`);

    const callout = game.callout ?? '';
    this.put('callout', callout);
    this.toggleClass('callout', 'hidden', !callout);

    const sound = game.audio.muted ? 'SOUND OFF' : 'SOUND ON';
    if (this.soundLabel !== sound) {
      this.soundLabel = sound;
      e['sound-button'].innerHTML = `<span class="btn-dot"></span>${sound}`;
      e['sound-button'].classList.toggle('muted', game.audio.muted);
    }
  }

  showOverlay(info) {
    const e = this.el;
    this.overlayState = info;
    e.overlay.dataset.kind = info.kind ?? 'title';
    e.overlay.classList.remove('hidden');
    e['overlay-kicker'].textContent = info.kicker ?? '';
    e['overlay-title'].textContent = info.title ?? '';
    e['overlay-copy'].textContent = info.copy ?? '';
    e['overlay-score'].innerHTML = info.scoreHtml ?? '';
    e['overlay-note'].textContent = info.note ?? '';
    e['overlay-action'].textContent = info.action ?? 'CONTINUE';
    e['overlay-hint'].textContent = info.hint ?? 'ENTER / SPACE';
  }

  hideOverlay() {
    this.overlayState = null;
    this.el.overlay.classList.add('hidden');
  }

  showToast(text, milliseconds = 1800) {
    const node = this.el.toast;
    if (!node) return;
    node.textContent = text;
    node.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => node.classList.remove('show'), milliseconds);
  }

  announce(text) {
    if (this.el['screen-reader-status']) this.el['screen-reader-status'].textContent = text;
  }
}
