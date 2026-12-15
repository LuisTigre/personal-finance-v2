/**
 * Finds one item by the name the user said ("millennium", "Pessoal").
 * Exact match first (ignoring case and accents), then a unique partial match.
 * Anything else is an error that lists the names, so Claude can ask the user.
 */

export function fold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim();
}

export function pickByName<T extends { name: string }>(items: T[], name: string, label: string): T {
  const wanted = fold(name);
  const exact = items.filter((item) => fold(item.name) === wanted);
  if (exact.length === 1) {
    return exact[0];
  }
  const partial = items.filter((item) => fold(item.name).includes(wanted));
  if (exact.length === 0 && partial.length === 1) {
    return partial[0];
  }
  const names = items.map((item) => `"${item.name}"`).join(', ') || 'none';
  const problem = exact.length + partial.length === 0 ? `No ${label} matches "${name}".` : `More than one ${label} matches "${name}".`;
  throw new Error(`${problem} Available: ${names}. Ask the user which one.`);
}
