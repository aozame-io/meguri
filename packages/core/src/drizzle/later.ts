/**
 * What reads and writes a schema of Drizzle is loaded beside the editor, and before a file that needs it is opened, as that of
 * PlantUML is (plant/later.ts). So what reads a text at once finds it there.
 */
import { DiagramError } from '../file/error';
import type { Speech } from '../written/sqlSpeech';

let known: Speech | undefined;

/** For who has it from the start. */
export function keepDrizzle(speech: Speech): void {
  known = speech;
}
/** Without a network all else goes on, and only a schema of Drizzle says that it cannot be read. */
export async function loadDrizzle(): Promise<void> {
  if (known !== undefined) return;
  try {
    const { drizzleSpeech } = await import('./drizzleSpeech');
    keepDrizzle(drizzleSpeech);
  } catch {
    // The next text that needs it says so
  }
}
export function drizzleHere(): Speech {
  if (known === undefined) throw new DiagramError('Drizzle is not loaded yet: try it again');
  return known;
}
