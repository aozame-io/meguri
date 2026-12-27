/** The history of the tables: each change that the database got, with a number and a name. */
import { newDiagram, writeDiagram, type Diagram } from 'meguri/preact';

import { changesIn } from './draft';
import type { Change, Migration, Rows } from './store';
import { hasDown } from './trial';
import { say } from './words';

/** The one that the history begins with. Nothing is before it. */
export const FIRST = 'first';

/** What somebody says of a migration. Without a name, it is called after what it does. */
export type Told = Partial<Pick<Migration, 'name' | 'by' | 'said' | 'code'>>;

/** What it does, short enough for a list. */
export function nameFor(changes: readonly Change[]): string {
  const [first, ...others] = changes;
  if (first === undefined) return say('Other details', '細かい設定の変更');
  const text = first.text.replace(/[.。]$/u, '');
  return others.length === 0
    ? text
    : say(
        `${text}, and ${String(others.length)} more`,
        `${text}（ほか ${String(others.length)} 件）`,
      );
}
/** Whether nothing is known of the way back: data went away, or code moved it, and nobody wrote how it returns. */
export const isOneWay = ({ changes, code }: Pick<Migration, 'changes' | 'code'>): boolean =>
  !hasDown(code) && (code !== undefined || changes.some(({ kind }) => kind === 'gone'));
/** `0007`: in a list they stand in their order. */
export const numberOf = ({ number }: Migration): string => String(number).padStart(4, '0');

export function migrationOf(
  { before, after }: { readonly before: Diagram; readonly after: Diagram },
  { name = '', ...told }: Told,
  { rows, all }: { readonly rows: Rows; readonly all: readonly Migration[] },
): Migration {
  const changes = changesIn(before, after, rows);
  return {
    id: crypto.randomUUID(),
    number: Math.max(0, ...all.map((one) => one.number)) + 1,
    name: name.trim() === '' ? nameFor(changes) : name.trim(),
    at: new Date().toISOString(),
    ...told,
    from: writeDiagram(before),
    to: writeDiagram(after),
    changes,
  };
}
/** The tables that are there when the history begins. */
export const firstMigration = (database: Diagram): Migration => ({
  ...migrationOf(
    { before: newDiagram(), after: database },
    { name: say('How it began', 'はじめの形') },
    { rows: {}, all: [] },
  ),
  id: FIRST,
});
