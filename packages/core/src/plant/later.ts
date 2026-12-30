/**
 * The readers of PlantUML are large, and few drawings have some of it: they are loaded beside the editor, and before a file
 * that needs them is opened. So what reads a text at once, as while somebody types, finds them there.
 */
import { DiagramError } from '../file/error';
import type { Thing } from '../model';
import type { Home } from '../written/things';

type Read = (text: string, home: Home) => Thing[];
let read: Read | undefined;

/** For who has the readers with it from the start. */
export function keepPlant(readers: Read): void {
  read = readers;
}
/** Without a network all else goes on, and only a text of PlantUML says that it cannot be read. */
export async function loadPlant(): Promise<void> {
  if (read !== undefined) return;
  try {
    const { plantThings: loaded } = await import('./plant');
    keepPlant(loaded);
  } catch {
    // The next text that needs them says so
  }
}
export function plantThings(text: string, home: Home): Thing[] {
  if (read === undefined) throw new DiagramError('PlantUML is not loaded yet: try it again');
  return read(text, home);
}
