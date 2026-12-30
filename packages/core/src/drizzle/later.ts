/**
 * What reads a schema of Drizzle is loaded beside the editor, and before a file that needs it is opened, as that of PlantUML
 * is (plant/later.ts). So what reads a text at once finds it there.
 */
import { DiagramError } from '../file/error';
import type { SqlRead } from '../written/sqlRead';

type Read = (text: string) => SqlRead;
let read: Read | undefined;

/** For who has the reader with it from the start. */
export function keepDrizzle(reader: Read): void {
  read = reader;
}
/** Without a network all else goes on, and only a schema of Drizzle says that it cannot be read. */
export async function loadDrizzle(): Promise<void> {
  if (read !== undefined) return;
  try {
    const { readDrizzle } = await import('./read');
    keepDrizzle(readDrizzle);
  } catch {
    // The next text that needs it says so
  }
}
export function drizzleTables(text: string): SqlRead {
  if (read === undefined) throw new DiagramError('Drizzle is not loaded yet: try it again');
  return read(text);
}
