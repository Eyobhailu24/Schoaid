export type PageNumber = number | 'start-gap' | 'end-gap';

export function pageNumbers(page: number, pageCount: number): PageNumber[] {
  const total = Number.isFinite(pageCount) ? Math.max(1, Math.floor(pageCount)) : 1;
  const current = Number.isFinite(page) ? Math.min(total, Math.max(1, Math.floor(page))) : 1;
  if (total <= 5) return Array.from({ length: total }, (_, index) => index + 1);
  if (current <= 3) return [...Array.from({ length: Math.max(3, current + 1) }, (_, index) => index + 1), 'end-gap', total];
  if (current >= total - 2) return [1, 'start-gap', ...Array.from({ length: Math.max(3, total - current + 2) }, (_, index) => total - Math.max(3, total - current + 2) + index + 1)];
  return [1, 'start-gap', current - 1, current, current + 1, 'end-gap', total];
}
