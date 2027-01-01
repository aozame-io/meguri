/** What writes workbooks of Excel is loaded with the first one: most pages never make one. */
import type { SheetTable } from './writeXlsx';

export type { SheetCell, SheetTable } from './writeXlsx';

/** A table as an `.xlsx` file, which Excel, Numbers and Google Sheets open. */
export async function drawXlsx(table: SheetTable): Promise<Blob> {
  const { writeXlsx } = await import('./writeXlsx');
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  return new Blob([writeXlsx(table)], { type });
}
