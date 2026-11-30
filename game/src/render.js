// Embervale's painter: the vale, its creatures and structures, the day/night
// light, and the HUD and screens — all drawn on one canvas in the same art.

import { VIEW, WORLD, CLOCK, PLAYER, CRAFT, WOLF } from './config.js';
import { KIND_TREE, KIND_ROCK, KIND_BUSH } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CYCLE_SECONDS = CLOCK.daySeconds + CLOCK.nightSeconds;

/** How much daylight is left, 1 at noon and 0 at midnight, blended at dawn/dusk. */
export function daylightFactor(cycleSeconds) {
  const inCycle = cycleSeconds % CYCLE_SECONDS;
  if (inCycle < CLOCK.daySeconds - CLOCK.duskSeconds) return 1;
  if (inCycle < CLOCK.daySeconds) {
    return 1 - (inCycle - (CLOCK.daySeconds - CLOCK.duskSeconds)) / CLOCK.duskSeconds;
  }
  if (inCycle < CLOCK.daySeconds + CLOCK.dawnSeconds) {
    return (inCycle - CLOCK.daySeconds) / CLOCK.dawnSeconds;
  }
  return 0;
}

/** True while the vale is dark enough for wolves to hunt. */
export function isNightTime(cycleSeconds) {
  return daylightFactor(cycleSeconds) < 0.45;
}

/** A cheap deterministic hash, for ground variation that never changes. */
function hashTile(x, y) {
  let value = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

/** Build the painter around a canvas, sized to the view. */
export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  function cameraFor(traveller) {
    const x = Math.max(0, Math.min(WORLD.width - VIEW.width, traveller.x - VIEW.width / 2));
    const y = Math.max(0, Math.min(WORLD.height - VIEW.height, traveller.y - VIEW.height / 2));
    return { x, y };
  }

  function drawGround(camera) {
    ctx.fillStyle = '#5d8a45';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const tile = 96;
    const startX = Math.floor(camera.x / tile) * tile;
    const startY = Math.floor(camera.y / tile) * tile;
    for (let x = startX; x < camera.x + VIEW.width + tile; x += tile) {
      for (let y = startY; y < camera.y + VIEW.height + tile; y += tile) {
        const shade = hashTile(Math.floor(x / tile), Math.floor(y / tile));
        if (shade < 0.28) {
          ctx.fillStyle = shade < 0.14 ? 'rgba(70,110,52,0.55)' : 'rgba(112,150,78,0.5)';
          ctx.beginPath();
          ctx.ellipse(x - camera.x + tile / 2, y - camera.y + tile / 2, 52, 34, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // The vale's edge fades into deep forest.
    ctx.strokeStyle = '#3c5c2e';
    ctx.lineWidth = 26;
    ctx.strokeRect(-camera.x - 13, -camera.y - 13, WORLD.width + 26, WORLD.height + 26);
  }

  function drawPonds(vale, camera) {
    for (const pond of vale.ponds) {
      const px = pond.x - camera.x;
      const py = pond.y - camera.y;
      ctx.fillStyle = '#3f7fa8';
      ctx.beginPath();
      ctx.ellipse(px, py, pond.radius, pond.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(180,220,240,0.35)';
      ctx.beginPath();
      ctx.ellipse(px - pond.radius * 0.25, py - pond.radius * 0.18, pond.radius * 0.45, pond.radius * 0.22, -0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFlowers(vale, camera, time) {
    for (const flower of vale.flowers) {
      const fx = flower.x - camera.x;
      const fy = flower.y - camera.y;
      if (fx < -10 || fx > VIEW.width + 10 || fy < -10 || fy > VIEW.height + 10) continue;
      const sway = Math.sin(time * 1.4 + flower.phase) * 1.5;
      ctx.fillStyle = flower.colour;
      ctx.beginPath();
      ctx.arc(fx + sway, fy, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f7e9a0';
      ctx.beginPath();
      ctx.arc(fx + sway, fy, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawResource(resource, camera, time) {
    const rx = resource.x - camera.x;
    const ry = resource.y - camera.y;
    if (rx < -60 || rx > VIEW.width + 60 || ry < -60 || ry > VIEW.height + 60) return;
    const sway = Math.sin(time * 1.1 + resource.swayPhase) * 2;
    if (resource.kind === KIND_TREE) {
      ctx.fillStyle = '#6b4a2c';
      ctx.fillRect(rx - 4, ry - 6, 8, 26);
      ctx.fillStyle = resource.colour;
      ctx.beginPath();
      ctx.arc(rx + sway, ry - 26, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.arc(rx + sway - 8, ry - 34, 10, 0, Math.PI * 2);
      ctx.fill();
      if (resource.hitsLeft < resource.maxHits) {
        ctx.fillStyle = '#3a2a18';
        ctx.fillRect(rx - 3, ry - 2, 6, 4);
      }
    } else if (resource.kind === KIND_ROCK) {
      ctx.fillStyle = resource.colour;
      ctx.beginPath();
      ctx.moveTo(rx - 20, ry + 12);
      ctx.lineTo(rx - 12, ry - 14);
      ctx.lineTo(rx + 8, ry - 18);
      ctx.lineTo(rx + 20, ry + 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.moveTo(rx - 12, ry - 14);
      ctx.lineTo(rx + 8, ry - 18);
      ctx.lineTo(rx + 2, ry - 2);
      ctx.closePath();
      ctx.fill();
    } else if (resource.kind === KIND_BUSH) {
      ctx.fillStyle = resource.colour;
      ctx.beginPath();
      ctx.arc(rx - 10, ry + 4, 13, 0, Math.PI * 2);
      ctx.arc(rx + 10, ry + 6, 13, 0, Math.PI * 2);
      ctx.arc(rx, ry - 8, 14, 0, Math.PI * 2);
      ctx.fill();
      if (resource.berriesLeft > 0) {
        ctx.fillStyle = '#d63a4e';
        for (let index = 0; index < resource.berriesLeft; index += 1) {
          ctx.beginPath();
          ctx.arc(rx - 12 + index * 11, ry - 6 + (index % 2) * 8, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    if (resource.kind !== KIND_BUSH && resource.hitsLeft < resource.maxHits && resource.hitsLeft > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${resource.hitsLeft}/${resource.maxHits}`, rx, ry - 44);
    }
  }

  function drawStructure(structure, camera, time) {
    const sx = structure.x - camera.x;
    const sy = structure.y - camera.y;
    if (structure.kind === 'campfire') {
      const flicker = Math.sin(time * 9 + structure.flicker) * 3;
      ctx.fillStyle = '#7d828a';
      for (let index = 0; index < 7; index += 1) {
        const angle = (index / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(sx + Math.cos(angle) * 16, sy + Math.sin(angle) * 12, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#6b4a2c';
      ctx.fillRect(sx - 12, sy - 2, 24, 5);
      ctx.fillRect(sx - 10, sy + 2, 20, 5);
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.moveTo(sx - 10, sy);
      ctx.quadraticCurveTo(sx - 6, sy - 26 - flicker, sx, sy - 14);
      ctx.quadraticCurveTo(sx + 6, sy - 26 - flicker, sx + 10, sy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd76b';
      ctx.beginPath();
      ctx.moveTo(sx - 5, sy);
      ctx.quadraticCurveTo(sx - 2, sy - 14 - flicker, sx, sy - 7);
      ctx.quadraticCurveTo(sx + 2, sy - 14 - flicker, sx + 5, sy);
      ctx.closePath();
      ctx.fill();
    } else if (structure.kind === 'shelter') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 14, 46, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a6a42';
      ctx.beginPath();
      ctx.moveTo(sx - 44, sy + 14);
      ctx.lineTo(sx, sy - 34);
      ctx.lineTo(sx + 44, sy + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5d4630';
      ctx.beginPath();
      ctx.moveTo(sx - 44, sy + 14);
      ctx.lineTo(sx, sy - 34);
      ctx.lineTo(sx, sy + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3a2a18';
      ctx.fillRect(sx - 16, sy - 2, 32, 16);
      ctx.fillStyle = '#ffd76b';
      ctx.fillRect(sx - 2, sy + 4, 4, 6);
    }
  }

  function drawTraveller(traveller, camera, time) {
    const px = traveller.x - camera.x;
    const py = traveller.y - camera.y;
    const bob = traveller.steps > 0 ? Math.sin(time * 10) * 1.5 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(px, py + 16, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = traveller.hurtFlash > 0 ? '#c94a4a' : '#2e7d6b';
    ctx.beginPath();
    ctx.moveTo(px - 13, py + 14);
    ctx.quadraticCurveTo(px - 15, py - 6, px, py - 10);
    ctx.quadraticCurveTo(px + 15, py - 6, px + 13, py + 14);
    ctx.closePath();
    ctx.fill();
    // Hood and face.
    ctx.fillStyle = '#2e7d6b';
    ctx.beginPath();
    ctx.arc(px, py - 12, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(px + traveller.facing * 3, py - 11, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2b2b';
    ctx.beginPath();
    ctx.arc(px + traveller.facing * 5, py - 12, 1.4, 0, Math.PI * 2);
    ctx.fill();
    // Hatchet swing arc.
    if (traveller.swingTimer > 0) {
      const progress = 1 - traveller.swingTimer / PLAYER.swingArcSeconds;
      const angle = -Math.PI * 0.7 + progress * Math.PI * 1.4;
      const hx = px + Math.cos(angle) * 30 * traveller.facing;
      const hy = py - 4 + Math.sin(angle) * 26;
      ctx.strokeStyle = 'rgba(220,225,230,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py - 4, 30, angle - 0.5, angle + 0.5);
      ctx.stroke();
      ctx.fillStyle = '#8a6a42';
      ctx.fillRect(hx - 2, hy - 2, 4, 4);
    }
    void bob;
  }

  function drawWolf(wolf, camera, time) {
    const wx = wolf.x - camera.x;
    const wy = wolf.y - camera.y;
    const run = Math.sin(time * 12 + wolf.phase) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(wx, wy + 12, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6d6f78';
    ctx.beginPath();
    ctx.ellipse(wx, wy, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head, ears, snout.
    const facing = wolf.x < 640 ? 1 : -1;
    ctx.beginPath();
    ctx.arc(wx + facing * 18, wy - 4, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(wx + facing * 12, wy - 11);
    ctx.lineTo(wx + facing * 15, wy - 19);
    ctx.lineTo(wx + facing * 19, wy - 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a3b42';
    ctx.beginPath();
    ctx.ellipse(wx + facing * 26, wy - 2, 5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Eyes glow at night.
    ctx.fillStyle = '#ff4a3d';
    ctx.beginPath();
    ctx.arc(wx + facing * 19, wy - 6, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = '#6d6f78';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(wx - facing * 18, wy - 2);
    ctx.quadraticCurveTo(wx - facing * 30, wy - 8 + run, wx - facing * 28, wy + 4);
    ctx.stroke();
    // Health pips.
    if (wolf.health < WOLF.health) {
      ctx.fillStyle = '#c94a4a';
      ctx.fillRect(wx - 12, wy - 26, 24 * (wolf.health / WOLF.health), 3);
    }
  }

  function drawMotes(vale, camera, night) {
    const motes = night ? vale.fireflies : vale.leaves;
    for (const mote of motes) {
      const mx = mote.x - camera.x;
      const my = mote.y - camera.y;
      if (mx < 0 || mx > VIEW.width || my < 0 || my > VIEW.height) continue;
      if (night) {
        ctx.fillStyle = `rgba(190,255,140,${0.35 + 0.45 * Math.abs(Math.sin(mote.phase + mote.life))})`;
        ctx.beginPath();
        ctx.arc(mx, my, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(120,90,40,0.6)';
        ctx.beginPath();
        ctx.ellipse(mx, my, 4, 2, mote.phase, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawNightLight(vale, traveller, camera, daylight) {
    const darkness = 1 - daylight;
    if (darkness <= 0.02) return;
    // Campfire glow first, punched through the dark with lighter blending.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const structure of vale.structures) {
      if (structure.kind !== 'campfire') continue;
      const sx = structure.x - camera.x;
      const sy = structure.y - camera.y;
      const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, CRAFT.campfireLightRadius);
      glow.addColorStop(0, 'rgba(255,170,60,0.55)');
      glow.addColorStop(0.5, 'rgba(255,140,40,0.22)');
      glow.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx, sy, CRAFT.campfireLightRadius, 0, Math.PI * 2);
      ctx.fill();
    }
    // A small lantern glow follows the traveller after dark.
    const px = traveller.x - camera.x;
    const py = traveller.y - camera.y;
    const lamp = ctx.createRadialGradient(px, py, 8, px, py, 130);
    lamp.addColorStop(0, 'rgba(255,220,150,0.28)');
    lamp.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = lamp;
    ctx.beginPath();
    ctx.arc(px, py, 130, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Then the night itself, dimmed where the firelight already fell.
    ctx.fillStyle = `rgba(8,12,34,${darkness * 0.5})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawBar(x, y, width, height, fraction, fill, label, valueText) {
    ctx.fillStyle = 'rgba(12,18,12,0.78)';
    roundRect(x - 6, y - 6, width + 74, height + 12, 8);
    ctx.fill();
    ctx.fillStyle = '#2b2b2b';
    roundRect(x, y, width, height, 4);
    ctx.fill();
    ctx.fillStyle = fill;
    roundRect(x, y, Math.max(4, width * Math.max(0, Math.min(1, fraction))), height, 4);
    ctx.fill();
    ctx.fillStyle = '#f5f0e6';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + width + 8, y + height / 2 + 1);
    if (valueText) {
      ctx.textAlign = 'right';
      ctx.fillText(valueText, x + width - 4, y + height / 2 + 1);
    }
  }

  function roundRect(x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + width, y, x + width, y + height, radius);
    ctx.arcTo(x + width, y + height, x, y + height, radius);
    ctx.arcTo(x, y + height, x, y, radius);
    ctx.arcTo(x, y, x + width, y, radius);
    ctx.closePath();
  }

  function drawHud(state) {
    const traveller = state.traveller;
    const daylight = daylightFactor(state.vale.cycleSeconds);
    const night = isNightTime(state.vale.cycleSeconds);
    // Top-left: health and hunger.
    drawBar(18, 16, 210, 16, traveller.health / PLAYER.maxHealth, traveller.health > 30 ? '#58b368' : '#d64545', 'HP', `${Math.ceil(traveller.health)}`);
    drawBar(18, 46, 210, 16, traveller.hunger / PLAYER.maxHunger, traveller.hunger > 25 ? '#e8a13c' : '#d64545', 'FOOD', `${Math.ceil(traveller.hunger)}`);
    // Top-centre: day, time of day and the sun/moon arc.
    ctx.fillStyle = 'rgba(12,18,12,0.78)';
    roundRect(VIEW.width / 2 - 150, 10, 300, 42, 10);
    ctx.fill();
    const cycle = state.vale.cycleSeconds % CYCLE_SECONDS;
    const sunMoon = night ? '☾' : '☀';
    ctx.fillStyle = '#ffd76b';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(sunMoon, VIEW.width / 2 - 138, 32);
    ctx.fillStyle = '#f5f0e6';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(night ? `Night ${state.vale.day}` : `Day ${state.vale.day}`, VIEW.width / 2 - 108, 32);
    ctx.fillStyle = '#3a3a3a';
    ctx.fillRect(VIEW.width / 2 + 20, 24, 110, 8);
    ctx.fillStyle = night ? '#7a86c8' : '#ffd76b';
    ctx.fillRect(VIEW.width / 2 + 20, 24, 110 * (cycle / CYCLE_SECONDS), 8);
    ctx.fillStyle = '#f5f0e6';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`Survived ${traveller.nightsSurvived} night${traveller.nightsSurvived === 1 ? '' : 's'}`, VIEW.width / 2 + 140, 46);
    // Top-right: wolves abroad.
    if (state.wolves.length > 0) {
      ctx.fillStyle = 'rgba(60,10,10,0.85)';
      roundRect(VIEW.width - 168, 12, 150, 30, 8);
      ctx.fill();
      ctx.fillStyle = '#ffb3a0';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🐺 ${state.wolves.length} wolf${state.wolves.length === 1 ? '' : 'ves'} near!`, VIEW.width - 93, 28);
    }
    // Bottom-left: the pack — wood, stone, berries, meat.
    const pack = traveller.inventory;
    const slots = [
      { icon: '🪵', label: 'Wood', count: pack.wood },
      { icon: '🪨', label: 'Stone', count: pack.stone },
      { icon: '🫐', label: 'Berry', count: pack.berry },
      { icon: '🍖', label: 'Meat', count: pack.meat },
    ];
    ctx.fillStyle = 'rgba(12,18,12,0.78)';
    roundRect(14, VIEW.height - 62, 330, 48, 10);
    ctx.fill();
    slots.forEach((slot, index) => {
      const x = 28 + index * 80;
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(slot.icon, x, VIEW.height - 38);
      ctx.fillStyle = '#f5f0e6';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(`×${slot.count}`, x + 26, VIEW.height - 36);
      ctx.fillStyle = '#b8c4b0';
      ctx.font = '11px sans-serif';
      ctx.fillText(slot.label, x, VIEW.height - 22);
    });
    // Bottom-right: what the traveller can do right now.
    const fireCost = CRAFT.campfire;
    const shelterCost = CRAFT.shelter;
    const fireReady = pack.wood >= fireCost.wood && pack.stone >= fireCost.stone;
    const shelterReady = pack.wood >= shelterCost.wood && pack.stone >= shelterCost.stone;
    ctx.fillStyle = 'rgba(12,18,12,0.78)';
    roundRect(VIEW.width - 330, VIEW.height - 62, 316, 48, 10);
    ctx.fill();
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = fireReady ? '#ffd76b' : '#9aa48f';
    ctx.fillText(`[F] Campfire ${pack.wood}/${fireCost.wood}🪵 ${pack.stone}/${fireCost.stone}🪨`, VIEW.width - 318, VIEW.height - 40);
    ctx.fillStyle = shelterReady ? '#ffd76b' : '#9aa48f';
    ctx.fillText(`[G] Shelter ${pack.wood}/${shelterCost.wood}🪵 ${pack.stone}/${shelterCost.stone}🪨`, VIEW.width - 318, VIEW.height - 22);
    ctx.fillStyle = '#b8c4b0';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('[Q] Eat   [E] Gather   [Space] Swing', VIEW.width - 14, VIEW.height - 70);
    // Toast: the last thing that happened.
    if (state.toast !== null && state.toastUntil > state.vale.time) {
      ctx.fillStyle = 'rgba(12,18,12,0.82)';
      ctx.font = 'bold 15px sans-serif';
      const width = ctx.measureText(state.toast).width + 28;
      roundRect(VIEW.width / 2 - width / 2, 64, width, 32, 8);
      ctx.fill();
      ctx.fillStyle = '#ffe9b0';
      ctx.textAlign = 'center';
      ctx.fillText(state.toast, VIEW.width / 2, 81);
    }
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(10,16,10,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76b';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('EMBERVALE', VIEW.width / 2, 190);
    ctx.fillStyle = '#f5f0e6';
    ctx.font = 'italic 24px Georgia, serif';
    ctx.fillText('Survive the Long Night', VIEW.width / 2, 232);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#d8e2cc';
    ctx.fillText('Gather wood, stone and berries by day. Raise a campfire before dark.', VIEW.width / 2, 292);
    ctx.fillText('When the wolves come, keep the fire between you and them.', VIEW.width / 2, 318);
    ctx.fillStyle = '#ffd76b';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('WASD / Arrows — walk      E / Click — gather      Space — swing hatchet', VIEW.width / 2, 372);
    ctx.fillStyle = '#d8e2cc';
    ctx.font = '16px sans-serif';
    ctx.fillText('Q — eat      F — campfire      G — shelter      P — pause', VIEW.width / 2, 402);
    if (state.bestNights > 0) {
      ctx.fillStyle = '#ffd76b';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(`Best so far: ${state.bestNights} night${state.bestNights === 1 ? '' : 's'} survived`, VIEW.width / 2, 448);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    const blink = Math.sin(state.vale.time * 4) > -0.2;
    if (blink) ctx.fillText('Press Enter or click to begin', VIEW.width / 2, 510);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10,16,10,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5f0e6';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText('Paused', VIEW.width / 2, 330);
    ctx.font = '16px sans-serif';
    ctx.fillText('Press P to keep surviving', VIEW.width / 2, 372);
  }

  function drawOver(state) {
    ctx.fillStyle = 'rgba(16,8,10,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8a2a2';
    ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText('The vale claims another', VIEW.width / 2, 250);
    ctx.fillStyle = '#f5f0e6';
    ctx.font = '24px Georgia, serif';
    ctx.fillText('traveller…', VIEW.width / 2, 292);
    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = '#ffd76b';
    ctx.fillText(
      `You survived ${state.traveller.nightsSurvived} night${state.traveller.nightsSurvived === 1 ? '' : 's'} · gathered ${state.traveller.gathered} · built ${state.traveller.crafted}`,
      VIEW.width / 2, 352,
    );
    ctx.fillStyle = '#d8e2cc';
    ctx.font = '16px sans-serif';
    ctx.fillText('Press R to try again — the next dawn is yours to earn.', VIEW.width / 2, 402);
  }

  return {
    /** Paint one frame of the game for the given screen. */
    draw(state, screen) {
      const vale = state.vale;
      const camera = cameraFor(state.traveller);
      const daylight = daylightFactor(vale.cycleSeconds);
      const night = isNightTime(vale.cycleSeconds);
      drawGround(camera);
      drawPonds(vale, camera);
      drawFlowers(vale, camera, vale.time);
      const sorted = [...vale.resources, ...vale.structures].sort((a, b) => a.y - b.y);
      for (const entity of sorted) {
        if (entity.kind === 'campfire' || entity.kind === 'shelter') drawStructure(entity, camera, vale.time);
        else drawResource(entity, camera, vale.time);
      }
      for (const wolf of state.wolves) drawWolf(wolf, camera, vale.time);
      drawTraveller(state.traveller, camera, vale.time);
      drawMotes(vale, camera, night);
      drawNightLight(vale, state.traveller, camera, daylight);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state);
      if (screen === SCREEN_TITLE) drawTitle(state);
      if (screen === SCREEN_PAUSED) drawPaused();
      if (screen === SCREEN_OVER) drawOver(state);
      // A red flash when the traveller is hurt.
      if (state.traveller.hurtFlash > 0) {
        ctx.fillStyle = `rgba(200,40,40,${state.traveller.hurtFlash * 0.5})`;
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      }
    },
  };
}
