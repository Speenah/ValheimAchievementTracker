// Achievement progress, names and categories.
import { KILL_MODS, met } from './gameEnums';
import { fmt, humanize } from './format';
import { model, name, type Ach } from './model.svelte';
import type { AchievementInfo, Req, ReqKind } from './types';

export const KIND_LABEL: Record<ReqKind, string> = {
  stat: 'Stat', world: 'World', worldkey: 'Progress', command: 'Command', kill: 'Kill',
  pickup: 'Pick up', craft: 'Craft', pickable: 'Harvest', food: 'Eat', piece: 'Build', other: 'Achievement',
};

// Kinds that are reached once rather than counted; the rest show have / need even when the need is 1.
const ONCE: ReadonlySet<ReqKind> = new Set(['world', 'worldkey', 'command', 'other']);

export function reqValue(kind: ReqKind, have: number, need: number, ok: boolean): string {
  if (ONCE.has(kind) && need <= 1 && have <= 1) return ok ? 'done' : 'not yet';
  return fmt(Math.min(have, need)) + ' / ' + fmt(need);
}

export const killMod = (mod: number): string => mod > 0 ? ' (' + KILL_MODS[mod] + ')' : '';

export interface Progress { done: number; total: number; frac: number; label: string; unlocked: boolean }

export function reqTitle(r: Req): string {
  const [kind, key, , , mod, item] = r;
  switch (kind) {
    case 'stat': return humanize(key);
    case 'kill': return name(key) + killMod(mod);
    case 'other': return model.catalog.names['ach:' + key] || key;
    case 'pickable': return name(item || key);
    case 'piece': return name(key);
    default: return name(item || key);
  }
}

// The thing a requirement is about, for a wiki link; null for stats, worlds, keys, commands and achievements.
export function wikiTok(r: Req): string | null {
  const [kind, key, , , , item] = r;
  switch (kind) {
    case 'kill': case 'piece': return key;
    case 'craft': case 'food': case 'pickup': case 'pickable': return item || key;
    default: return null;
  }
}

export function progressOf(a: Ach): Progress {
  const st = model.state.ach[a.i];
  if (!st) return { done: 0, total: a.reqs.length, frac: 0, label: '', unlocked: false };
  const vals = st[1];
  let done = 0;
  a.reqs.forEach((r, i) => { if (met(r[3], vals[i] ?? 0, r[2])) done++; });
  const total = a.reqs.length;
  let frac = total ? done / total : (st[0] ? 1 : 0);
  let label = done + '/' + total;
  if (total === 1 && a.reqs[0][2] > 1) {
    const have = Math.min(vals[0] ?? 0, a.reqs[0][2]);
    frac = have / a.reqs[0][2];
    label = fmt(Math.floor(have)) + '/' + fmt(a.reqs[0][2]);
  }
  const unlocked = st[0] || (total > 0 && done === total);
  return { done, total, frac: unlocked ? 1 : frac, label, unlocked };
}

export function categorize(a: AchievementInfo): string {
  const n: Record<string, number> = {};
  for (const r of a.reqs) n[r[0]] = (n[r[0]] || 0) + 1;
  const top = Object.entries(n).sort((x, y) => y[1] - x[1])[0]?.[0];
  switch (top) {
    case 'craft': return a.reqs.every((r) => r[0] !== 'craft' || isCooked(r[5] || r[1])) ? 'Cooking' : 'Crafting';
    case 'food': return 'Food';
    case 'piece': return 'Building';
    case 'kill': return 'Combat';
    case 'pickup': case 'pickable': return 'Gathering';
    case 'other': return 'Milestones';
    default: return 'Exploration & stats';
  }
}

function isCooked(tok: string): boolean { return model.catalog.cook.some((r) => r[0] === tok); }
