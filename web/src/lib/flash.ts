import type { Attachment } from 'svelte/attachments';

// A highlight that fades out. Runs as a Web Animation, so it restarts on an element Svelte keeps.
export function flash(on: boolean): Attachment<HTMLElement> {
  return (node) => {
    if (on) node.animate([{ background: 'var(--good-soft)' }, { background: 'var(--panel)' }], { duration: 1600, easing: 'ease-out' });
  };
}
