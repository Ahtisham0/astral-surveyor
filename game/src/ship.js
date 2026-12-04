// The survey ship SS Wayfinder: thrust, drift and the autopilot the screenshots steer with.
// Thrust burns fuel; drifting is free — so every route is a decision.
import { nearestPlanet, surveyedCount } from './world.js';
import { SURVEY_SECONDS, recordRefuel, recordDamage } from './log.js';

export const THRUST = 260;
export const BOOST_MULT = 1.8;
export const TURN_RATE = 3.4;
export const FUEL_BURN = 1.5; // fuel per second at full thrust
export const BOOST_BURN = 3.0;
export const DRAG = 0.35; // gentle drag so the ship settles, never stops dead

export function createShip(world) {
  const station = world.planets.find((p) => p.kind === 'station');
  return {
    x: station.x + station.radius + 90,
    y: station.y,
    vx: 0, vy: 0,
    angle: 0,
    thrusting: false,
    boosting: false,
    invuln: 0, // seconds of grace after a hull strike, so one rock cannot shred the ship
    trail: [],
  };
}

/** One physics step. `input` carries thrust/turn/brake/scan/survey; `log` and `world` take the effects. */
export function stepShip(ship, input, world, log, dt, sfx) {
  ship.invuln = Math.max(0, ship.invuln - dt);
  if (input.left) ship.angle -= TURN_RATE * dt;
  if (input.right) ship.angle += TURN_RATE * dt;

  const wantThrust = input.thrust && log.fuel > 0;
  ship.thrusting = wantThrust;
  ship.boosting = wantThrust && input.boost && log.fuel > 0;
  if (wantThrust) {
    const power = THRUST * (ship.boosting ? BOOST_MULT : 1);
    ship.vx += Math.cos(ship.angle) * power * dt;
    ship.vy += Math.sin(ship.angle) * power * dt;
    log.fuel = Math.max(0, log.fuel - (ship.boosting ? BOOST_BURN : FUEL_BURN) * dt);
    if (sfx) sfx.thrust(ship.boosting);
  }
  if (input.brake) {
    ship.vx *= Math.max(0, 1 - 2.2 * dt);
    ship.vy *= Math.max(0, 1 - 2.2 * dt);
  }

  // Drift: velocity decays only slightly, so the ship keeps gliding.
  const drag = Math.max(0, 1 - DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(30, Math.min(world.width - 30, ship.x));
  ship.y = Math.max(30, Math.min(world.height - 30, ship.y));
  if (ship.x === 30 || ship.x === world.width - 30) ship.vx *= -0.4;
  if (ship.y === 30 || ship.y === world.height - 30) ship.vy *= -0.4;

  // Engine trail for the renderer.
  ship.trail.unshift({ x: ship.x, y: ship.y, a: ship.angle, life: 1 });
  if (ship.trail.length > 26) ship.trail.length = 26;
  for (const t of ship.trail) t.life -= dt * 1.6;

  // Asteroids: a glancing hit bounces the ship and dents the hull. The grace window
  // after a hit stops one rock from shredding the hull frame after frame.
  for (const rock of world.asteroids) {
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < rock.radius + 14) {
      const push = 260;
      const nx = (ship.x - rock.x) / (d || 1);
      const ny = (ship.y - rock.y) / (d || 1);
      ship.vx += nx * push - ny * 60;
      ship.vy += ny * push + nx * 60;
      ship.x += nx * (rock.radius + 18 - d);
      ship.y += ny * (rock.radius + 18 - d);
      if (ship.invuln <= 0) {
        ship.invuln = 1.5;
        recordDamage(log, 6);
        if (sfx) sfx.thud();
      }
      break;
    }
  }

  // Refuel: docked slow at Orun Station, or scooping inside Vonn Prime's cloud bands.
  const station = world.planets.find((p) => p.kind === 'station');
  const giant = world.planets.find((p) => p.kind === 'gas giant');
  const nearStation = Math.hypot(station.x - ship.x, station.y - ship.y) - station.radius;
  const nearGiant = Math.hypot(giant.x - ship.x, giant.y - ship.y) - giant.radius;
  if (nearStation < 110 && Math.hypot(ship.vx, ship.vy) < 140) recordRefuel(log, 30 * dt, 'Orun Station', true);
  if (nearGiant < 60 && nearGiant > -40) recordRefuel(log, 12 * dt, 'Vonn Prime scoop', true);

  // Scanning and surveying the nearest site in range.
  const near = nearestPlanet(world, ship.x, ship.y, 260);
  if (near && input.scan && !near.scanned && near.kind !== 'station') {
    // A scan is instant here; the renderer's pulse shows it landing.
    if (sfx) sfx.scan();
    return { scanned: near };
  }
  if (near && input.survey && near.scanned && !near.surveyed && near.kind !== 'station') {
    near.surveyProgress += dt / SURVEY_SECONDS;
    if (near.surveyProgress >= 1) return { surveyed: near };
    return { surveying: near };
  }
  if (near) near.surveyProgress = Math.max(0, near.surveyProgress - dt * 0.5);
  return null;
}

/**
 * The screenshot autopilot: steer at the nearest unsurveyed site, scan it, survey it,
 * and swing by Orun Station when fuel runs low. It plays the real rules, no shortcuts.
 */
export function autopilotInput(ship, world, log) {
  const input = { thrust: false, left: false, right: false, brake: false, boost: false, scan: false, survey: false };
  // Dodge first: a rock dead ahead gets a hard steer around it, whatever the route.
  let nearestRock = null;
  let nearestRockD = 200;
  for (const rock of world.asteroids) {
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y) - rock.radius;
    if (d < nearestRockD) { nearestRockD = d; nearestRock = rock; }
  }
  if (nearestRock) {
    const away = Math.atan2(ship.y - nearestRock.y, ship.x - nearestRock.x);
    let diff = away - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (diff > 0.12) input.right = true;
    else if (diff < -0.12) input.left = true;
    if (Math.abs(diff) < 0.6) input.thrust = true;
    return input;
  }
  let target = null;
  if (log.fuel < 35) {
    target = world.planets.find((p) => p.kind === 'station');
  } else {
    let bestD = Infinity;
    for (const p of world.planets) {
      if (p.kind === 'station' || p.surveyed) continue;
      const d = Math.hypot(p.x - ship.x, p.y - ship.y);
      if (d < bestD) { bestD = d; target = p; }
    }
    if (!target) target = world.planets.find((p) => p.kind === 'station');
  }
  if (!target) return input;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.atan2(dy, dx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (diff > 0.12) input.right = true;
  else if (diff < -0.12) input.left = true;
  const speed = Math.hypot(ship.vx, ship.vy);
  const stopDist = target.radius + 150;
  if (dist > stopDist && Math.abs(diff) < 0.5) {
    input.thrust = true;
    input.boost = dist > 900 && log.fuel > 45;
  } else if (speed > 60) {
    input.brake = true;
  }
  const edge = Math.hypot(target.x - ship.x, target.y - ship.y) - target.radius;
  if (target.kind !== 'station' && edge < 240) {
    if (!target.scanned) input.scan = true;
    else if (!target.surveyed) input.survey = true;
  }
  return input;
}

/** Mission score: credits, plus 50 per discovery, plus a time bonus while the sector is fresh. */
export function missionScore(log, world) {
  const timeBonus = Math.max(0, 600 - Math.floor(log.time));
  return log.credits + surveyedCount(world) * 50 + timeBonus;
}
