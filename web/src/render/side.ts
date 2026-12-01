// The right pane: nearby stations and the progress feed. HTML strings until the Svelte components replace them.
import { esc, fmt } from '../lib/format';
import { model, name } from '../lib/model';
import type { FeedEntry } from '../lib/feed';

export function stationsHtml(): string {
  const list = (model.state.stations || []).slice().sort((x, y) => x.dist - y.dist);
  if (!list.length) return '<div class="muted">Nothing within 30 m.</div>';
  return list.map((s) => {
    let h = '<div class="st"><div class="st-top"><b>' + esc(s.name) + '</b>' + (s.level ? '<span class="lvl">level ' + s.level + '</span>' : '') + '<span class="d">' + fmt(s.dist) + ' m</span></div>';
    if (s.type === 'cook') {
      h += '<div class="own ' + (s.owner ? 'yes' : 'no') + '">' + (s.owner ? '✓ You own it, so items taken off here count' : '✗ Owned by ' + esc(s.ownerName || 'another player') + ', so items taken off here count for them, not you') + '</div>';
      if (s.slots?.length) h += '<div class="slots">' + s.slots.map(([it, stt, label]) => '<span class="slot s' + stt + '">' + esc(label || name(it)) + (stt === 1 ? ' ready' : stt === 2 ? ' burnt' : '') + '</span>').join('') + '</div>';
    }
    return h + '</div>';
  }).join('');
}

export function feedHtml(feed: FeedEntry[]): string {
  return feed.map((e) => '<li><span class="t">' + esc(e.t0 === e.t ? e.t : e.t0 + '–' + e.t) + '</span>' +
    (e.unlock ? '<span class="unlock">★ ' + esc(e.label) + '</span>' : esc(e.label + (e.delta !== 1 ? ' +' + fmt(e.delta) : '')) + (e.nowMet ? ' ✓' : '') +
      (e.achs.length ? '<div class="a">' + esc(e.achs.join(', ')) + '</div>' : '')) + '</li>').join('');
}
