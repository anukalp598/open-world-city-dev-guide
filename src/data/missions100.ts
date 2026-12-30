export type Difficulty = 'Easy' | 'Medium' | 'Hard' | 'Extreme';
export type MissionType = 'rescue' | 'grocery' | 'hospital' | 'escape' | 'highway';

export interface LevelMission {
  level: number;
  title: string;
  type: MissionType;
  difficulty: Difficulty;
  description: string;
  targetName: string;
  x: number;
  z: number;
  timeLimitSec: number;
  wantedStars: number;
  xpReward: number;
  cashReward: number;
}

export interface RankTier {
  name: string;
  minLevel: number;
  color: string;
}

export const RANK_TIERS: RankTier[] = [
  { name: 'Bronze', minLevel: 1, color: '#cd7f32' },
  { name: 'Silver', minLevel: 15, color: '#cbd5e1' },
  { name: 'Gold', minLevel: 30, color: '#f59e0b' },
  { name: 'Platinum', minLevel: 50, color: '#38bdf8' },
  { name: 'Diamond', minLevel: 70, color: '#a78bfa' },
  { name: 'Heroic', minLevel: 85, color: '#ef4444' },
  { name: 'Grandmaster', minLevel: 95, color: '#fbbf24' },
];

export function getRankForLevel(level: number): RankTier {
  let active = RANK_TIERS[0];
  for (const r of RANK_TIERS) {
    if (level >= r.minLevel) active = r;
  }
  return active;
}

export function getXpForNextLevel(level: number): number {
  if (level >= 100) return 0;
  return Math.round(120 + level * 42 + Math.pow(level, 1.35) * 4);
}

export interface GroceryItem {
  id: string;
  name: string;
  price: number;
  healHp: number;
  restoreStamina: number;
  note: string;
}

export const GROCERY_ITEMS: GroceryItem[] = [
  { id: 'chai', name: 'Masala Chai', price: 40, healHp: 20, restoreStamina: 40, note: '+20 HP · +40 Stamina' },
  { id: 'energy', name: 'Energy Drink', price: 80, healHp: 15, restoreStamina: 100, note: 'Full Stamina boost' },
  { id: 'medkit', name: 'First-Aid Pack', price: 150, healHp: 100, restoreStamina: 30, note: 'Full 100% HP restore' },
];

const WAYPOINT_TARGETS: { name: string; x: number; z: number }[] = [
  { name: 'Fresh Mart Grocery', x: -16, z: 38 },
  { name: 'Sector 4 Police Station', x: 16, z: -12 },
  { name: 'City Hospital', x: 24, z: 15 },
  { name: 'Bharat Fuel Station', x: -16, z: 20 },
  { name: 'India Gate (Delhi)', x: -10, z: -96 },
  { name: 'Taj Mahal (Agra)', x: 34, z: -60 },
  { name: 'Jaipur Palace', x: -82, z: -92 },
  { name: 'Gateway of India (Mumbai)', x: -72, z: 18 },
  { name: 'Howrah Bridge (Kolkata)', x: 76, z: -18 },
  { name: 'South Temple (Bengaluru)', x: -12, z: 98 },
  { name: 'Kanyakumari Tip', x: -4, z: 186 },
  { name: 'Himalayan Foothills', x: -14, z: -172 },
];

export const ALL_MISSIONS: LevelMission[] = Array.from({ length: 100 }, (_, i) => {
  const level = i + 1;

  let difficulty: Difficulty = 'Easy';
  if (level >= 81) difficulty = 'Extreme';
  else if (level >= 51) difficulty = 'Hard';
  else if (level >= 21) difficulty = 'Medium';

  const typeOrder: MissionType[] = ['rescue', 'grocery', 'hospital', 'escape', 'highway'];
  const type = typeOrder[i % typeOrder.length];

  let target = WAYPOINT_TARGETS[i % WAYPOINT_TARGETS.length];
  let title = '';
  let description = '';
  let wantedStars = 0;

  if (type === 'rescue') {
    const rescueSpots = [
      WAYPOINT_TARGETS[4],
      WAYPOINT_TARGETS[5],
      WAYPOINT_TARGETS[6],
      WAYPOINT_TARGETS[7],
      WAYPOINT_TARGETS[8],
    ];
    target = rescueSpots[Math.floor(i / 5) % rescueSpots.length];
    title = `VIP Rescue Intercept #${level}`;
    description = `Stop the kidnapping crew near ${target.name} and reach the rescue beacon before time runs out.`;
    wantedStars = difficulty === 'Extreme' ? 5 : difficulty === 'Hard' ? 4 : difficulty === 'Medium' ? 3 : 2;
  } else if (type === 'grocery') {
    target = WAYPOINT_TARGETS[0];
    title = `Fresh Mart Supply Rush #${level}`;
    description = 'Pick up urgent grocery crates from Fresh Mart Grocery before the timer expires.';
    wantedStars = difficulty === 'Extreme' ? 3 : difficulty === 'Hard' ? 2 : 0;
  } else if (type === 'hospital') {
    target = WAYPOINT_TARGETS[2];
    title = `Emergency Hospital Run #${level}`;
    description = 'Rush critical supplies to City Hospital while dodging traffic and police patrols.';
    wantedStars = difficulty === 'Extreme' ? 4 : difficulty === 'Hard' ? 3 : difficulty === 'Medium' ? 2 : 1;
  } else if (type === 'escape') {
    target = WAYPOINT_TARGETS[1];
    title = `Police Pursuit Lockdown #${level}`;
    description = 'Evade chasing police cruisers and reach Sector 4 Police Station safe point.';
    wantedStars = difficulty === 'Extreme' ? 5 : difficulty === 'Hard' ? 4 : difficulty === 'Medium' ? 3 : 2;
  } else {
    target = WAYPOINT_TARGETS[4 + (i % 8)];
    title = `Highway Express #${level}`;
    description = `Speed down the Golden Quadrilateral highway to ${target.name} against the clock.`;
    wantedStars = difficulty === 'Extreme' ? 4 : difficulty === 'Hard' ? 3 : 1;
  }

  // Tighter timers on Hard / Extreme levels
  const distApprox = Math.hypot(target.x, target.z);
  const baseTime = 48 + Math.round(distApprox * 0.45);
  const timeMult =
    difficulty === 'Extreme' ? 0.62 : difficulty === 'Hard' ? 0.76 : difficulty === 'Medium' ? 0.9 : 1.15;
  const timeLimitSec = Math.max(25, Math.round(baseTime * timeMult));

  return {
    level,
    title,
    type,
    difficulty,
    description,
    targetName: target.name,
    x: target.x,
    z: target.z,
    timeLimitSec,
    wantedStars,
    xpReward: Math.round(90 + level * 22 + wantedStars * 40),
    cashReward: Math.round(200 + level * 35 + wantedStars * 80),
  };
});
