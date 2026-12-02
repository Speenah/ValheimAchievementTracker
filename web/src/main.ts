// Mounts the page, polls /api/state every second, and refetches /api/catalog when its version changes.
import { flushSync, mount } from 'svelte';
import './style.css';
import App from './components/App.svelte';
import { loadCatalog } from './lib/catalogIndex';
import { resetChanges, trackChanges } from './lib/feed.svelte';
import { model } from './lib/model.svelte';
import { view } from './lib/view.svelte';
import type { Catalog, NotReady, State } from './lib/types';

const POLL_MS = 1000;

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error((await r.text()) || String(r.status));
  return r.json() as Promise<T>;
}

async function poll() {
  try {
    const s = await getJson<State | NotReady>('/api/state');
    if (s.ok && (!model.catalog || model.catalog.v !== s.catalogV)) {
      loadCatalog(await getJson<Catalog>('/api/catalog'));
      resetChanges();
    }
    model.live = true;
    if (!s.ok) model.offline = s.reason || 'Waiting for the game…';
    else {
      trackChanges(s);
      model.state = s;
      model.offline = null;
      // The requirements that just progressed flash once.
      flushSync();
      view.flashKeys.clear();
    }
  } catch {
    model.live = false;
    let host: { error?: string } | null = null;
    try { host = await getJson('/api/host'); } catch { /* the game isn't running */ }
    model.offline = host ? 'Tracker module problem: ' + (host.error || 'not loaded') : 'Game not reachable. Is Valheim running with the tracker installed?';
  }
  setTimeout(() => void poll(), POLL_MS);
}

mount(App, { target: document.body });
void poll();
