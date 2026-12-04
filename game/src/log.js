// The discovery log and the ship's resources: credits, fuel, hull, mission time.
// Every find is written here, and the HUD and the screenshots read from it.
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const SURVEY_SECONDS = 3;

export function createLog() {
  return {
    entries: [],
    credits: 0,
    fuel: FUEL_MAX,
    hull: HULL_MAX,
    time: 0,
    discoveries: 0,
  };
}

/** Mission clock as T+MM:SS. */
export function clockText(log) {
  const s = Math.floor(log.time);
  const m = Math.floor(s / 60);
  return `T+${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Add a line to the discovery log (newest first, keep the last 40). */
export function addLog(log, text) {
  log.entries.unshift({ at: clockText(log), text });
  if (log.entries.length > 40) log.entries.length = 40;
}

/** Record a scan: the planet's secret is revealed, worth a small finder fee. */
export function recordScan(log, planet) {
  planet.scanned = true;
  log.credits += 25;
  addLog(log, `Scanned ${planet.name} — ${planet.resource}`);
}

/** Record a completed survey: the big payout, and one more discovery. */
export function recordSurvey(log, planet) {
  planet.surveyed = true;
  planet.surveyProgress = 0;
  log.credits += planet.value;
  log.discoveries += 1;
  addLog(log, `Surveyed ${planet.name} — +${planet.value} cr`);
}

/** Refuelling at a depot or by scooping a gas giant. Quiet when called every frame. */
export function recordRefuel(log, amount, where, quiet = false) {
  const before = log.fuel;
  log.fuel = Math.min(FUEL_MAX, log.fuel + amount);
  const gained = Math.round(log.fuel - before);
  if (gained > 0 && !quiet) addLog(log, `Refuelled at ${where}: +${gained} fuel`);
  return gained;
}

/** Hull damage from an asteroid strike. */
export function recordDamage(log, amount) {
  log.hull = Math.max(0, log.hull - amount);
  addLog(log, `Hull strike! -${amount} hull integrity`);
}
