export type Page<T> = { items: T[]; total: number; page: number; pageSize: number; hasNext: boolean };
export type ListSearch = Record<string, string | string[] | undefined>;
export function listParameters(search: ListSearch) {
  const value = typeof search.page === 'string' ? Number(search.page) : 1;
  return new URLSearchParams({ page: String(Number.isInteger(value) && value >= 1 && value <= 100000 ? value : 1) });
}
export function applicationFilter(value: ListSearch[string]) {
  return typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value) ? value : undefined;
}
export function articleFilter(value: ListSearch[string]) {
  return typeof value === 'string' && value.length <= 120 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? value : undefined;
}
