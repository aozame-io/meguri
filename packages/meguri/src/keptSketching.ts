import { type Sketching, sketchingFrom } from '@meguri-dev/core/internal';

const KEPT = 'meguri.sketching';
/** What the reader has set before in this browser. */
export function keptSketching(): Sketching {
  try {
    return sketchingFrom(localStorage.getItem(KEPT));
  } catch {
    return sketchingFrom(null);
  }
}
export function keepSketching(sketching: Sketching): void {
  try {
    localStorage.setItem(KEPT, JSON.stringify(sketching));
  } catch {
    // It holds as long as the page is open
  }
}
