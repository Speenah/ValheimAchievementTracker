// The Recent progress feed, from the difference between one state and the next.
import { SvelteMap } from 'svelte/reactivity';
import { met } from './gameEnums';
import { model } from './model.svelte';
import { KIND_LABEL, reqTitle } from './progress';
import type { State } from './types';

export interface FeedEntry {
  label: string;
  delta: number;
  ach?: string;
  achs: string[];
  nowMet: boolean;
  unlock?: boolean;
  t: string;
  t0: string;
  tick: number;
  id: number;
}

type NewEntry = Pick<FeedEntry, 'label'> & Partial<Pick<FeedEntry, 'delta' | 'ach' | 'nowMet' | 'unlock'>>;

export const feed = $state<FeedEntry[]>([]);
let prevValues: [boolean, number[]][] | null = null;
// One per state update, so a stat shared by several achievements is added once.
// Not reactive on purpose: cards re-check justProgressed only when their own progressedAt entry changes.
let feedTick = 0;
let nextId = 0;
// The update that last progressed each requirement, by 'achievement:requirement' index.
export const progressedAt = new SvelteMap<string, number>();

// True when the requirement progressed in the latest update.
export function justProgressed(key: string): boolean { return progressedAt.get(key) === feedTick; }

// A new catalog renumbers the achievements, so the next state starts over.
export function resetChanges() { prevValues = null; progressedAt.clear(); }

export function trackChanges(s: State) {
  if (!model.catalog) return;
  if (prevValues && model.state) {
    feedTick++;
    const old = prevValues;
    s.ach.forEach((st, ai) => {
      const a = model.idx.achs[ai];
      const was0 = old[ai];
      if (!a || !was0) return;
      st[1].forEach((v, ri) => {
        const was = was0[1][ri] ?? 0;
        if (v > was) {
          const r = a.reqs[ri];
          if (r[0] === 'other') return;
          // Only progress that matters: skip requirements already met before this change, and finished achievements.
          if (was0[0] || met(r[3], was, r[2])) return;
          pushFeed({ label: KIND_LABEL[r[0]] + ': ' + reqTitle(r), delta: v - was, ach: a.name, nowMet: !met(r[3], was, r[2]) && met(r[3], v, r[2]) });
          progressedAt.set(ai + ':' + ri, feedTick);
        }
      });
      if (st[0] && !was0[0]) pushFeed({ label: 'Unlocked ' + a.name, unlock: true });
    });
  }
  prevValues = s.ach.map((st) => [st[0], st[1].slice()]);
}

function pushFeed(e: NewEntry) {
  // Consecutive progress on the same requirement collapses into one cumulative entry. Within one update the
  // same requirement can appear once per achievement that counts it; those only add the achievement's name.
  const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const last = feed[0];
  if (last && !e.unlock && !last.unlock && last.label === e.label) {
    if (last.tick !== feedTick) { last.delta += e.delta ?? 0; last.tick = feedTick; last.t = now; }
    if (e.ach && !last.achs.includes(e.ach)) last.achs.push(e.ach);
    last.nowMet = last.nowMet || !!e.nowMet;
    return;
  }
  feed.unshift({ ...e, delta: e.delta ?? 0, nowMet: !!e.nowMet, t: now, t0: now, tick: feedTick, id: nextId++, achs: e.ach ? [e.ach] : [] });
  feed.splice(40);
}
