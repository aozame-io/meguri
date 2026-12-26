/** The statements about shapes in a Mermaid text with one in each line, as they are after a change of the drawing. */
import { partsOf, type Entry } from './lineEntries';
import type { Grammar, Parts } from './lineGrammar';
import { rowChanges, rowsIn } from './lineRows';
import { indentOf } from './pieces';
import type { SaidNode, Saying } from './saying';

/** All that is said of a shape, in lines of its own. */
export function nodeLines(
  { node: told, row = (text) => text, sign }: Grammar,
  id: string,
  node: SaidNode,
  old?: Parts,
): string[] {
  const text = told(id, node, old);
  const rows = rowsIn(node.rows).map((one) => `  ${row(one)}`);
  const kind = node.kind === undefined ? [] : [`  ${sign?.(node.kind) ?? ''}`];
  return rows.length + kind.length === 0 ? [text] : [`${text} {`, ...kind, ...rows, '}'];
}

const isOf =
  (id: string) =>
  ({ statement }: Entry): boolean =>
    statement.id === id && ['node', 'row', 'sign', 'end'].includes(statement.kind);
/** What stays behind the name of a table whose rows come below it. */
const ending = ({ statement }: Entry): string => (statement.opens === true ? ' {' : '');

export type NodeChanges = {
  /** What statements say now, by their places. Nothing for one that goes. */
  readonly next: Map<number, string | undefined>;
  /** What comes below them. */
  readonly below: ReadonlyMap<number, readonly string[]>;
  /** Those that all is said of in new lines. */
  readonly anew: Set<string>;
  /** What is said below all else. */
  readonly later: readonly string[];
};
type Lines = {
  readonly grammar: Grammar;
  readonly entries: readonly Entry[];
  readonly newline: string;
};

export function mendedNodes(
  { grammar, entries, newline }: Lines,
  was: Saying,
  now: Saying,
  isKept: (id: string, group: string | undefined) => boolean,
): NodeChanges {
  const next = new Map<number, string | undefined>();
  const below = new Map<number, readonly string[]>();
  const anew = new Set<string>();
  const later: string[] = [];
  const say = (entry: Entry, text: string | undefined): void => {
    next.set(entries.indexOf(entry), text);
  };
  /** All of it in the place where it was told first. */
  const renew = (id: string, node: SaidNode, own: readonly Entry[]): void => {
    own.forEach((entry) => {
      say(entry, undefined);
    });
    const first = own.find(({ statement }) => statement.kind === 'node');
    if (first === undefined) {
      anew.add(id);
      return;
    }
    const lines = nodeLines(grammar, id, node, partsOf(first.statement));
    say(first, lines.join(`${newline}${indentOf(first.gap) ?? ''}`));
  };
  const mendKind = (id: string, kind: string | undefined, own: readonly Entry[]): void => {
    const signs = own.filter(({ statement }) => statement.kind === 'sign');
    signs.forEach((entry) => {
      say(entry, undefined);
    });
    const [sign] = signs;
    if (kind === undefined) return;
    if (sign === undefined) later.push(grammar.sign?.(kind, id) ?? '');
    else say(sign, grammar.sign?.(kind, sign.statement.isBeside === true ? id : undefined));
  };
  /** `false` when the lines of the rows cannot be told apart. */
  const mendRows = (
    id: string,
    before: SaidNode,
    { rows }: SaidNode,
    own: readonly Entry[],
  ): boolean => {
    const lines = own
      .filter(({ statement }) => statement.kind === 'row' || statement.isWhole === true)
      .map((entry) => ({
        at: entries.indexOf(entry),
        said: entry.said,
        statement: entry.statement,
      }));
    const opening = own.find(({ statement }) => statement.opens === true);
    const changes = rowChanges(
      id,
      lines,
      {
        was: rowsIn(before.rows),
        now: rowsIn(rows),
        first: opening === undefined ? undefined : entries.indexOf(opening),
      },
      grammar,
    );
    changes?.lines.forEach((text, at) => {
      next.set(at, text);
    });
    changes?.below.forEach((texts, at) => {
      below.set(at, texts);
    });
    return changes !== undefined;
  };
  const mendLabel = (id: string, node: SaidNode, nodes: readonly Entry[]): void => {
    const telling = nodes.filter(({ statement }) => statement.tells === true);
    telling.forEach((entry) => {
      say(entry, `${grammar.bare(id, partsOf(entry.statement))}${ending(entry)}`);
    });
    const target = telling.at(-1) ?? nodes[0];
    if (target === undefined) later.push(grammar.node(id, node));
    else say(target, `${grammar.node(id, node, partsOf(target.statement))}${ending(target)}`);
  };

  now.nodes.forEach((node, id) => {
    const before = was.nodes.get(id);
    const own = entries.filter(isOf(id));
    const nodes = own.filter(({ statement }) => statement.kind === 'node');
    if (before === undefined || nodes.some(({ group }) => !isKept(id, group))) {
      anew.add(id);
      own.forEach((entry) => {
        say(entry, undefined);
      });
      return;
    }
    const isWhole = nodes.some(({ statement }) => statement.isWhole === true);
    const isKind = before.kind !== node.kind;
    const isLabel = before.label !== node.label || before.shape !== node.shape;
    if (isWhole && (isLabel || (isKind && before.kind !== undefined))) {
      renew(id, node, own);
      return;
    }
    if (isKind) mendKind(id, node.kind, own);
    if (before.rows !== node.rows && !mendRows(id, before, node, own)) renew(id, node, own);
    else if (isLabel) mendLabel(id, node, nodes);
  });
  return { next, below, anew, later };
}
