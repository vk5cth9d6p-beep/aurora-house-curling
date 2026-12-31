// Mouse, keyboard and button bindings for Aurora House.
import { DESIGN } from './config.js';

export class InputController {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;
    this.mouseHeld = false;
    this.stage = document.getElementById('stage');
    this.bind();
  }

  toStage(event) {
    const rect = this.stage.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * DESIGN.width,
      y: ((event.clientY - rect.top) / rect.height) * DESIGN.height,
    };
  }

  bind() {
    const canvas = this.canvas;
    const overlayAction = document.getElementById('overlay-action');
    const overlay = document.getElementById('overlay');

    canvas.addEventListener('pointermove', (event) => {
      const point = this.toStage(event);
      this.game.setAimFromPoint(point.x, point.y);
    });
    canvas.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      canvas.setPointerCapture?.(event.pointerId);
      if (this.game.phase === 'aiming' && this.game.turn === 'red') {
        this.mouseHeld = true;
        this.game.startCharge();
      } else if (this.game.phase === 'charging' && this.game.turn === 'red') {
        this.mouseHeld = true;
      } else if (this.game.phase === 'sliding' && this.game.turn === 'red') {
        this.mouseHeld = true;
        this.game.setSweepHeld(true);
      }
    });
    const releaseMouse = () => {
      if (!this.mouseHeld) return;
      this.mouseHeld = false;
      if (this.game.phase === 'charging') this.game.releaseCharge();
      if (this.game.phase === 'sliding') this.game.setSweepHeld(false);
    };
    window.addEventListener('pointerup', releaseMouse);
    window.addEventListener('pointercancel', releaseMouse);
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());

    window.addEventListener('keydown', (event) => {
      const code = event.code;
      const overlayOpen = overlay && !overlay.classList.contains('hidden');
      if (overlayOpen) {
        if (code === 'Enter' || code === 'Space') {
          event.preventDefault();
          this.game.primaryAction();
        } else if (code === 'Escape' || code === 'KeyP') {
          event.preventDefault();
          this.game.closeOverlayByKey();
        }
        return;
      }
      if (code === 'Space') {
        event.preventDefault();
        if (event.repeat) return;
        if (this.game.phase === 'aiming' && this.game.turn === 'red') this.game.startCharge();
        else if (this.game.phase === 'sliding' && this.game.turn === 'red') this.game.setSweepHeld(true);
      } else if (code === 'KeyQ') {
        this.game.setCurl(-1);
      } else if (code === 'KeyE') {
        this.game.setCurl(1);
      } else if (code === 'ArrowLeft' || code === 'KeyA') {
        event.preventDefault();
        this.game.nudgeAim(-6);
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        event.preventDefault();
        this.game.nudgeAim(6);
      } else if (code === 'KeyP' || code === 'Escape') {
        event.preventDefault();
        this.game.togglePause();
      } else if (code === 'KeyM') {
        this.game.toggleSound();
      } else if (code === 'Enter') {
        this.game.primaryAction();
      }
    });

    window.addEventListener('keyup', (event) => {
      if (event.code !== 'Space') return;
      event.preventDefault();
      if (this.game.phase === 'charging') this.game.releaseCharge();
      if (this.game.phase === 'sliding') this.game.setSweepHeld(false);
    });

    overlayAction?.addEventListener('click', () => this.game.primaryAction());
    document.getElementById('curl-left')?.addEventListener('click', () => this.game.setCurl(-1));
    document.getElementById('curl-right')?.addEventListener('click', () => this.game.setCurl(1));
    document.getElementById('sound-button')?.addEventListener('click', () => this.game.toggleSound());
    document.getElementById('help-button')?.addEventListener('click', () => this.game.openGuide());
    document.getElementById('restart-button')?.addEventListener('click', () => this.game.restartMatch());
    window.addEventListener('blur', () => {
      this.mouseHeld = false;
      if (this.game.phase === 'sliding') this.game.setSweepHeld(false);
    });
  }
}
