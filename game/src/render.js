// Every pixel of Astral Surveyor: the starfield, nebulae, planets, the Wayfinder,
// thrust and scan effects, the HUD (credits, fuel, hull, time), the discovery log,
// the sector minimap, and the title / charted / lost screens.
import { surveyedCount, isCharted, SCAN_RANGE } from './world.js';
import { clockText, FUEL_MAX, HULL_MAX } from './log.js';
import { missionScore } from './ship.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_CHARTED = 'charted';
export const SCREEN_OVER = 'over';

export const VIEW_W = 1280;
export const VIEW_H = 720;

function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function drawPlanet(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(0, 0, p.radius * 0.8, 0, 0, p.radius * 1.5);
  glow.addColorStop(0, p.color + '44');
  glow.addColorStop(1, p.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius * 1.5, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  const body = ctx.createRadialGradient(-p.radius * 0.35, -p.radius * 0.35, p.radius * 0.1, 0, 0, p.radius);
  body.addColorStop(0, lighten(p.color));
  body.addColorStop(0.7, p.color);
  body.addColorStop(1, '#0a0d18');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
  ctx.fill();
  // Craters and surface marks.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (const c of p.craters) {
    ctx.beginPath();
    ctx.arc(Math.cos(c.a) * c.d * p.radius, Math.sin(c.a) * c.d * p.radius, c.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Gas giant bands and moons.
  if (p.kind === 'gas giant') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 5;
    for (const off of [-0.35, 0.05, 0.4]) {
      ctx.beginPath();
      ctx.ellipse(0, off * p.radius, p.radius * 0.96, p.radius * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.7, p.radius * 0.32, -0.18, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (p.kind === 'station') {
    ctx.strokeStyle = '#bfffe0';
    ctx.lineWidth = 2;
    ctx.strokeRect(-p.radius * 0.7, -8, p.radius * 1.4, 16);
    ctx.beginPath();
    ctx.moveTo(0, -p.radius);
    ctx.lineTo(0, p.radius);
    ctx.stroke();
  }
  if (p.kind === 'anomaly') {
    const pulse = 1 + 0.08 * Math.sin(time * 2.4);
    ctx.strokeStyle = '#d9b8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 1.25 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 0.55, time, time + Math.PI * 1.2);
    ctx.stroke();
  }
  ctx.restore();

  // Name tag + state ring, drawn in world space.
  ctx.save();
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(220,232,255,0.9)';
  ctx.fillText(p.name.toUpperCase(), p.x, p.y - p.radius - 14);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = p.surveyed ? '#7dd8a8' : p.scanned ? '#ffd479' : 'rgba(160,175,205,0.75)';
  ctx.fillText(
    p.kind === 'station' ? 'FUEL DEPOT — dock to refuel'
      : p.surveyed ? `✓ SURVEYED — ${p.resource}`
      : p.scanned ? `◉ SCANNED — ${p.resource} · ${p.value} cr`
      : '? UNSCANNED — fly close and press E',
    p.x, p.y + p.radius + 20,
  );
  ctx.restore();
}

function lighten(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + 70);
  const g = Math.min(255, ((n >> 8) & 255) + 70);
  const b = Math.min(255, (n & 255) + 70);
  return `rgb(${r},${g},${b})`;
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  // Engine trail.
  for (const t of ship.trail) {
    if (t.life <= 0) continue;
    ctx.globalAlpha = Math.max(0, t.life) * 0.5;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(t.x - ship.x, t.y - ship.y, 3.5 * t.life + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.rotate(ship.angle);
  // Flame when thrusting.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 42) * 5 + (ship.boosting ? 10 : 0);
    const flame = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
    flame.addColorStop(0, '#ffe08a');
    flame.addColorStop(0.5, '#ff9a3d');
    flame.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-13 - flick, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }
  // The Wayfinder: a swept survey hull with a glass canopy and twin survey pods.
  ctx.fillStyle = '#dfe8ff';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7dd8ff';
  ctx.beginPath();
  ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5a5a';
  ctx.fillRect(-14, -3, 3, 6);
  ctx.restore();
}

function drawHud(ctx, log, world, ship, effects, screen) {
  const done = surveyedCount(world);
  const total = world.planets.filter((p) => p.kind !== 'station').length;
  // Top bar.
  ctx.fillStyle = 'rgba(4,8,20,0.72)';
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.strokeStyle = 'rgba(125,216,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, 64.5);
  ctx.lineTo(VIEW_W, 64.5);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd479';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText(`◈ ${log.credits.toLocaleString('en-US')} cr`, 18, 30);
  ctx.fillStyle = '#dce8ff';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(`SITES SURVEYED  ${done}/${total}`, 18, 52);
  ctx.fillText(`DISCOVERIES  ${log.discoveries}`, 220, 52);
  ctx.fillText(`SECTOR  VEYL — ${clockText(log)}`, 220, 30);
  // Fuel and hull bars.
  ctx.fillStyle = '#dce8ff';
  ctx.fillText('FUEL', 560, 30);
  bar(ctx, 610, 18, 170, 12, log.fuel / FUEL_MAX, log.fuel < 25 ? '#ff6b6b' : '#ffb347', 'rgba(255,255,255,0.12)');
  ctx.fillText('HULL', 560, 52);
  bar(ctx, 610, 40, 170, 12, log.hull / HULL_MAX, log.hull < 30 ? '#ff6b6b' : '#7dd8a8', 'rgba(255,255,255,0.12)');
  ctx.fillText(`SCORE  ${missionScore(log, world).toLocaleString('en-US')}`, 830, 30);
  ctx.fillStyle = '#9fb2d8';
  ctx.fillText('WASD thrust · E scan/survey · SPACE brake · SHIFT boost', 830, 52);

  // Discovery log, right side.
  const lx = VIEW_W - 336;
  ctx.fillStyle = 'rgba(4,8,20,0.72)';
  ctx.fillRect(lx, 78, 320, 208);
  ctx.strokeStyle = 'rgba(125,216,255,0.35)';
  ctx.strokeRect(lx + 0.5, 78.5, 320, 208);
  ctx.fillStyle = '#7dd8ff';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('▤ DISCOVERY LOG', lx + 12, 100);
  ctx.font = '12px system-ui, sans-serif';
  const shown = log.entries.slice(0, 8);
  shown.forEach((e, i) => {
    ctx.fillStyle = i === 0 ? '#ffffff' : 'rgba(220,232,255,0.75)';
    const text = e.text.length > 46 ? `${e.text.slice(0, 45)}…` : e.text;
    ctx.fillText(`${e.at}  ${text}`, lx + 12, 122 + i * 19, 296);
  });
  if (shown.length === 0) {
    ctx.fillStyle = 'rgba(160,175,205,0.8)';
    ctx.fillText('No finds yet — fly to a planet and press E.', lx + 12, 122);
  }

  // Survey progress ring text near the ship is drawn in world space; here the banner.
  if (effects.banner && effects.banner.t > 0) {
    const a = Math.min(1, effects.banner.t * 2);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(4,8,20,0.8)';
    ctx.font = '700 17px system-ui, sans-serif';
    const w = ctx.measureText(effects.banner.text).width + 48;
    ctx.fillRect((VIEW_W - w) / 2, 84, w, 40);
    ctx.strokeStyle = '#ffd479';
    ctx.strokeRect((VIEW_W - w) / 2 + 0.5, 84.5, w, 40);
    ctx.fillStyle = '#ffd479';
    ctx.textAlign = 'center';
    ctx.fillText(effects.banner.text, VIEW_W / 2, 110);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  // Low fuel warning, only while flying.
  if (log.fuel < 25 && screen === SCREEN_PLAY) {
    const blink = Math.sin(Date.now() / 240) > 0 ? 1 : 0.35;
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#ff6b6b';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ LOW FUEL — dock at Orun Station or scoop Vonn Prime', VIEW_W / 2, VIEW_H - 24);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}

function drawMinimap(ctx, world, ship) {
  const mw = 190;
  const mh = 124;
  const mx = VIEW_W - mw - 16;
  const my = VIEW_H - mh - 16;
  ctx.fillStyle = 'rgba(4,8,20,0.72)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = 'rgba(125,216,255,0.35)';
  ctx.strokeRect(mx + 0.5, my + 0.5, mw, mh);
  const sx = mw / world.width;
  const sy = mh / world.height;
  for (const p of world.planets) {
    ctx.fillStyle = p.surveyed ? '#7dd8a8' : p.scanned ? '#ffd479' : p.color;
    ctx.beginPath();
    ctx.arc(mx + p.x * sx, my + p.y * sy, p.kind === 'gas giant' ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx + ship.x * sx, my + ship.y * sy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.arc(mx + ship.x * sx, my + ship.y * sy, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#9fb2d8';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('SECTOR MAP', mx + 6, my + 14);
}

function drawScreenOverlay(ctx, screen, log, world) {
  if (screen === SCREEN_TITLE) {
    ctx.fillStyle = 'rgba(3,5,14,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7dd8ff';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('THE CARTOGRAPHERS’ GUILD PRESENTS', VIEW_W / 2, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 64px system-ui, sans-serif';
    ctx.fillText('ASTRAL SURVEYOR', VIEW_W / 2, 224);
    ctx.fillStyle = '#ffd479';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText('Chart the Veyl Sector', VIEW_W / 2, 262);
    ctx.fillStyle = '#dce8ff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Eight sites wait out there — scan them, survey them, and bring the sector home.', VIEW_W / 2, 306);
    ctx.fillText('Fuel burns when you thrust and drifting is free: plan every route.', VIEW_W / 2, 332);
    ctx.fillText('Refuel at Orun Station or scoop helium-3 from Vonn Prime. Mind the asteroids.', VIEW_W / 2, 358);
    ctx.fillStyle = '#7dd8ff';
    ctx.font = '700 20px system-ui, sans-serif';
    const pulse = 0.7 + 0.3 * Math.sin(Date.now() / 350);
    ctx.globalAlpha = pulse;
    ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW_W / 2, 430);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#9fb2d8';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — thrust & steer · E — scan / survey · SPACE — brake · SHIFT — boost · mouse click — nav beacon', VIEW_W / 2, 472);
    ctx.textAlign = 'left';
  }
  if (screen === SCREEN_CHARTED) {
    ctx.fillStyle = 'rgba(3,5,14,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7dd8a8';
    ctx.font = '800 52px system-ui, sans-serif';
    ctx.fillText('★ SECTOR CHARTED ★', VIEW_W / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText(`Every site surveyed in ${clockText(log)} — the Veyl Sector is yours, Surveyor.`, VIEW_W / 2, 300);
    ctx.fillStyle = '#ffd479';
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillText(`FINAL SCORE  ${missionScore(log, world).toLocaleString('en-US')}   ·   ${log.credits.toLocaleString('en-US')} cr banked`, VIEW_W / 2, 350);
    ctx.fillStyle = '#dce8ff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Keep flying to beat your score — or press R to chart the sector again.', VIEW_W / 2, 400);
    ctx.textAlign = 'left';
  }
  if (screen === SCREEN_OVER) {
    ctx.fillStyle = 'rgba(20,3,5,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6b6b';
    ctx.font = '800 52px system-ui, sans-serif';
    ctx.fillText('HULL LOST', VIEW_W / 2, 260);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(`The Wayfinder broke apart after ${surveyedCount(world)} sites surveyed and ${log.credits.toLocaleString('en-US')} cr found.`, VIEW_W / 2, 310);
    ctx.fillStyle = '#dce8ff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('The Guild recovers your charts. Press R to launch a fresh survey.', VIEW_W / 2, 350);
    ctx.textAlign = 'left';
  }
}

/** Draw one frame. `view` carries the camera {x, y}; `effects` carries scan pulses and banners. */
export function render(ctx, view, world, ship, log, screen, effects, time) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const camX = Math.max(0, Math.min(world.width - VIEW_W, view.x - VIEW_W / 2));
  const camY = Math.max(0, Math.min(world.height - VIEW_H, view.y - VIEW_H / 2));
  ctx.save();
  ctx.translate(-camX, -camY);

  // Nebulae, then parallax star layers.
  for (const n of world.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.color + '55');
    g.addColorStop(1, n.color + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of world.stars) {
    const par = 1 - s.layer * 0.18;
    const x = camX * (1 - par) + s.x * par;
    const y = camY * (1 - par) + s.y * par;
    const tw = 0.5 + 0.5 * Math.sin(time * 1.5 + s.tw);
    ctx.globalAlpha = 0.35 + 0.65 * tw * (1 - s.layer * 0.2);
    ctx.fillStyle = s.layer === 0 ? '#ffffff' : '#bcd0ff';
    ctx.beginPath();
    ctx.arc(x, y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Sector edge.
  ctx.strokeStyle = 'rgba(125,216,255,0.25)';
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(20, 20, world.width - 40, world.height - 40);
  ctx.setLineDash([]);

  for (const p of world.planets) drawPlanet(ctx, p, time);

  // Asteroids.
  ctx.fillStyle = '#6f7480';
  for (const rock of world.asteroids) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    rock.verts.forEach((v, i) => {
      const px = Math.cos(v.a) * rock.radius * v.d;
      const py = Math.sin(v.a) * rock.radius * v.d;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.stroke();
    ctx.restore();
  }

  // Nav beacon.
  if (view.beacon) {
    ctx.strokeStyle = '#7dd8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(view.beacon.x, view.beacon.y, 12 + 3 * Math.sin(time * 5), 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(view.beacon.x - 18, view.beacon.y);
    ctx.lineTo(view.beacon.x + 18, view.beacon.y);
    ctx.moveTo(view.beacon.x, view.beacon.y - 18);
    ctx.lineTo(view.beacon.x, view.beacon.y + 18);
    ctx.stroke();
  }

  // Scan pulse.
  if (effects.scanPulse) {
    const p = effects.scanPulse;
    const r = p.r;
    ctx.strokeStyle = `rgba(125,216,255,${Math.max(0, 1 - r / SCAN_RANGE)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawShip(ctx, ship, time);

  // Survey progress arc above the ship.
  const near = effects.surveying;
  if (near) {
    ctx.strokeStyle = '#ffd479';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 34, -Math.PI / 2, -Math.PI / 2 + near.surveyProgress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd479';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SURVEYING ${near.name.toUpperCase()}…`, ship.x, ship.y - 46);
    ctx.textAlign = 'left';
  }

  ctx.restore();

  // Screen-space HUD and overlays.
  if (screen !== SCREEN_TITLE) {
    drawHud(ctx, log, world, ship, effects, screen);
    drawMinimap(ctx, world, ship);
    if (screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(159,178,216,0.8)';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('Click a point in space to set a nav beacon', 18, VIEW_H - 24);
    }
  }
  drawScreenOverlay(ctx, screen, log, world);
}
