// Ice spray, collision dust, broadcast call-outs and confetti.
import { DESIGN, PALETTE, SHEET } from './config.js';

const rand = (low, high) => low + Math.random() * (high - low);

export class ParticleField {
  constructor() {
    this.particles = [];
    this.floaters = [];
    this.confetti = [];
  }

  burstIce(x, y, dx, dy, count = 14, spread = 1.25, speed = 96) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.atan2(dy, dx) + rand(-spread, spread);
      const pace = rand(speed * 0.25, speed);
      const life = rand(0.34, 0.82);
      this.particles.push({
        kind: i % 4 === 0 ? 'shard' : 'droplet',
        x: x + rand(-5, 5),
        y: y + rand(-5, 5),
        vx: Math.cos(angle) * pace,
        vy: Math.sin(angle) * pace,
        life,
        maxLife: life,
        size: rand(1.2, 3.4),
        color: i % 5 === 0 ? '#ffffff' : (i % 3 === 0 ? '#bff8ff' : '#86e3f5'),
      });
    }
  }

  burstCollision(x, y, nx, ny, impact) {
    const count = Math.min(28, 6 + Math.floor(impact / 16));
    for (let i = 0; i < count; i += 1) {
      const angle = Math.atan2(ny, nx) + rand(-1.4, 1.4);
      const pace = rand(18, Math.min(190, 34 + impact * 0.55));
      const life = rand(0.3, 0.72);
      this.particles.push({
        kind: i % 3 === 0 ? 'dust' : 'shard',
        x,
        y,
        vx: Math.cos(angle) * pace,
        vy: Math.sin(angle) * pace - 8,
        life,
        maxLife: life,
        size: rand(1.8, 4.8),
        color: i % 3 === 0 ? '#e6f4f8' : (i % 2 ? '#f8e4b8' : '#b9cbd4'),
      });
    }
  }

  addFloater(text, x, y, color = PALETTE.goldBright, size = 38) {
    this.floaters.push({ text, x, y, color, size, life: 1.15, maxLife: 1.15 });
  }

  celebrate(count = 150) {
    const colors = [PALETTE.gold, PALETTE.goldBright, PALETTE.red, PALETTE.blue, PALETTE.auroraGreen, '#ffffff', PALETTE.auroraViolet];
    for (let i = 0; i < count; i += 1) {
      this.confetti.push({
        x: rand(50, DESIGN.width - 50),
        y: rand(-30, 520),
        vx: rand(-24, 24),
        vy: rand(34, 92),
        rot: rand(0, Math.PI * 2),
        vr: rand(-3.2, 3.2),
        w: rand(5, 11),
        h: rand(3, 7),
        sway: rand(0, Math.PI * 2),
        color: colors[i % colors.length],
        life: rand(4, 7),
        maxLife: 7,
      });
    }
  }

  clear() {
    this.particles.length = 0;
    this.floaters.length = 0;
    this.confetti.length = 0;
  }

  update(dt) {
    for (const particle of this.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      if (particle.kind === 'dust') {
        particle.vx *= 0.96;
        particle.vy *= 0.96;
        particle.size += dt * 5;
      } else {
        particle.vy += 32 * dt;
      }
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);

    for (const floater of this.floaters) {
      floater.life -= dt;
      floater.y -= dt * 26;
    }
    this.floaters = this.floaters.filter((floater) => floater.life > 0);

    for (const bit of this.confetti) {
      bit.life -= dt;
      bit.x += (bit.vx + Math.sin(bit.sway + bit.rot) * 28) * dt;
      bit.y += bit.vy * dt;
      bit.rot += bit.vr * dt;
    }
    this.confetti = this.confetti.filter((bit) => bit.life > 0 && bit.y < DESIGN.height + 30);
  }

  drawSnow(ctx, time) {
    ctx.save();
    for (let i = 0; i < 38; i += 1) {
      const seed = i * 97.31;
      const x = ((seed * 13.7 + time * (5 + (i % 4) * 2.2)) % (DESIGN.width + 60)) - 30;
      const y = ((seed * 7.9 + time * (7 + (i % 5) * 2.6)) % (DESIGN.height + 40)) - 20;
      const radius = 0.8 + (i % 3) * 0.5;
      ctx.globalAlpha = 0.1 + (i % 5) * 0.035;
      ctx.fillStyle = i % 4 === 0 ? PALETTE.goldBright : '#c9efff';
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  draw(ctx) {
    ctx.save();
    for (const particle of this.particles) {
      const alpha = Math.max(0, particle.life / particle.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      if (particle.kind === 'shard') {
        ctx.save();
        ctx.translate(particle.x, particle.y);
        ctx.rotate(particle.x * 0.04 + particle.y * 0.03);
        ctx.fillRect(-particle.size, -particle.size * 0.45, particle.size * 2, particle.size * 0.9);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size * (particle.kind === 'droplet' ? 0.9 : 1), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const floater of this.floaters) {
      const t = floater.life / floater.maxLife;
      const punch = 1 + (1 - t) * 0.12;
      ctx.globalAlpha = Math.min(1, t * 2.2);
      ctx.font = `900 ${Math.round(floater.size * punch)}px "Trebuchet MS", "Segoe UI", sans-serif`;
      ctx.lineJoin = 'round';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(4, 16, 28, 0.78)';
      ctx.strokeText(floater.text, floater.x, floater.y);
      ctx.fillStyle = floater.color;
      ctx.fillText(floater.text, floater.x, floater.y);
    }
    ctx.restore();

    ctx.save();
    for (const bit of this.confetti) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, bit.life);
      ctx.translate(bit.x, bit.y);
      ctx.rotate(bit.rot);
      ctx.fillStyle = bit.color;
      ctx.fillRect(-bit.w / 2, -bit.h / 2, bit.w, bit.h * (0.55 + 0.45 * Math.abs(Math.sin(bit.rot * 1.3))));
      ctx.restore();
    }
    ctx.restore();
  }
}
