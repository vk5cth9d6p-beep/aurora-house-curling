// Aurora House's overhead broadcast view: glass-domed arena, pebbled ice, rings, stones and brooms.
import { DESIGN, PALETTE, SHEET, TEAMS } from './config.js';
import { previewDelivery } from './physics.js';

const TAU = Math.PI * 2;

function seeded(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rounded(ctx, x, y, width, height, radii) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radii);
}

export class AuroraRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.flecks = [];
    this.scratches = [];
    this.arenaDust = [];
    const random = seeded(20261231);
    for (let i = 0; i < 110; i += 1) {
      this.flecks.push({
        x: SHEET.left + 16 + random() * (SHEET.right - SHEET.left - 32),
        y: SHEET.top + 14 + random() * 600,
        r: 0.5 + random() * 1.5,
        a: 0.05 + random() * 0.16,
      });
    }
    for (let i = 0; i < 52; i += 1) {
      this.scratches.push({
        x: SHEET.left + 18 + random() * (SHEET.right - SHEET.left - 36),
        y: SHEET.top + 20 + random() * 590,
        length: 16 + random() * 86,
        lean: (random() - 0.5) * 5,
        a: 0.04 + random() * 0.07,
        light: random() > 0.45,
      });
    }
    for (let i = 0; i < 70; i += 1) {
      this.arenaDust.push({
        x: random() * DESIGN.width,
        y: 80 + random() * 620,
        r: 0.6 + random() * 1.4,
        a: 0.04 + random() * 0.08,
      });
    }
  }

  draw(game, time) {
    const { ctx } = this;
    this.drawArenaBackdrop(ctx, time);
    this.drawAuroraRibbons(ctx, time);
    this.drawArenaDust(ctx, time);
    this.drawRinkSurround(ctx, time);
    this.drawSheet(ctx, time);
    this.drawHouse(ctx, time);
    this.drawSweepTrail(ctx, game.trail, time);
    this.drawAimGuide(ctx, game, time);
    this.drawStones(ctx, game, time);
    this.drawBrooms(ctx, game, time);
    game.particles.drawSnow(ctx, time);
    game.particles.draw(ctx);
    this.drawVignette(ctx);
  }

  drawArenaBackdrop(ctx, time) {
    const sky = ctx.createLinearGradient(0, 0, 0, DESIGN.height);
    sky.addColorStop(0, '#04101c');
    sky.addColorStop(0.42, '#0b2438');
    sky.addColorStop(0.78, '#071a2c');
    sky.addColorStop(1, '#040f1b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, DESIGN.width, DESIGN.height);

    const domeGlow = ctx.createRadialGradient(640, 80, 20, 640, 140, 560);
    domeGlow.addColorStop(0, 'rgba(75, 204, 206, 0.22)');
    domeGlow.addColorStop(0.45, 'rgba(45, 146, 180, 0.09)');
    domeGlow.addColorStop(1, 'rgba(4, 16, 28, 0)');
    ctx.fillStyle = domeGlow;
    ctx.fillRect(0, 0, DESIGN.width, 660);

    const warmLeft = ctx.createRadialGradient(318, 520, 10, 318, 520, 260);
    warmLeft.addColorStop(0, 'rgba(246, 190, 100, 0.16)');
    warmLeft.addColorStop(1, 'rgba(246, 190, 100, 0)');
    ctx.fillStyle = warmLeft;
    ctx.fillRect(260, 260, 240, 460);

    const warmRight = ctx.createRadialGradient(962, 300, 10, 962, 300, 250);
    warmRight.addColorStop(0, 'rgba(100, 190, 255, 0.13)');
    warmRight.addColorStop(1, 'rgba(100, 190, 255, 0)');
    ctx.fillStyle = warmRight;
    ctx.fillRect(860, 40, 240, 480);

    // Brushed brass compass inlay on the arena floor.
    ctx.save();
    ctx.translate(640, 368);
    ctx.strokeStyle = 'rgba(246, 205, 124, 0.075)';
    ctx.lineWidth = 1.3;
    for (const radius of [318, 372, 438, 516]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.stroke();
    }
    for (let i = 0; i < 24; i += 1) {
      const angle = (i / 24) * TAU + 0.07;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 322, Math.sin(angle) * 322);
      ctx.lineTo(Math.cos(angle) * 514, Math.sin(angle) * 514);
      ctx.strokeStyle = i % 2 ? 'rgba(246, 205, 124, 0.045)' : 'rgba(100, 220, 235, 0.055)';
      ctx.stroke();
    }
    ctx.restore();

    // Soft spotlight where the sheet sits.
    const spotlight = ctx.createLinearGradient(430, 0, 850, 0);
    spotlight.addColorStop(0, 'rgba(110, 220, 235, 0)');
    spotlight.addColorStop(0.5, 'rgba(110, 220, 235, 0.09)');
    spotlight.addColorStop(1, 'rgba(110, 220, 235, 0)');
    ctx.fillStyle = spotlight;
    ctx.fillRect(360, 85, 560, 640);
  }

  drawAuroraRibbons(ctx, time) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bands = [
      { y: 40, amp: 46, width: 88, color: 'rgba(82, 240, 188, 0.13)', phase: 0.2, speed: 0.11 },
      { y: 78, amp: 38, width: 64, color: 'rgba(96, 206, 255, 0.11)', phase: 1.8, speed: 0.14 },
      { y: 24, amp: 30, width: 52, color: 'rgba(164, 136, 255, 0.075)', phase: 3.1, speed: 0.09 },
      { y: 108, amp: 24, width: 44, color: 'rgba(112, 245, 202, 0.065)', phase: 4.4, speed: 0.12 },
    ];
    for (const band of bands) {
      const wave = (x, offset) => band.y + Math.sin(x * 0.006 + time * band.speed + band.phase + offset) * band.amp + Math.sin(x * 0.013 - time * 0.05 + band.phase) * 12;
      for (const pass of [{ w: band.width * 1.8, a: 0.32 }, { w: band.width, a: 0.72 }, { w: band.width * 0.36, a: 0.9 }]) {
        ctx.beginPath();
        ctx.moveTo(-40, wave(-40, 0));
        for (let x = 40; x <= DESIGN.width + 40; x += 40) {
          ctx.lineTo(x, wave(x, Math.sin(x * 0.004 + band.phase) * 0.5));
        }
        ctx.lineWidth = pass.w;
        ctx.lineCap = 'round';
        ctx.strokeStyle = band.color.replace(/[\d.]+\)$/, `${(Number(band.color.match(/[\d.]+\)$/)[0].slice(0, -1)) * pass.a).toFixed(3)})`);
        ctx.stroke();
      }
    }
    // A few far northern stars above the dome line.
    for (let i = 0; i < 26; i += 1) {
      const x = (i * 151.7) % DESIGN.width;
      const y = 18 + ((i * 53.3) % 92);
      const pulse = 0.25 + 0.3 * Math.sin(time * 1.2 + i * 1.7);
      ctx.fillStyle = `rgba(230, 247, 255, ${Math.max(0.08, pulse)})`;
      ctx.beginPath();
      ctx.arc(x, y, 0.8 + (i % 3) * 0.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  drawArenaDust(ctx, time) {
    ctx.save();
    for (const speck of this.arenaDust) {
      const drift = Math.sin(time * 0.2 + speck.x * 0.01) * 8;
      ctx.globalAlpha = speck.a;
      ctx.fillStyle = '#c5ecff';
      ctx.beginPath();
      ctx.arc(speck.x + drift, speck.y, speck.r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  drawRinkSurround(ctx, time) {
    ctx.save();
    // Brass rails flanking the sheet.
    for (const side of [{ x: 410, dir: -1 }, { x: 870, dir: 1 }]) {
      const rail = ctx.createLinearGradient(side.x - 3, 0, side.x + 3, 0);
      rail.addColorStop(0, 'rgba(246, 205, 124, 0.12)');
      rail.addColorStop(0.5, 'rgba(255, 226, 166, 0.58)');
      rail.addColorStop(1, 'rgba(115, 78, 32, 0.22)');
      ctx.strokeStyle = rail;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(side.x, 116);
      ctx.lineTo(side.x, 704);
      ctx.stroke();
      for (let y = 146; y <= 688; y += 88) {
        const glow = ctx.createRadialGradient(side.x, y, 1, side.x, y, 22);
        glow.addColorStop(0, 'rgba(255, 222, 148, 0.68)');
        glow.addColorStop(0.28, 'rgba(255, 196, 104, 0.2)');
        glow.addColorStop(1, 'rgba(255, 196, 104, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(side.x, y, 22, 0, TAU);
        ctx.fill();
        ctx.fillStyle = PALETTE.goldBright;
        ctx.beginPath();
        ctx.arc(side.x, y, 2.6, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(246, 205, 124, 0.42)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(side.x, y, 5.4, 0, TAU);
        ctx.stroke();
      }
    }

    // Tiny spectators at the glass boards, seen from the gallery above.
    const crowdColors = ['#e35d63', '#3fa9e8', '#f4c66f', '#6ce3c2', '#a893ef', '#f1eee2'];
    const random = seeded(9041);
    for (const side of [{ base: 360, dir: 1 }, { base: 948, dir: -1 }]) {
      for (let row = 0; row < 2; row += 1) {
        for (let i = 0; i < 13; i += 1) {
          const x = side.base + side.dir * row * 17 + Math.sin(i * 2.3 + row) * 3;
          const y = 240 + i * 26 + (row % 2) * 9;
          const bob = Math.sin(time * 1.8 + i * 0.9 + row) * 1.2;
          ctx.globalAlpha = 0.28 + row * 0.07;
          ctx.fillStyle = crowdColors[(i + row * 3 + (side.dir > 0 ? 0 : 2)) % crowdColors.length];
          ctx.beginPath();
          ctx.arc(x, y + bob, 4.2 + (i % 3) * 0.5, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = 0.22;
          ctx.fillStyle = '#071725';
          ctx.beginPath();
          ctx.ellipse(x, y + 7 + bob, 5.4, 3.2, 0, 0, TAU);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;

    // Side banners and the palace crest.
    for (const side of [{ x: 382, flip: 1 }, { x: 898, flip: -1 }]) {
      ctx.save();
      ctx.translate(side.x, 124);
      ctx.fillStyle = 'rgba(6, 22, 36, 0.9)';
      ctx.strokeStyle = 'rgba(246, 205, 124, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-19, 0);
      ctx.lineTo(19, 0);
      ctx.lineTo(19, 58);
      ctx.lineTo(0, 74);
      ctx.lineTo(-19, 58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '700 13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('AH', 0, 29);
      ctx.strokeStyle = 'rgba(246, 205, 124, 0.36)';
      ctx.beginPath();
      ctx.moveTo(-10, 38);
      ctx.lineTo(10, 38);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  drawSheet(ctx, time) {
    const { left, right, top, bottom } = SHEET;
    const width = right - left;
    const height = bottom - top;

    ctx.save();
    // Deep shadow under the raised sheet.
    ctx.shadowColor = 'rgba(0, 0, 0, 0.62)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    rounded(ctx, left - 10, top - 10, width + 20, height, 18);
    ctx.fillStyle = '#0b2133';
    ctx.fill();
    ctx.restore();

    // Granite and brass surround.
    rounded(ctx, left - 10, top - 10, width + 20, height, 18);
    const rim = ctx.createLinearGradient(left - 10, 0, right + 10, 0);
    rim.addColorStop(0, '#1a3f55');
    rim.addColorStop(0.08, '#2c5d72');
    rim.addColorStop(0.5, '#143449');
    rim.addColorStop(0.92, '#2b5a6e');
    rim.addColorStop(1, '#102d40');
    ctx.fillStyle = rim;
    ctx.fill();
    ctx.strokeStyle = 'rgba(246, 205, 124, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Rivets down the rims.
    for (let y = top + 20; y < 736; y += 54) {
      for (const x of [left - 4.5, right + 4.5]) {
        ctx.fillStyle = 'rgba(255, 226, 164, 0.55)';
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, TAU);
        ctx.fill();
      }
    }

    // Pebbled ice.
    rounded(ctx, left, top, width, height, [13, 13, 0, 0]);
    const ice = ctx.createLinearGradient(0, top, 0, bottom);
    ice.addColorStop(0, '#e9fafb');
    ice.addColorStop(0.34, '#d9f2f6');
    ice.addColorStop(0.7, '#c3e5ee');
    ice.addColorStop(1, '#a9d3e0');
    ctx.fillStyle = ice;
    ctx.fill();

    ctx.save();
    rounded(ctx, left, top, width, height, [13, 13, 0, 0]);
    ctx.clip();
    // Long soft sheen bands along the ice.
    for (let i = 0; i < 5; i += 1) {
      const x = left + 32 + i * 84;
      const sheen = ctx.createLinearGradient(x, 0, x + 46, 0);
      sheen.addColorStop(0, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.5, `rgba(255,255,255,${0.12 + (i % 2) * 0.05})`);
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(x, top, 46, height);
    }
    // Etched center lane glint, kept subtle.
    const lane = ctx.createLinearGradient(left, 0, right, 0);
    lane.addColorStop(0, 'rgba(255,255,255,0)');
    lane.addColorStop(0.5, 'rgba(255,255,255,0.22)');
    lane.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = lane;
    ctx.fillRect(left, top, width, height);

    // Scratches from years of brooms and granite.
    ctx.lineCap = 'round';
    for (const scratch of this.scratches) {
      ctx.strokeStyle = scratch.light ? `rgba(255,255,255,${scratch.a + 0.06})` : `rgba(78,132,152,${scratch.a})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(scratch.x, scratch.y);
      ctx.lineTo(scratch.x + scratch.lean, scratch.y + scratch.length);
      ctx.stroke();
    }
    for (const fleck of this.flecks) {
      ctx.fillStyle = `rgba(255,255,255,${fleck.a})`;
      ctx.beginPath();
      ctx.arc(fleck.x, fleck.y, fleck.r, 0, TAU);
      ctx.fill();
    }

    // Ice side bevels.
    const bevelLeft = ctx.createLinearGradient(left, 0, left + 26, 0);
    bevelLeft.addColorStop(0, 'rgba(20, 70, 92, 0.24)');
    bevelLeft.addColorStop(1, 'rgba(20, 70, 92, 0)');
    ctx.fillStyle = bevelLeft;
    ctx.fillRect(left, top, 26, height);
    const bevelRight = ctx.createLinearGradient(right - 26, 0, right, 0);
    bevelRight.addColorStop(0, 'rgba(20, 70, 92, 0)');
    bevelRight.addColorStop(1, 'rgba(20, 70, 92, 0.28)');
    ctx.fillStyle = bevelRight;
    ctx.fillRect(right - 26, top, 26, height);
    const topShade = ctx.createLinearGradient(0, top, 0, top + 26);
    topShade.addColorStop(0, 'rgba(11, 45, 64, 0.28)');
    topShade.addColorStop(1, 'rgba(11, 45, 64, 0)');
    ctx.fillStyle = topShade;
    ctx.fillRect(left, top, width, 26);
    ctx.restore();

    // Sheet markings: back line, center line, tee line, hog line, hack.
    const ink = 'rgba(27, 77, 99, 0.5)';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left + 14, SHEET.backLineY);
    ctx.lineTo(right - 14, SHEET.backLineY);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(27, 77, 99, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(SHEET.cx, top + 4);
    ctx.lineTo(SHEET.cx, bottom);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(27, 77, 99, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left + 10, SHEET.teeLineY);
    ctx.lineTo(right - 10, SHEET.teeLineY);
    ctx.stroke();

    // Hog line: a thick vermilion band with a fine highlight.
    const hog = ctx.createLinearGradient(left, 0, right, 0);
    hog.addColorStop(0, 'rgba(154, 39, 54, 0.82)');
    hog.addColorStop(0.5, 'rgba(206, 55, 66, 0.96)');
    hog.addColorStop(1, 'rgba(154, 39, 54, 0.82)');
    ctx.fillStyle = hog;
    ctx.fillRect(left + 4, SHEET.hogLineY - 3.6, width - 8, 7.2);
    ctx.fillStyle = 'rgba(255, 232, 210, 0.3)';
    ctx.fillRect(left + 8, SHEET.hogLineY - 2.7, width - 16, 1.2);

    // The hack.
    for (const offset of [-25, 25]) {
      rounded(ctx, SHEET.cx + offset - 13, SHEET.hackY - 14, 26, 28, 5);
      ctx.fillStyle = '#17364a';
      ctx.fill();
      ctx.strokeStyle = 'rgba(246, 205, 124, 0.62)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = 'rgba(246, 205, 124, 0.7)';
      ctx.fillRect(SHEET.cx + offset - 8, SHEET.hackY - 5, 16, 2.2);
      ctx.fillRect(SHEET.cx + offset - 8, SHEET.hackY + 2, 16, 2.2);
    }

    // A faint compass watermark in the open ice below the hog line.
    ctx.save();
    ctx.translate(SHEET.cx, 588);
    ctx.strokeStyle = 'rgba(30, 105, 135, 0.11)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 27, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(30, 105, 135, 0.12)';
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(4.5, -4.5);
    ctx.lineTo(34, 0);
    ctx.lineTo(4.5, 4.5);
    ctx.lineTo(0, 34);
    ctx.lineTo(-4.5, 4.5);
    ctx.lineTo(-34, 0);
    ctx.lineTo(-4.5, -4.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(246, 250, 250, 0.58)';
    ctx.beginPath();
    ctx.arc(0, 0, 2.3, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Tiny engraved sheet labels.
    ctx.save();
    ctx.fillStyle = 'rgba(25, 76, 98, 0.54)';
    ctx.font = '700 8px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('BACK LINE', left + 16, SHEET.backLineY - 6);
    ctx.fillText('TEE LINE', left + 16, SHEET.teeLineY - 6);
    ctx.fillText('HOG LINE', left + 16, SHEET.hogLineY - 10);
    ctx.restore();
  }

  drawHouse(ctx, time) {
    const cx = SHEET.cx;
    const cy = SHEET.houseY;
    const rings = SHEET.rings;
    ctx.save();

    // Soft cold glow and contact shadow around the rings.
    const aura = ctx.createRadialGradient(cx, cy, rings.outer * 0.7, cx, cy, rings.outer + 24);
    aura.addColorStop(0, 'rgba(30, 125, 172, 0.20)');
    aura.addColorStop(0.72, 'rgba(30, 125, 172, 0.16)');
    aura.addColorStop(1, 'rgba(30, 125, 172, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, rings.outer + 24, 0, TAU);
    ctx.fill();

    ctx.shadowColor = 'rgba(8, 42, 62, 0.36)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    // 12-foot: palace blue.
    const outer = ctx.createRadialGradient(cx - 34, cy - 42, 12, cx, cy, rings.outer);
    outer.addColorStop(0, '#2f89cf');
    outer.addColorStop(0.45, '#1d68ab');
    outer.addColorStop(0.86, '#14518d');
    outer.addColorStop(1, '#0d3f75');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.arc(cx, cy, rings.outer, 0, TAU);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(246, 205, 124, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Frost grain on the coloured ring.
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rings.outer - 3, 0, TAU);
    ctx.clip();
    const rnd = seeded(771);
    for (let i = 0; i < 72; i += 1) {
      const a = rnd() * TAU;
      const r = rings.eight + 6 + rnd() * (rings.outer - rings.eight - 10);
      ctx.fillStyle = `rgba(205, 240, 255, ${0.08 + rnd() * 0.16})`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0.6 + rnd() * 1.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // 8-foot: warm snow.
    const eight = ctx.createRadialGradient(cx - 20, cy - 24, 4, cx, cy, rings.eight);
    eight.addColorStop(0, '#fffdf5');
    eight.addColorStop(0.72, '#f4f0e4');
    eight.addColorStop(1, '#dfe6e4');
    ctx.fillStyle = eight;
    ctx.beginPath();
    ctx.arc(cx, cy, rings.eight, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(29, 85, 113, 0.24)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(29, 85, 113, 0.08)';
    ctx.lineWidth = 1;
    for (const r of [62, 51]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.stroke();
    }

    // 4-foot: solstice red.
    const four = ctx.createRadialGradient(cx - 12, cy - 14, 3, cx, cy, rings.four);
    four.addColorStop(0, '#ef6869');
    four.addColorStop(0.6, '#d5434d');
    four.addColorStop(1, '#aa293b');
    ctx.fillStyle = four;
    ctx.beginPath();
    ctx.arc(cx, cy, rings.four, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 243, 222, 0.86)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Button.
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.arc(cx, cy, rings.button, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = PALETTE.goldDeep;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.goldDeep;
    ctx.beginPath();
    ctx.arc(cx, cy, 1.6, 0, TAU);
    ctx.fill();

    // Curved palace lettering on the outer blue ring.
    ctx.save();
    ctx.fillStyle = 'rgba(255, 244, 214, 0.58)';
    ctx.font = '700 9px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lettering = 'MERIDIAN ICE PALACE';
    const span = 1.34;
    for (let i = 0; i < lettering.length; i += 1) {
      const angle = -Math.PI / 2 - span / 2 + (i / (lettering.length - 1)) * span;
      const radius = 96;
      ctx.save();
      ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
      ctx.rotate(angle + Math.PI / 2);
      ctx.fillText(lettering[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();

    // Distance stamps.
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '700 7.5px "Trebuchet MS", sans-serif';
    ctx.fillStyle = 'rgba(255, 247, 224, 0.6)';
    ctx.fillText('12 FT', cx, cy - rings.outer + 11);
    ctx.fillStyle = 'rgba(84, 62, 20, 0.6)';
    ctx.fillText('8 FT', cx, cy - rings.eight + 10);
    ctx.fillStyle = 'rgba(255, 245, 234, 0.72)';
    ctx.fillText('4 FT', cx, cy - rings.four + 8);
    ctx.restore();

    // Compass diamonds on the outer ring.
    ctx.fillStyle = 'rgba(255, 226, 164, 0.85)';
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * TAU + Math.PI / 8;
      const x = cx + Math.cos(angle) * (rings.outer - 4.5);
      const y = cy + Math.sin(angle) * (rings.outer - 4.5);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle + Math.PI / 4);
      ctx.fillRect(-2.4, -2.4, 4.8, 4.8);
      ctx.restore();
    }
    ctx.restore();
  }

  drawSweepTrail(ctx, trail, time) {
    if (!trail || trail.length < 2) return;
    const points = trail;
    const swept = points.some((point) => point.sweep);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const strokePath = (width, color, offset = 0) => {
      ctx.beginPath();
      const start = points[0];
      const next = points[1];
      const firstLen = Math.hypot(next.x - start.x, next.y - start.y) || 1;
      const firstNx = -(next.y - start.y) / firstLen;
      const firstNy = (next.x - start.x) / firstLen;
      ctx.moveTo(start.x + firstNx * offset, start.y + firstNy * offset);
      for (let i = 1; i < points.length - 1; i += 1) {
        const before = points[i - 1];
        const current = points[i];
        const after = points[i + 1];
        const dx = after.x - before.x;
        const dy = after.y - before.y;
        const length = Math.hypot(dx, dy) || 1;
        const nx = -dy / length;
        const ny = dx / length;
        const midX = (current.x + after.x) / 2;
        const midY = (current.y + after.y) / 2;
        ctx.quadraticCurveTo(current.x + nx * offset, current.y + ny * offset, midX + nx * offset, midY + ny * offset);
      }
      const end = points[points.length - 1];
      const prev = points[points.length - 2];
      const lastLen = Math.hypot(end.x - prev.x, end.y - prev.y) || 1;
      ctx.lineTo(end.x + (-(end.y - prev.y) / lastLen) * offset, end.y + ((end.x - prev.x) / lastLen) * offset);
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    };

    strokePath(62, 'rgba(128, 205, 232, 0.1)');
    if (swept) {
      // A brushed lane of wet, dark ice with a bright polished centre.
      strokePath(38, 'rgba(41, 129, 164, 0.3)');
      strokePath(28, 'rgba(162, 229, 246, 0.42)');
      strokePath(17, 'rgba(238, 253, 255, 0.58)');
      strokePath(1.8, 'rgba(255, 251, 232, 0.9)', -15);
      strokePath(1.4, 'rgba(255, 255, 255, 0.78)', 15);
      ctx.setLineDash([3, 7]);
      ctx.lineDashOffset = -time * 12;
      strokePath(2.4, 'rgba(255, 244, 208, 0.85)');
      ctx.setLineDash([]);
    } else {
      strokePath(12, 'rgba(80, 165, 196, 0.16)');
      strokePath(4, 'rgba(255, 255, 255, 0.24)');
    }

    // Broom hatch marks across the swept lane.
    if (swept) {
      for (let i = 1; i < points.length - 1; i += 2) {
        const point = points[i];
        if (!point.sweep) continue;
        const prev = points[i - 1];
        const dx = point.x - prev.x;
        const dy = point.y - prev.y;
        const length = Math.hypot(dx, dy) || 1;
        const nx = -dy / length;
        const ny = dx / length;
        const tx = dx / length;
        const ty = dy / length;
        for (const lane of [-11, -3.5, 4, 11.5]) {
          const cx = point.x + nx * lane;
          const cy = point.y + ny * lane;
          ctx.strokeStyle = 'rgba(24, 102, 137, 0.4)';
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(cx - tx * 3.4 - nx * 1.6, cy - ty * 3.4 - ny * 1.6);
          ctx.lineTo(cx + tx * 3.4 + nx * 1.6, cy + ty * 3.4 + ny * 1.6);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(cx - tx * 3 - nx * 1.6 + 1.2, cy - ty * 3 - ny * 1.6);
          ctx.lineTo(cx + tx * 3 + nx * 1.6 + 1.2, cy + ty * 3 + ny * 1.6);
          ctx.stroke();
        }
        if (i % 6 === 0) {
          ctx.fillStyle = 'rgba(255, 244, 196, 0.9)';
          ctx.beginPath();
          ctx.arc(point.x + nx * 9, point.y + ny * 9, 1.8, 0, TAU);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(point.x - nx * 8, point.y - ny * 8, 1.3, 0, TAU);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  drawAimGuide(ctx, game, time) {
    const humanTurn = game.phase === 'aiming' || game.phase === 'charging';
    const aiTurn = game.phase === 'ai_aiming' && game.aiPlan;
    if (!humanTurn && !aiTurn) return;
    let shot;
    let theme = TEAMS.red;
    let previewPower;
    if (aiTurn) {
      shot = { angle: game.aiPlan.angle, power: game.aiPlan.power, curlDir: game.aiPlan.curlDir, sweep: game.aiPlan.sweep, team: 'blue' };
      theme = TEAMS.blue;
      previewPower = shot.power;
    } else {
      shot = game.getAimShot();
      previewPower = shot.power;
      theme = TEAMS[game.turn] ?? TEAMS.red;
    }

    let path = [];
    try {
      path = previewDelivery(game.stones.filter((stone) => stone.inPlay), shot, { team: shot.team });
    } catch { path = []; }
    if (path.length < 2) return;
    const last = path[path.length - 1];
    ctx.save();

    // A dark inked underlay keeps the projected line legible on bright ice.
    ctx.strokeStyle = aiTurn ? 'rgba(8, 47, 78, 0.42)' : 'rgba(80, 50, 14, 0.4)';
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(path[0].x, path[0].y);
    for (let i = 1; i < path.length; i += 1) ctx.lineTo(path[i].x, path[i].y);
    ctx.stroke();

    // Dotted projected line.
    ctx.setLineDash([3, 9]);
    ctx.lineDashOffset = -time * 16;
    ctx.strokeStyle = aiTurn ? 'rgba(204, 241, 255, 0.96)' : 'rgba(255, 245, 212, 0.97)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(path[0].x, path[0].y);
    for (let i = 1; i < path.length; i += 1) ctx.lineTo(path[i].x, path[i].y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Breadcrumb beads along the line.
    for (let i = 6; i < path.length - 2; i += 9) {
      const point = path[i];
      const fade = 0.4 + 0.55 * (i / path.length);
      ctx.fillStyle = aiTurn ? `rgba(204, 240, 255, ${fade})` : `rgba(255, 239, 190, ${fade})`;
      ctx.strokeStyle = aiTurn ? 'rgba(8, 47, 78, 0.5)' : 'rgba(80, 50, 14, 0.48)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 3, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }

    // Ghost stone and target reticle at the projected finish.
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
    ctx.strokeStyle = theme.main;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(last.x, last.y, SHEET.stoneRadius, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = theme.main;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(last.x, last.y, 19 + pulse * 2.5, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 244, 214, 0.8)';
    ctx.lineWidth = 1.2;
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      ctx.beginPath();
      ctx.moveTo(last.x + dx * 14, last.y + dy * 14);
      ctx.lineTo(last.x + dx * 26, last.y + dy * 26);
      ctx.stroke();
    }
    ctx.fillStyle = theme.main;
    ctx.beginPath();
    ctx.arc(last.x, last.y, 3.2, 0, TAU);
    ctx.fill();

    // Weight dial beside the release stone while loading.
    if (game.phase === 'charging') {
      const dialX = SHEET.cx + 44;
      const dialY = SHEET.releaseY - 6;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(7, 28, 44, 0.45)';
      ctx.beginPath();
      ctx.arc(dialX, dialY, 19, -Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
      const dial = ctx.createLinearGradient(dialX - 18, 0, dialX + 18, 0);
      dial.addColorStop(0, '#72f0d1');
      dial.addColorStop(0.55, PALETTE.gold);
      dial.addColorStop(1, '#ff6a5d');
      ctx.strokeStyle = dial;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(dialX, dialY, 19, -Math.PI * 0.5, -Math.PI * 0.5 + TAU * Math.max(0.04, previewPower));
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 248, 228, 0.94)';
      ctx.font = '700 10px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(previewPower * 100)}%`, dialX, dialY + 3.5);
    }
    ctx.restore();
  }

  drawStones(ctx, game, time) {
    const counting = new Set(game.countingIds ?? []);
    for (const stone of game.stones) {
      if (!stone.inPlay) continue;
      this.drawOneStone(ctx, stone, game, time, counting.has(stone.id));
    }
  }

  drawOneStone(ctx, stone, game, time, counting = false) {
    const theme = TEAMS[stone.team];
    const r = SHEET.stoneRadius;
    const moving = stone.moving;
    ctx.save();

    if (moving) {
      // Motion halo.
      const halo = ctx.createRadialGradient(stone.x, stone.y, r * 0.4, stone.x, stone.y, r * 2.2);
      halo.addColorStop(0, stone.team === 'red' ? 'rgba(255, 186, 152, 0.3)' : 'rgba(158, 225, 255, 0.3)');
      halo.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(stone.x, stone.y, r * 2.2, 0, TAU);
      ctx.fill();
    }

    // Contact shadow.
    const shadow = ctx.createRadialGradient(stone.x + 4, stone.y + 6, 2, stone.x + 4, stone.y + 6, r + 9);
    shadow.addColorStop(0, 'rgba(3, 22, 36, 0.46)');
    shadow.addColorStop(0.55, 'rgba(3, 22, 36, 0.3)');
    shadow.addColorStop(1, 'rgba(3, 22, 36, 0)');
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.arc(stone.x + 4, stone.y + 6, r + 9, 0, TAU);
    ctx.fill();

    // Team rim.
    const rim = ctx.createRadialGradient(stone.x - 6, stone.y - 7, 2, stone.x, stone.y, r + 1.5);
    rim.addColorStop(0, theme.soft);
    rim.addColorStop(0.5, theme.rim);
    rim.addColorStop(1, theme.deep);
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, r + 1.1, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(5, 25, 39, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Granite body.
    const granite = ctx.createRadialGradient(stone.x - 4.5, stone.y - 5.5, 1, stone.x, stone.y, 13.6);
    granite.addColorStop(0, '#f3f7f7');
    granite.addColorStop(0.32, '#c6d0d5');
    granite.addColorStop(0.7, '#8c99a1');
    granite.addColorStop(1, '#56636c');
    ctx.fillStyle = granite;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, 13.5, 0, TAU);
    ctx.fill();

    // Deterministic granite speckles.
    ctx.save();
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, 13.2, 0, TAU);
    ctx.clip();
    const grain = seeded(stone.id * 131 + Math.round(stone.grain * 1000));
    for (let i = 0; i < 22; i += 1) {
      const angle = grain() * TAU;
      const radius = grain() * 12.5;
      ctx.fillStyle = grain() > 0.5 ? `rgba(40, 52, 61, ${0.25 + grain() * 0.35})` : `rgba(250, 252, 252, ${0.2 + grain() * 0.35})`;
      ctx.beginPath();
      ctx.arc(stone.x + Math.cos(angle) * radius, stone.y + Math.sin(angle) * radius, 0.4 + grain() * 1.15, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(6, 26, 40, 0.42)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, 13.5, 0, TAU);
    ctx.stroke();

    // Top-left specular crescent.
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, 12, Math.PI * 1.04, Math.PI * 1.48);
    ctx.stroke();

    // Handle, rotating slowly as the stone curls.
    ctx.save();
    ctx.translate(stone.x, stone.y);
    ctx.rotate((stone.spin ?? 0) * 0.55 + (stone.id % 5) * 0.08);
    ctx.shadowColor = 'rgba(3, 16, 28, 0.6)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 2;
    rounded(ctx, -10.5, -4, 21, 8, 4);
    const handleGrad = ctx.createLinearGradient(0, -4, 0, 4);
    handleGrad.addColorStop(0, theme.handle);
    handleGrad.addColorStop(0.55, theme.rim);
    handleGrad.addColorStop(1, theme.handleShade);
    ctx.fillStyle = handleGrad;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(5, 22, 34, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 249, 228, 0.9)';
    ctx.beginPath();
    ctx.arc(-8.2, 0, 1.7, 0, TAU);
    ctx.arc(8.2, 0, 1.7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = theme.deep;
    ctx.beginPath();
    ctx.arc(0, 0, 3.1, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(-0.8, -0.9, 0.9, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Counting-stone highlight during the end card.
    if (counting) {
      const pulse = 0.55 + 0.45 * Math.sin(time * 3.5);
      ctx.strokeStyle = `rgba(255, 220, 132, ${0.75 + pulse * 0.25})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(stone.x, stone.y, r + 5.5, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 236, 180, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(stone.x, stone.y, r + 9.5, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawBrooms(ctx, game, time) {
    if (!game.broomsVisible) return;
    const anchor = game.broomAnchor ?? (game.currentStone ? { x: game.currentStone.x, y: game.currentStone.y } : null);
    if (!anchor) return;
    const effort = game.broomEffort ?? 1;
    ctx.save();
    for (const side of [-1, 1]) {
      const wiggle = Math.sin(time * 17 * (0.85 + effort * 0.35) + (side > 0 ? 1.4 : 0)) * 3.6;
      const sweepAngle = side * 0.26 + Math.sin(time * 15 + side) * 0.08 * effort;
      const bx = anchor.x + side * 25 + Math.sin(time * 11 + side) * 2.2;
      const by = anchor.y - 20 + wiggle * 0.55;

      // Swept arcs behind the broom head.
      ctx.save();
      ctx.strokeStyle = `rgba(210, 249, 255, ${0.28 + 0.18 * effort})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.arc(bx - side * 4, by + 4, 17 + effort * 3, Math.PI * 0.08, Math.PI * 0.9);
      ctx.stroke();
      ctx.restore();

      // Faint ghost of the previous sweep.
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.translate(bx, by);
      ctx.rotate(sweepAngle);
      ctx.fillStyle = '#f9e3b2';
      rounded(ctx, -15, -8, 30, 16, 6);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(sweepAngle);

      // Handle running out and up from the bristles.
      const handleGrad = ctx.createLinearGradient(0, 8, 0, -58);
      handleGrad.addColorStop(0, '#c88a42');
      handleGrad.addColorStop(0.35, '#ffe0a0');
      handleGrad.addColorStop(0.72, '#e9b25e');
      handleGrad.addColorStop(1, '#9f642e');
      ctx.strokeStyle = 'rgba(4, 19, 30, 0.62)';
      ctx.lineWidth = 8.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 7);
      ctx.lineTo(side * 9, -56);
      ctx.stroke();
      ctx.strokeStyle = handleGrad;
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(0, 7);
      ctx.lineTo(side * 9, -56);
      ctx.stroke();
      // Grip wraps.
      ctx.strokeStyle = 'rgba(74, 41, 20, 0.65)';
      ctx.lineWidth = 1.5;
      for (const gripY of [-38, -44, -50]) {
        const gx = side * 9 * ((-gripY) / 56);
        ctx.beginPath();
        ctx.moveTo(gx - 3.2, gripY);
        ctx.lineTo(gx + 3.2, gripY);
        ctx.stroke();
      }

      // Bristle head.
      ctx.shadowColor = 'rgba(3, 18, 30, 0.56)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 3;
      rounded(ctx, -17, -8, 34, 17, 6);
      const headGrad = ctx.createLinearGradient(0, -8, 0, 9);
      headGrad.addColorStop(0, '#fff0c8');
      headGrad.addColorStop(0.45, '#ecc078');
      headGrad.addColorStop(1, '#b97b37');
      ctx.fillStyle = headGrad;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(78, 44, 18, 0.7)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      // Bristle grooves.
      ctx.strokeStyle = 'rgba(112, 71, 30, 0.55)';
      ctx.lineWidth = 1;
      for (let x = -12; x <= 12; x += 4) {
        ctx.beginPath();
        ctx.moveTo(x, -5.5);
        ctx.lineTo(x - side * 1.4, 6.5);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 249, 225, 0.65)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-12, -5.8);
      ctx.lineTo(12, -5.8);
      ctx.stroke();
      ctx.restore();

      // Glinting ice chips kicked up by the bristles.
      for (let i = 0; i < 4; i += 1) {
        const angle = time * 9 + i * 1.7 + side;
        const sparkX = bx + Math.cos(angle) * (16 + i * 3);
        const sparkY = by + Math.sin(angle * 1.3) * 10 - 3;
        ctx.fillStyle = `rgba(220, 251, 255, ${0.35 + 0.4 * Math.abs(Math.sin(angle))})`;
        ctx.beginPath();
        ctx.arc(sparkX, sparkY, 1.2 + (i % 2) * 0.7, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawVignette(ctx) {
    ctx.save();
    const vignette = ctx.createRadialGradient(640, 350, 310, 640, 350, 760);
    vignette.addColorStop(0, 'rgba(2, 8, 16, 0)');
    vignette.addColorStop(0.72, 'rgba(2, 8, 16, 0.16)');
    vignette.addColorStop(1, 'rgba(2, 8, 16, 0.55)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, DESIGN.width, DESIGN.height);
    ctx.restore();
  }
}
