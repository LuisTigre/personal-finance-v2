/** Registration time shown on list rows, and used to order a just-created item. */

export function formatRegistered(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function registrationTimeOf(iso?: string | null): number {
  const value = new Date(iso || '').getTime();
  return Number.isNaN(value) ? 0 : value;
}

export function pinId(ids: string[], id: string): string[] {
  return [id, ...ids.filter((existing) => existing !== id)];
}

export function partitionFresh<T extends { id: string; createdAt?: string | null }>(
  items: T[],
  freshIds: string[],
): { fresh: T[]; rest: T[] } {
  const freshSet = new Set(freshIds);
  const fresh = items
    .filter((item) => freshSet.has(item.id))
    .sort((a, b) => {
      const byRegistration = registrationTimeOf(b.createdAt) - registrationTimeOf(a.createdAt);
      if (byRegistration !== 0) return byRegistration;
      return freshIds.indexOf(a.id) - freshIds.indexOf(b.id);
    });
  const rest = items.filter((item) => !freshSet.has(item.id));
  return { fresh, rest };
}
