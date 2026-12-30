/** What the tool prints: short lines, each with the ids that are in the file. */
import type { Change, Checked, Diagram, Finding, Thing } from '@meguri-dev/core';

const plain = (thing: Thing): string => thing.text.map(({ text }) => text).join('');
const shortOf = (text: string): string => {
  const line = text.replaceAll(/\s+/gu, ' ').trim();
  return line.length > 40 ? `${line.slice(0, 39)}…` : line;
};
function naming(thing: Thing): string {
  const text = shortOf(plain(thing));
  const says = text === '' ? '' : ` “${text}”`;
  if (thing.kind !== 'line') return `${thing.id}${says}`;
  return `${thing.id}${says} (${thing.from.thing ?? 'free'} → ${thing.to.thing ?? 'free'})`;
}

const findingLine = ({ level, page, ids, text }: Finding): string =>
  `  ${level}: ${[page === undefined ? '' : `[${page}]`, ids.join(', ')].filter(Boolean).join(' ')}${ids.length > 0 || page !== undefined ? ': ' : ''}${text}`;
/** Many of one kind say no more than the first of them. */
const MOST = 40;
export function tellFindings(name: string, { findings }: Checked): string {
  if (findings.length === 0) return `${name}: fine`;
  const lines = findings.toSorted((a, b) => a.level.localeCompare(b.level)).map(findingLine);
  const more = lines.length > MOST ? [`  … and ${String(lines.length - MOST)} more`] : [];
  return [`${name}:`, ...lines.slice(0, MOST), ...more].join('\n');
}

const KINDS = { new: '+', gone: '-', changed: '~' } as const;
const rowLine = ({ kind, was, now }: NonNullable<Change['rows']>[number]): string =>
  `    ${KINDS[kind]} ${[was, now].filter(Boolean).join(' ⇒ ')}`;
/** With the columns of a table below it, and what a line refers to. */
const changeLines = ({ kind, thing, what, rows = [] }: Change): string[] => [
  [`${KINDS[kind]} ${naming(thing)}`, what.join(', ')].filter(Boolean).join(': '),
  ...rows.map(rowLine),
];
export function tellChanges(diagram: Diagram, changes: readonly Change[]): string {
  if (changes.length === 0) return 'nothing has changed';
  const names = new Map<string, string>(diagram.pages.map(({ id, name }) => [id, name]));
  const pages = [...new Set(changes.map(({ page }) => page))];
  const linesOf = (page: string): string[] => {
    const lines = changes.filter((one) => one.page === page).flatMap(changeLines);
    return [`[${names.get(page) ?? `${page}, which is gone`}]`, ...lines];
  };
  return pages.flatMap(linesOf).join('\n');
}

type Documented = {
  readonly isNew: boolean;
  readonly isChanged: boolean;
  readonly pictures: readonly unknown[];
  readonly kept: readonly string[];
  readonly gone: readonly string[];
};
/** What became of a document, and what in it needs somebody to look. */
export const tellDocument = (name: string, made: Documented): string =>
  [
    `${name}: ${made.isNew ? 'written' : made.isChanged ? 'renewed' : 'nothing in it has changed'}, with ${String(made.pictures.length)} pictures`,
    ...made.kept.map(
      (one) =>
        `  not renewed, since somebody wrote between its marks: ${one}. Move those words below “/meguri”, empty what is between the marks, and run this again`,
    ),
    ...made.gone.map(
      (one) => `  not in the drawing any more: ${one}. Take it out when nobody needs it`,
    ),
  ].join('\n');
