import { type Nudges, nudgesFrom } from '@meguri-dev/core/internal';

const KEPT = 'meguri.nudges';
/** What the reader has set before in this browser. */
export function keptNudges(): Nudges {
  try {
    return nudgesFrom(localStorage.getItem(KEPT));
  } catch {
    return {};
  }
}
export function keepNudges(nudges: Nudges): void {
  try {
    localStorage.setItem(KEPT, JSON.stringify(nudges));
  } catch {
    // It holds as long as the page is open
  }
}
