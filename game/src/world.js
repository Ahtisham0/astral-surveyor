// The Veyl Sector: planets, stations, asteroid fields and anomalies worth reaching.
// One fixed layout per seed; the same seed always builds the same sector.
import { makeRng, range, pick } from './random.js';

export const WORLD_WIDTH = 6400;
export const WORLD_HEIGHT = 4200;
export const SCAN_RANGE = 260;
export const SURVEY_RANGE = 200;

const PLANET_DEFS = [
  { name: 'Thessa', kind: 'rocky', color: '#c98a4b', radius: 64, resource: 'Ferric Ore', value: 140, blurb: 'rust-red mesas, rich in ferric ore' },
  { name: 'Mirell', kind: 'ocean', color: '#3f8fd2', radius: 72, resource: 'Xenocrystal Vein', value: 320, blurb: 'shallow seas hiding xenocrystal reefs' },
  { name: 'Kael-9', kind: 'desert', color: '#d8b25e', radius: 58, resource: 'Relic of the First Cartographers', value: 520, blurb: 'a buried relic, older than the sector charts' },
  { name: 'Vonn Prime', kind: 'gas giant', color: '#c98bb0', radius: 118, resource: 'Helium-3 Scoop', value: 260, blurb: 'scoop helium-3 from the cloud bands' },
  { name: 'Ilya', kind: 'ice', color: '#a8d8e8', radius: 60, resource: 'Helium-3 Ice', value: 240, blurb: 'frozen helium-3 under blue ice' },
  { name: 'Sable Drift', kind: 'asteroid field', color: '#8a8f98', radius: 90, resource: 'Platinum Nodules', value: 380, blurb: 'platinum nodules tumbling in the drift' },
  { name: 'Orun Station', kind: 'station', color: '#7dd8a8', radius: 46, resource: 'Fuel Depot', value: 0, blurb: 'refuel and repair, free for surveyors' },
  { name: 'The Hollow', kind: 'anomaly', color: '#b78af0', radius: 52, resource: 'The Hollow Signal', value: 700, blurb: 'a signal that answers back — chart it last' },
];

/** Build a fresh sector from a seed. Planets sit on a fixed ring of waypoints so routes stay fair. */
export function buildWorld(seed) {
  const rng = makeRng(seed);
  const planets = PLANET_DEFS.map((def, i) => {
    const angle = (i / PLANET_DEFS.length) * Math.PI * 2 - Math.PI / 2;
    const dist = 1250 + (i % 3) * 420;
    const x = WORLD_WIDTH / 2 + Math.cos(angle) * dist * 1.35;
    const y = WORLD_HEIGHT / 2 + Math.sin(angle) * dist * 0.85;
    return {
      ...def,
      x: Math.max(220, Math.min(WORLD_WIDTH - 220, x)),
      y: Math.max(220, Math.min(WORLD_HEIGHT - 220, y)),
      scanned: false,
      surveyed: false,
      surveyProgress: 0,
      code: `VX-${1000 + Math.floor(rng() * 9000)}`,
      moons: def.kind === 'gas giant' ? 2 : rng() < 0.4 ? 1 : 0,
      craters: Array.from({ length: 9 }, () => ({ a: rng() * Math.PI * 2, d: rng() * 0.7, r: range(rng, 3, 9) })),
    };
  });

  // Asteroid belts: drifting rocks between the inner planets and the far rim.
  // Kept clear of the station and of every planet, so docking and surveying always
  // have a clean approach lane — the danger is on the route, not at the destination.
  const station = planets.find((p) => p.kind === 'station');
  const asteroids = [];
  for (let i = 0; i < 90; i += 1) {
    const belt = pick(rng, [0, 1]);
    const cx = belt === 0 ? range(rng, 900, 2600) : range(rng, 3800, 5600);
    const cy = range(rng, 700, 3500);
    if (Math.hypot(cx - station.x, cy - station.y) < 420) continue;
    if (planets.some((p) => Math.hypot(cx - p.x, cy - p.y) < p.radius + 260)) continue;
    asteroids.push({
      x: cx, y: cy,
      vx: range(rng, -14, 14), vy: range(rng, -10, 10),
      radius: range(rng, 9, 26),
      rot: rng() * Math.PI * 2, spin: range(rng, -0.4, 0.4),
      verts: Array.from({ length: 8 }, (_, k) => {
        const a = (k / 8) * Math.PI * 2;
        return { a, d: range(rng, 0.7, 1.15) };
      }),
    });
  }

  // Background stars in three parallax layers, plus a few nebula clouds.
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    for (let i = 0; i < 260 - layer * 60; i += 1) {
      stars.push({ x: rng() * WORLD_WIDTH, y: rng() * WORLD_HEIGHT, layer, r: range(rng, 0.6, 1.8 + layer * 0.4), tw: rng() * Math.PI * 2 });
    }
  }
  const nebulae = Array.from({ length: 7 }, () => ({
    x: rng() * WORLD_WIDTH, y: rng() * WORLD_HEIGHT, r: range(rng, 380, 760),
    color: pick(rng, ['#1d2f5e', '#3a1d5e', '#0f3a3a', '#4a1d33']),
  }));

  return { seed, planets, asteroids, stars, nebulae, width: WORLD_WIDTH, height: WORLD_HEIGHT };
}

/** The nearest planet within a distance, or null. */
export function nearestPlanet(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const p of world.planets) {
    const d = Math.hypot(p.x - x, p.y - y) - p.radius;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** How many sites have been fully surveyed. */
export function surveyedCount(world) {
  return world.planets.filter((p) => p.surveyed).length;
}

/** The sector is charted when every site except the fuel depot is surveyed. */
export function isCharted(world) {
  return world.planets.filter((p) => p.kind !== 'station').every((p) => p.surveyed);
}
