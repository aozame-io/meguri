/** A number from 0 to 1 as if by chance, but the same in every drawing. */
export function chance(row: number, column: number, which: number): number {
  const value = Math.sin(row * 127.1 + column * 311.7 + which * 74.7) * 43_758.5453;
  return value - Math.floor(value);
}
