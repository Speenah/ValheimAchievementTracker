export const esc = (s: string | number | null | undefined): string => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const fmt = (n: number): string => n >= 10000 ? Math.round(n).toLocaleString() : Number.isInteger(n) ? String(n) : n.toFixed(n < 10 ? 1 : 0);

export function humanize(k: string | null | undefined): string {
  if (!k) return '';
  return String(k).replace(/^\$\w+?_/, '').replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
}
