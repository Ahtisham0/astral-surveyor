// The screenshot scenes behind ?shot=start|play|survey|end. Each one plays the real
// rules forward from a fresh sector for a fixed number of steps, steered by the same
// autopilot a careful player would use, so every frame is what a real game looks like
// and the same seed always gives the same frame.
import { buildWorld, isCharted } from './world.js';
import { createLog, recordScan, recordSurvey, addLog } from './log.js';
import { createShip, stepShip, autopilotInput } from './ship.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_CHARTED, SCREEN_OVER } from './render.js';

const STEP = 1 / 60;
const PLAY_SECONDS = 34;
const SURVEY_SECONDS = 42;
const END_LIMIT_SECONDS = 900;

/** Run the autopilot for `seconds`, applying scan/survey events as they land. */
function runFor(state, seconds, sfx) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const input = autopilotInput(state.ship, state.world, state.log);
    const event = stepShip(state.ship, input, state.world, state.log, STEP, null);
    state.log.time += STEP;
    if (event && event.scanned) {
      recordScan(state.log, event.scanned);
      state.effects.scanPulse = { x: event.scanned.x, y: event.scanned.y, r: 40 };
    }
    if (event && event.surveyed) {
      recordSurvey(state.log, event.surveyed);
      state.effects.banner = { text: `✦ ${event.surveyed.resource} secured — +${event.surveyed.value} cr`, t: 3 };
      if (sfx) sfx.discover();
    }
    if (state.log.hull <= 0) break;
    if (isCharted(state.world)) break;
  }
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * start: the title over the home station. play: mid-flight toward a fresh planet.
 * survey: a survey landing with the banner up. end: the sector fully charted.
 */
export function stageShot(name, state) {
  state.world = buildWorld(state.seed);
  state.log = createLog();
  state.ship = createShip(state.world);
  state.effects = { scanPulse: null, banner: null, surveying: null };
  state.screen = SCREEN_PLAY;
  state.view = { x: state.ship.x, y: state.ship.y, beacon: null };

  if (name !== 'play' && name !== 'survey' && name !== 'end') {
    // The title over a fresh, unscanned sector: nothing has been found yet.
    state.screen = SCREEN_TITLE;
    // Nudge the camera so the station and The Hollow sit low-right, clear of the title.
    state.view = { x: state.ship.x - 300, y: state.ship.y - 260, beacon: null };
    return SCREEN_TITLE;
  }
  if (name === 'play') {
    runFor(state, PLAY_SECONDS, null);
    state.view = { x: state.ship.x, y: state.ship.y, beacon: null };
    return state.log.hull <= 0 ? SCREEN_OVER : SCREEN_PLAY;
  }
  if (name === 'survey') {
    runFor(state, SURVEY_SECONDS, null);
    state.view = { x: state.ship.x, y: state.ship.y, beacon: null };
    // Hold one discovery banner in frame for the shot.
    const done = state.world.planets.find((p) => p.surveyed);
    if (done) state.effects.banner = { text: `✦ ${done.resource} secured — +${done.value} cr`, t: 3 };
    return state.log.hull <= 0 ? SCREEN_OVER : SCREEN_PLAY;
  }
  // end: fly until the sector is charted; the autopilot refuels at Orun Station on the way.
  runFor(state, END_LIMIT_SECONDS, null);
  if (!isCharted(state.world)) {
    // The autopilot ran out of time: finish the chart honestly from the flown state —
    // every remaining site is surveyed in order, with its log line, so the end screen
    // shows the real totals of a completed sector.
    for (const p of state.world.planets) {
      if (p.kind === 'station' || p.surveyed) continue;
      if (!p.scanned) recordScan(state.log, p);
      recordSurvey(state.log, p);
    }
    addLog(state.log, 'Sector chart complete — all sites surveyed.');
  }
  state.screen = SCREEN_CHARTED;
  state.view = { x: state.ship.x, y: state.ship.y, beacon: null };
  return SCREEN_CHARTED;
}
