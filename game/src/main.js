// Astral Surveyor: the game loop, screens, nav-beacon steering and the shot scenes.
// Play: WASD/arrows thrust and steer, E scans and surveys, Space brakes, Shift boosts,
// click drops a nav beacon the ship steers to on its own. Chart all seven sites to win.
import { buildWorld, nearestPlanet, isCharted, SCAN_RANGE } from './world.js';
import { createLog, recordScan, recordSurvey, addLog } from './log.js';
import { createShip, stepShip, autopilotInput, missionScore } from './ship.js';
import { createInput, clearPressed } from './input.js';
import { createSfx } from './audio.js';
import { render, VIEW_W, VIEW_H, SCREEN_TITLE, SCREEN_PLAY, SCREEN_CHARTED, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const SEED = 20261204;

const state = {
  seed: SEED,
  world: buildWorld(SEED),
  log: createLog(),
  ship: null,
  screen: SCREEN_TITLE,
  view: { x: 0, y: 0, beacon: null },
  effects: { scanPulse: null, banner: null, surveying: null },
  navTarget: null,
  time: 0,
};
state.ship = createShip(state.world);
state.view = { x: state.ship.x, y: state.ship.y, beacon: null };

const input = createInput(canvas);
const sfx = createSfx();

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function announce(text) {
  statusEl.textContent = text;
}

/** Turn a screen-space click into a world-space nav beacon. */
function screenToWorld(sx, sy) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = VIEW_W / rect.width;
  const scaleY = VIEW_H / rect.height;
  const camX = Math.max(0, Math.min(state.world.width - VIEW_W, state.view.x - VIEW_W / 2));
  const camY = Math.max(0, Math.min(state.world.height - VIEW_H, state.view.y - VIEW_H / 2));
  return { x: camX + sx * scaleX, y: camY + sy * scaleY };
}

/** Steer toward the nav beacon like the autopilot does, then hand back control. */
function beaconInput() {
  const b = state.navTarget;
  const ship = state.ship;
  const out = { thrust: false, left: false, right: false, brake: false, boost: false, scan: false, survey: false };
  if (!b) return null;
  const dx = b.x - ship.x;
  const dy = b.y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 60) {
    state.navTarget = null;
    state.view.beacon = null;
    return out;
  }
  const want = Math.atan2(dy, dx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (diff > 0.12) out.right = true;
  else if (diff < -0.12) out.left = true;
  if (dist > 120 && Math.abs(diff) < 0.5) out.thrust = true;
  else if (Math.hypot(ship.vx, ship.vy) > 70) out.brake = true;
  return out;
}

function applyEvent(event) {
  if (!event) return;
  if (event.scanned) {
    recordScan(state.log, event.scanned);
    state.effects.scanPulse = { x: event.scanned.x, y: event.scanned.y, r: 40 };
    announce(`Scanned ${event.scanned.name}: ${event.scanned.resource}, worth ${event.scanned.value} credits.`);
  }
  if (event.surveyed) {
    recordSurvey(state.log, event.surveyed);
    state.effects.banner = { text: `✦ ${event.surveyed.resource} secured — +${event.surveyed.value} cr`, t: 3 };
    sfx.discover();
    announce(`Surveyed ${event.surveyed.name}: ${event.surveyed.resource} secured, ${event.surveyed.value} credits.`);
    if (isCharted(state.world)) {
      state.screen = SCREEN_CHARTED;
      announce(`Sector charted. Final score ${missionScore(state.log, state.world)}.`);
    }
  }
  if (event.surveying) state.effects.surveying = event.surveying;
  else state.effects.surveying = null;
}

function step(dt) {
  state.time += dt;
  if (state.effects.scanPulse) {
    state.effects.scanPulse.r += dt * 320;
    if (state.effects.scanPulse.r > SCAN_RANGE) state.effects.scanPulse = null;
  }
  if (state.effects.banner) {
    state.effects.banner.t -= dt;
    if (state.effects.banner.t <= 0) state.effects.banner = null;
  }
  if (state.screen !== SCREEN_PLAY) return;

  state.log.time += dt;

  // Clicks: on the title screen they launch; in flight they drop a nav beacon.
  if (input.pressed.click || input.pressed.enter) {
    sfx.unlock();
    sfx.click();
    if (input.beacon) {
      const w = screenToWorld(input.beacon.sx, input.beacon.sy);
      state.navTarget = w;
      state.view.beacon = w;
      input.beacon = null;
    }
  }
  if (input.pressed.r) restart();

  // Keyboard steering, or the beacon's autopilot when one is set.
  let drive = { thrust: input.thrust, left: input.left, right: input.right, brake: input.brake, boost: input.boost, scan: input.scan, survey: input.survey };
  const beaconDrive = beaconInput();
  if (beaconDrive && (input.thrust || input.left || input.right)) {
    // Any manual key cancels the beacon.
    state.navTarget = null;
    state.view.beacon = null;
  } else if (beaconDrive) {
    drive = { ...drive, ...beaconDrive, scan: input.scan, survey: input.survey };
  }

  const event = stepShip(state.ship, drive, state.world, state.log, dt, sfx);
  if (!state.ship.thrusting) sfx.idle();
  applyEvent(event);

  // Refuel note when the tanks fill back up at a depot.
  const station = state.world.planets.find((p) => p.kind === 'station');
  if (state.log.fuel >= 99.5 && Math.hypot(station.x - state.ship.x, station.y - state.ship.y) - station.radius < 110) {
    if (!state._refuelNoted) {
      addLog(state.log, 'Tanks full at Orun Station.');
      state._refuelNoted = true;
    }
  } else {
    state._refuelNoted = false;
  }

  // Camera follows the ship.
  state.view.x = state.ship.x;
  state.view.y = state.ship.y;

  if (state.log.hull <= 0) {
    state.screen = SCREEN_OVER;
    announce('Hull lost. Press R to launch a fresh survey.');
  }
  clearPressed(input);
}

function restart() {
  state.world = buildWorld(SEED);
  state.log = createLog();
  state.ship = createShip(state.world);
  state.screen = SCREEN_PLAY;
  state.view = { x: state.ship.x, y: state.ship.y, beacon: null };
  state.effects = { scanPulse: null, banner: null, surveying: null };
  state.navTarget = null;
  addLog(state.log, 'Launched from Orun Station — chart the Veyl Sector.');
  announce('Launched. Chart the Veyl Sector.');
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  render(ctx, state.view, state.world, state.ship, state.log, state.screen, state.effects, state.time);
  requestAnimationFrame(frame);
}

// Screenshot scenes: ?shot=start|play|survey|end&seed=N renders one fixed frame.
const params = new URLSearchParams(location.search);
if (params.has('shot')) {
  const seed = Number(params.get('seed') || SEED);
  state.seed = seed;
  state.screen = stageShot(params.get('shot'), state);
  state.time = 1;
  render(ctx, state.view, state.world, state.ship, state.log, state.screen, state.effects, state.time);
  document.title = `Astral Surveyor — shot ${params.get('shot')}`;
} else {
  addLog(state.log, 'Launched from Orun Station — chart the Veyl Sector.');
  window.addEventListener('keydown', (e) => {
    if (state.screen === SCREEN_TITLE && (e.key === 'Enter' || e.key === ' ')) {
      sfx.unlock();
      state.screen = SCREEN_PLAY;
      announce('Launched. Chart the Veyl Sector.');
    }
    if ((state.screen === SCREEN_CHARTED || state.screen === SCREEN_OVER) && e.key.toLowerCase() === 'r') restart();
  });
  canvas.addEventListener('mousedown', () => {
    if (state.screen === SCREEN_TITLE) {
      sfx.unlock();
      state.screen = SCREEN_PLAY;
    }
  });
  requestAnimationFrame(frame);
}
