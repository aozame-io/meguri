/**
 * What reads and writes files of tables is loaded before one is opened, or a table is shown, as the readers of Mermaid are
 * (more/later.ts). So what writes a drawing at once finds it there.
 */
import { DiagramError } from '../file/error';
import type { Diagram } from '../model';
import type { CSV_FILE } from './csvFile';

let csv: typeof CSV_FILE | undefined;

/** Fails without a network: a table would be there that nobody can save. */
export async function loadCsv(): Promise<typeof CSV_FILE> {
  const { CSV_FILE: file } = await import('./csvFile');
  csv = file;
  return file;
}
export function writeCsv(diagram: Diagram): string {
  if (csv === undefined) throw new DiagramError('tables are not loaded yet: try it again');
  return csv.write(diagram);
}
