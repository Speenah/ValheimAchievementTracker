// Sets the page's catalog and state to small hand-made values, filling in empty defaults, as poll() would after a fetch.
import type { Component, ComponentType, SvelteComponent } from 'svelte';
import { render } from 'svelte/server';
import { onTestFinished } from 'vitest';
import { loadCatalog } from '../src/lib/catalogIndex';
import { model } from '../src/lib/model.svelte';
import type { Catalog, State } from '../src/lib/types';

const emptyCatalog = (): Catalog => ({
  v: 1, built: '', achievements: [], modded: {}, recipes: {}, itemInfo: {}, cook: [], ferment: [], smelt: [], drops: {},
  pickables: {}, creatures: {}, fishBiomes: {}, fishBaits: {}, treeBiomes: {}, pieces: {}, names: {},
});

const emptyState = (): State => ({
  ok: true, catalogV: 1, time: '', player: '', world: '', currentDiff: '',
  cheat: { canGet: true, usedCheats: false, cheatedItem: false, modded: false }, ach: [], inv: {}, stations: [], avail: null,
});

// Test data leaves out fields the code under test doesn't read, so these take plain objects.
export function setCatalog(catalog: object = {}) {
  loadCatalog({ ...emptyCatalog(), ...catalog });
}

export function setState(state: object = {}) {
  model.state = { ...emptyState(), ...state };
}

// Adds test-only entries to a hand-maintained table until the test ends.
export function addEntries<T>(table: Record<string, T>, entries: Record<string, T>) {
  Object.assign(table, entries);
  onTestFinished(() => { for (const k of Object.keys(entries)) delete table[k]; });
}

// A component's HTML as the server renders it, without Svelte's hydration markers.
// Takes the class-style ComponentType too: Rider's Svelte plugin types .svelte imports that way.
export function renderHtml<P extends Record<string, unknown>>(component: Component<P> | ComponentType<SvelteComponent<P>>, props?: P): string {
  return render(component as Component<P>, { props: props ?? ({} as P) }).body.replace(/<!--.*?-->/g, '');
}
