// The latest catalog and state from the game, and lookup tables derived from the catalog.
import type { AchievementInfo, Catalog, PieceInfo, Req, State } from './types';
import { humanize } from './format';

export interface Cook { station: string; from: string; secs: number; fuel: boolean; prefab: string }
export interface Ferment { station: string; from: string; produced: number }
export interface Smelt { station: string; from: string }
export interface Piece extends PieceInfo { prefab: string }

export interface Ach extends AchievementInfo {
  i: number;
  cat: string;
  search: string;
  biomes: string[][];
  bgroup: string[];
}

export interface Index {
  cookBy: Record<string, Cook[]>;
  fermentBy: Record<string, Ferment[]>;
  smeltBy: Record<string, Smelt[]>;
  piecesBy: Record<string, Piece[]>;
  achs: Ach[];
  modded: Map<string, string>;
  byId: Record<string, Ach>;
}

export const model: { catalog: Catalog; state: State; idx: Index } = { catalog: null!, state: null!, idx: null! };

export const name = (k: string | null | undefined): string => (k && model.catalog.names[k]) || humanize(k);

export type Route = 'recipe' | 'cook';

// One requirement of one achievement, with its progress. A requirement made two ways gets one per route.
export interface ReqItem {
  r: Req;
  i: number;
  have: number;
  raw?: number;
  ok: boolean;
  route?: Route;
  alsoAt?: string;
  level?: number;
}
