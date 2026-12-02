// Enter or Space on a focusable non-button element acts like a click.
export function onActivate(fn: () => void) {
  return (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } };
}
