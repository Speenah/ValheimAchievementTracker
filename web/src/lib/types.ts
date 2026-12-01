// /api/catalog and /api/state, as Module/Catalog.cs, State.cs and Rows.cs write them.

export type ReqKind = 'stat' | 'world' | 'worldkey' | 'command' | 'kill' | 'pickup' | 'craft' | 'pickable' | 'food' | 'piece' | 'other';
export type Req = [kind: ReqKind, key: string, need: number, op: number, mod: number, item: string | null];
export type Mat = [token: string, amount: number, upgradeOnly: number];
export type CreatureRow = [token: string, prefab: string, naturalBiomes: number, raidBiomes: number, boss: boolean, raids: string[]];
export type CookRow = [output: string, station: string, input: string, seconds: string, fuel: string, prefab: string];
export type FermentRow = [output: string, station: string, input: string, produced: string, prefab: string];
export type SmeltRow = [output: string, station: string, input: string, prefab: string];
export type AchState = [unlocked: boolean, values: number[], raw: Record<number, number> | null];
export type SlotRow = [itemPrefab: string, status: number, displayName: string];
export type AvailItem = [canCraftNow: boolean, materials: boolean, known: boolean, undiscovered: string[], stationLevelKnown: number];
export type AvailPiece = [canBuildNow: boolean, stationInRange: boolean, materials: boolean, known: boolean, undiscovered: string[]];
export type KnownItem = [known: boolean, undiscovered: string[], stationLevelKnown: number];
export type KnownPiece = [known: boolean, undiscovered: string[]];

export interface AchievementInfo {
  id: string;
  name: string;
  desc: string;
  secret: boolean;
  dynamic: boolean;
  lenient: boolean;
  diff: string;
  list: number;
  reqs: Req[];
}

export interface RecipeInfo {
  station: string;
  level: number;
  upgrader: boolean;
  amount: number;
  enabled: boolean;
  upgradeOnly: boolean;
  oneOf: boolean;
  mats: Mat[];
}

export interface ItemStats {
  t: number;
  ao: number;
  sk: number;
  am: string;
  an: string;
  dmg: number;
  f: number[];
  se: boolean;
  arm: number;
  dur: number;
  blk: number;
  tbb: number;
  adr: number;
  lsw: number;
  ap: number[] | null;
}

export interface PieceInfo {
  name: string;
  tool: string;
  cat: string;
  station: string;
  enabled: boolean;
  mats: Mat[];
}

export interface Catalog {
  v: number;
  built: string;
  achievements: AchievementInfo[];
  modded: Record<string, string>;
  recipes: Record<string, RecipeInfo[]>;
  itemInfo: Record<string, ItemStats>;
  cook: CookRow[];
  ferment: FermentRow[];
  smelt: SmeltRow[];
  drops: Record<string, string[]>;
  pickables: Record<string, string[]>;
  creatures: Record<string, CreatureRow>;
  fishBiomes: Record<string, number>;
  fishBaits: Record<string, string[]>;
  treeBiomes: Record<string, number>;
  pieces: Record<string, PieceInfo>;
  names: Record<string, string>;
}

export interface StationInfo {
  type: string;
  name: string;
  prefab: string;
  dist: number;
  owner: boolean;
  ownerName: string;
  level?: number;
  slots?: SlotRow[];
}

export interface AvailabilityInfo {
  time: string;
  station: string;
  stationTok: string;
  level: number;
  tool: string;
  items: Record<string, AvailItem>;
  pieces: Record<string, AvailPiece>;
  chests: number;
  chestInv: Record<string, number>;
  verify: { checked: number; mismatches: number; last: string } | null;
  ms: number;
}

export interface State {
  ok: true;
  catalogV: number;
  time: string;
  player: string;
  world: string;
  currentDiff: string;
  cheat: { canGet: boolean; usedCheats: boolean; cheatedItem: boolean; modded: boolean };
  ach: AchState[];
  current?: Record<string, number>;
  inv: Record<string, number>;
  stations: StationInfo[];
  avail: AvailabilityInfo | null;
  chestDist?: Record<string, number>;
  known?: { items?: Record<string, KnownItem>; pieces?: Record<string, KnownPiece> };
}

export interface NotReady {
  ok: false;
  reason: string;
  catalogV: number;
}
