/** What a shape carries along that is not drawn: its data, its link and its note. */
import { isDataName } from '../file/about';
import { toPage } from '../file/address';
import type { About, Datum } from '../model';
import type { Sheet } from './sheet';

/** A name that data can have here: what else is in it becomes `_`. */
function nameFrom(label: string): string {
  const name = label.trim().replaceAll(/[^\p{L}\p{N}_.-]+/gu, '_');
  return isDataName(name) ? name : `_${name}`;
}

function dataIn(sheet: Sheet): Datum[] {
  const found = new Map<string, string>();
  sheet
    .sections('Property')
    .flatMap(({ rows }) => rows)
    .forEach((row) => {
      const value = row.text('Value') ?? '';
      if (value === '' || row.number('Invisible') === 1) return;
      const label = row.text('Label') ?? '';
      const name = nameFrom(label === '' ? row.name : label);
      if (isDataName(name) && !found.has(name)) found.set(name, value);
    });
  return [...found].map(([name, value]) => ({ name, value }));
}

/** `pages` are the ids of the pages by their names. */
function linkIn(sheet: Sheet, pages: ReadonlyMap<string, string>): string | undefined {
  const rows = sheet.sections('Hyperlink').flatMap((section) => section.rows);
  const row = rows.find((one) => one.number('Default') === 1) ?? rows[0];
  const [address = '', inside = ''] = [row?.text('Address'), row?.text('SubAddress')];
  if (address !== '') return inside === '' ? address : `${address}#${inside}`;
  const page = pages.get(inside.split('/')[0] ?? '');
  return page === undefined ? undefined : toPage(page);
}

export function aboutOf(sheet: Sheet, pages: ReadonlyMap<string, string>): About {
  const [data, link, tooltip = ''] = [dataIn(sheet), linkIn(sheet, pages), sheet.text('Comment')];
  return {
    ...(data.length === 0 ? {} : { data }),
    ...(link === undefined ? {} : { link }),
    ...(tooltip === '' ? {} : { tooltip }),
  };
}
