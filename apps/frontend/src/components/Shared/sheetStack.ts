/** z-index of a stacked bottom sheet at `level` (0 = first sheet); each level sits above the one below. */
export function sheetZ(level: number): number {
  return 150 + level * 10;
}
