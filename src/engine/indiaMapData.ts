/**
 * Simplified, geographically faithful polygon silhouette of India in world coordinates (meters).
 * World scale: ~420m wide (East-West) x ~470m tall (North-South).
 *   X axis: West (-X, Gujarat/Mumbai) -> East (+X, Kolkata/Northeast)
 *   Z axis: North (-Z, Himalayas/Delhi) -> South (+Z, Kerala/Kanyakumari)
 */

export const INDIA_WORLD_BOUNDS = {
  minX: -220,
  maxX: 230,
  minZ: -250,
  maxZ: 245,
};

/** Ordered clockwise outline of mainland India as [x, z] points in world meters. */
export const INDIA_OUTLINE: [number, number][] = [
  // Jammu, Kashmir & Ladakh crown (North)
  [-48, -228],
  [-18, -242],
  [12, -236],
  [36, -214],
  // Himachal & Uttarakhand border curving southeast
  [28, -188],
  [54, -158],
  [92, -138],
  // UP / Bihar / Sikkim / Nepal dip
  [122, -124],
  [136, -138],
  [148, -122],
  // Northeast (Arunachal, Assam, Seven Sisters)
  [184, -132],
  [214, -112],
  [208, -86],
  [182, -74],
  [186, -48],
  [168, -42],
  [158, -68],
  // Bangladesh notch -> West Bengal (Kolkata)
  [134, -56],
  [118, -22],
  [104, 10],
  // Odisha & Andhra East Coast (Bay of Bengal)
  [84, 48],
  [66, 86],
  [38, 120],
  // Tamil Nadu Coast down to Kanyakumari tip
  [26, 162],
  [14, 198],
  [-4, 224],
  // Kerala Malabar West Coast heading north
  [-24, 196],
  [-44, 152],
  [-64, 104],
  // Karnataka / Goa / Konkan / Mumbai Coast
  [-82, 54],
  [-94, 4],
  [-104, -36],
  // Gujarat (Gulf of Khambhat, Kathiawar peninsula & Rann of Kutch)
  [-128, -28],
  [-158, -36],
  [-168, -58],
  [-142, -68],
  [-176, -86],
  [-164, -108],
  // Rajasthan Thar Desert border heading northeast
  [-136, -132],
  [-108, -162],
  [-74, -188],
  [-56, -208],
];

/** Sri Lanka island south-east of Kanyakumari for unmistakable silhouette clarity. */
export const SRI_LANKA_OUTLINE: [number, number][] = [
  [32, 214],
  [46, 226],
  [44, 246],
  [28, 250],
  [20, 232],
];

export interface IndiaCityNode {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  color: string;
  spawnX: number;
  spawnZ: number;
}

export const INDIA_CITIES: IndiaCityNode[] = [
  {
    id: 'himalayas',
    name: 'Himalayas',
    subtitle: 'Snow Peaks & Kashmir',
    x: -14,
    z: -195,
    color: '#93c5fd',
    spawnX: -14,
    spawnZ: -172,
  },
  {
    id: 'delhi',
    name: 'New Delhi',
    subtitle: 'India Gate & Metro Hub',
    x: -10,
    z: -102,
    color: '#f59e0b',
    spawnX: -10,
    spawnZ: -80,
  },
  {
    id: 'jaipur',
    name: 'Jaipur',
    subtitle: 'Rajasthan Sandstone Palace',
    x: -94,
    z: -98,
    color: '#fb7185',
    spawnX: -82,
    spawnZ: -92,
  },
  {
    id: 'agra',
    name: 'Agra',
    subtitle: 'Taj Mahal',
    x: 34,
    z: -86,
    color: '#f8fafc',
    spawnX: 34,
    spawnZ: -58,
  },
  {
    id: 'mumbai',
    name: 'Mumbai',
    subtitle: 'Gateway of India & Seafront',
    x: -82,
    z: 18,
    color: '#38bdf8',
    spawnX: -68,
    spawnZ: 18,
  },
  {
    id: 'central',
    name: 'Nagpur Hub',
    subtitle: 'Central India Plaza',
    x: 0,
    z: 0,
    color: '#d97706',
    spawnX: 0,
    spawnZ: 18,
  },
  {
    id: 'kolkata',
    name: 'Kolkata',
    subtitle: 'Howrah Bridge & River',
    x: 98,
    z: -18,
    color: '#a78bfa',
    spawnX: 78,
    spawnZ: -18,
  },
  {
    id: 'bengaluru',
    name: 'Bengaluru',
    subtitle: 'South Tech District & Temple',
    x: -12,
    z: 112,
    color: '#34d399',
    spawnX: -12,
    spawnZ: 96,
  },
  {
    id: 'kanyakumari',
    name: 'Kanyakumari',
    subtitle: 'Southern Ocean Tip',
    x: -4,
    z: 196,
    color: '#fbbf24',
    spawnX: -4,
    spawnZ: 182,
  },
];

/** Highway segments forming an India-wide Golden Quadrilateral + North-South Corridor */
export const INDIA_HIGHWAYS: { from: [number, number]; to: [number, number]; width: number }[] = [
  // North-South Corridor (NH-44): Himalayas -> Delhi -> Central -> Bengaluru -> Kanyakumari
  { from: [-12, -172], to: [-10, -102], width: 10 },
  { from: [-10, -102], to: [0, 0], width: 12 },
  { from: [0, 0], to: [-12, 112], width: 12 },
  { from: [-12, 112], to: [-4, 196], width: 10 },
  // West-East Corridor: Jaipur -> Delhi -> Agra -> Kolkata
  { from: [-94, -98], to: [-10, -102], width: 10 },
  { from: [-10, -102], to: [34, -86], width: 10 },
  { from: [34, -86], to: [98, -18], width: 10 },
  // Central West-East: Mumbai -> Central (Nagpur) -> Kolkata
  { from: [-82, 18], to: [0, 0], width: 12 },
  { from: [0, 0], to: [98, -18], width: 12 },
  // Coastal Connectors: Jaipur -> Mumbai, Mumbai -> Bengaluru, Bengaluru -> Kolkata
  { from: [-94, -98], to: [-82, 18], width: 9 },
  { from: [-82, 18], to: [-12, 112], width: 9 },
  { from: [-12, 112], to: [98, -18], width: 9 },
];

/** Ray-casting point-in-polygon check so player & vehicles stay on India's landmass. */
export function isPointInsidePolygon(x: number, z: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isPointOnIndiaLand(x: number, z: number): boolean {
  return isPointInsidePolygon(x, z, INDIA_OUTLINE);
}

/** Returns friendly nearest city / biome region label for HUD. */
export function getRegionLabel(x: number, z: number): string {
  let best = INDIA_CITIES[0];
  let bestDist = Infinity;
  for (const c of INDIA_CITIES) {
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best.name;
}
