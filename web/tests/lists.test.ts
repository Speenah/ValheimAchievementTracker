// The left list: sections, pinned achievements first, and the filter.
import { expect, onTestFinished, test } from 'vitest';
import { achRows } from '../src/lib/lists';
import { model } from '../src/lib/model.svelte';
import { prefs } from '../src/lib/view.svelte';
import type { Req } from '../src/lib/types';
import { setCatalog, setState } from './page';

const kill = (key: string): Req => ['kill', key, 1, 0, 0, null];

function withAchs() {
  setCatalog({ achievements: [
    { id: 'hunter', name: 'Hunter', desc: '', reqs: [kill('$boar')] },
    { id: 'slayer', name: 'Slayer', desc: '', reqs: [kill('$troll')] },
    { id: 'zed', name: 'Zed', desc: '', reqs: [kill('$neck')] },
  ] });
  setState({ ach: [[false, [0]], [false, [0]], [true, [1]]] });
  const { filter } = prefs;
  onTestFinished(() => { prefs.filter = filter; prefs.pinned.clear(); });
}

test('pinned achievements come first under their own heading, and each section is headed once', () => {
  withAchs();
  prefs.filter = 'all';
  prefs.pinned.add('slayer');
  const cat = model.idx.byId.zed.cat;
  expect(achRows().map((x) => [x.a.id, x.head ?? null])).toEqual([['slayer', 'Pinned'], ['zed', cat], ['hunter', null]]);
});

test('To do leaves out unlocked achievements', () => {
  withAchs();
  prefs.filter = 'todo';
  expect(achRows().map((x) => x.a.id)).toEqual(['hunter', 'slayer']);
});
