/** Writes a Mermaid text with one statement in each line anew after its drawing was changed. All that still holds stays as somebody wrote it. */
import { entriesOf, partsOf, type Entry } from './lineEntries';
import type { Grammar, Parts } from './lineGrammar';
import { lineLooks } from './lineLooks';
import { mendedNodes, nodeLines } from './lineNodes';
import { parseLines } from './lineText';
import { indentIn, indentOf, joinedPieces, newlineOf, type Piece } from './pieces';
import type { Renames } from './renames';
import type { Rewritten, SaidEdge, Saying } from './saying';

const isOther = (a: SaidEdge, b: SaidEdge, hasDashes: boolean): boolean =>
  a.label !== b.label ||
  a.start !== b.start ||
  a.end !== b.end ||
  a.startLabel !== b.startLabel ||
  a.endLabel !== b.endLabel ||
  (hasDashes && a.look.isDashed !== b.look.isDashed);

const groupIn = ({ nodes, groups }: Saying, id: string): string | undefined =>
  (nodes.get(id) ?? groups.get(id))?.group;

export const rewriteLines =
  (grammar: Grammar) =>
  (whole: string, was: Saying, now: Saying, renames: Renames): Rewritten => {
    const { head, lines, rest } = parseLines(whole, grammar.clean?.(whole), grammar.whole);
    const entries = entriesOf(lines, grammar, renames, now);
    const newline = newlineOf(whole);
    const isHere = (id: string): boolean => now.nodes.has(id) || now.groups.has(id);
    const isKnown = (id: string): boolean => was.nodes.has(id) || was.groups.has(id);
    const hasMoved = (id: string): boolean => isKnown(id) && groupIn(was, id) !== groupIn(now, id);
    /** The first group that names a thing holds it. */
    const isKept = (id: string, group: string | undefined): boolean =>
      isHere(id) &&
      ((group === undefined && grammar.hasFreeLines !== true) ||
        groupIn(now, id) === group ||
        (isKnown(id) && !hasMoved(id)));
    const { next, below, anew, later } = mendedNodes(
      { grammar, entries, newline },
      was,
      now,
      isKept,
    );
    now.groups.forEach((group, id) => {
      const before = was.groups.get(id);
      if (before === undefined || before.label === group.label) return;
      entries.forEach(({ statement }, i) => {
        if (statement.id !== id) return;
        if (statement.kind === 'open') next.set(i, grammar.group(id, group, partsOf(statement)));
        else if (statement.kind === 'node') next.set(i, undefined);
      });
    });

    const looks = lineLooks(
      grammar,
      entries.map(({ said }) => said),
      was,
      now,
      renames,
    );
    const pieces: Piece[] = [];
    const edges: string[] = [];
    const notes: string[] = [];
    const laid = new Set<string>();
    const named = new Set<string>();
    const line = (indent: string, raw: string): void => {
      pieces.push({ gap: `${newline}${indent}`, raw });
    };
    const name = (id: string, group: string | undefined): void => {
      named.add(id).add(`${group ?? ''} ${id}`);
    };
    const isNamed = (id: string, group: string | undefined): boolean =>
      named.has(group === undefined ? id : `${group} ${id}`);
    const lay = (key: string, { from, to }: SaidEdge, group: string | undefined): void => {
      edges.push(key);
      laid.add(key);
      if (grammar.hasFreeLines === true) return;
      name(from, group);
      name(to, group);
    };
    const homeOf = (edge: SaidEdge): string | undefined => grammar.homeOf?.(edge);
    /** Those that a line which is still to come will name. */
    const joined = new Set(
      [...now.edges].flatMap(([key, { from, to }]) => {
        const before = was.edges.get(key);
        return before?.from === from && before.to === to ? [] : [from, to];
      }),
    );
    const opened = new Set(
      entries.flatMap(({ statement }) => (statement.kind === 'open' ? [statement.id] : [])),
    );
    /** The new lines that can only be told in a group, or in a part of it. */
    const layHome = (home: string | undefined, group: string | undefined, indent: string): void => {
      now.edges.forEach((edge, key) => {
        if (home === undefined || laid.has(key) || homeOf(edge) !== home) return;
        line(indent, grammar.edge(edge));
        lay(key, edge, group);
      });
    };
    /** How a shape that has moved to another group was told. */
    const oldOf = (id: string): Parts | undefined => {
      if (grammar.hasFreeLines !== true) return undefined;
      const last = entries.findLast(
        ({ statement: { kind, id: of } }) => kind === 'node' && of === id,
      );
      return last === undefined ? undefined : partsOf(last.statement);
    };
    /** What is new in a group, or outside of all. */
    const append = (group: string | undefined, indent: string): void => {
      now.nodes.forEach((node, id) => {
        const isDot = node.shape === 'start' || node.shape === 'end';
        if (node.group !== group || isDot) return;
        const isPlain = grammar.isPlain(id, node);
        const isSaid = isNamed(id, group) && (!anew.has(id) || isPlain);
        if (isSaid || (group === undefined && isPlain && joined.has(id))) return;
        const isLeft =
          !anew.has(id) &&
          entries.some(({ statement }) => statement.kind === 'node' && statement.id === id);
        (isLeft ? [grammar.bare(id)] : nodeLines(grammar, id, node, oldOf(id))).forEach((text) =>
          line(indent, text),
        );
        anew.delete(id);
        name(id, group);
      });
      now.groups.forEach((one, id) => {
        if (one.group !== group || opened.has(id)) return;
        line(indent, grammar.group(id, one));
        append(id, `${indent}  `);
        line(indent, grammar.close);
        opened.add(id);
      });
      layHome(group, group, indent);
      if (group === undefined || opened.has(group)) return;
      const homes = new Set([...now.edges.values()].map((edge) => homeOf(edge)));
      [...homes]
        .filter((home): home is string => home?.startsWith(`${group} `) === true)
        .toSorted()
        .forEach((home) => {
          line(indent, grammar.between ?? '');
          layHome(home, group, indent);
        });
    };
    const indentInside = (id: string, own: string): string =>
      indentIn(
        entries.filter(({ group, statement }) => group === id && statement.kind !== 'row'),
        `${own}  `,
      );
    const print = (entry: Entry, i: number): string | undefined => {
      const { raw, statement, group, said } = entry;
      if (statement.kind === 'edge') {
        const key = entry.line ?? '';
        const [edge, before] = [now.edges.get(key), was.edges.get(key)];
        if (edge === undefined || before === undefined) return undefined;
        const { from, to } = edge;
        const isTurned = from !== before.from || to !== before.to;
        const isAway =
          (grammar.hasFreeLines !== true &&
            (isTurned || ![from, to].every((id) => isKept(id, group)))) ||
          (grammar.homeOf !== undefined &&
            homeOf(edge) !== undefined &&
            homeOf(edge) !== entry.part);
        if (isAway) return undefined;
        lay(key, edge, group);
        return isTurned || isOther(edge, before, grammar.hasDashes)
          ? grammar.edge(edge, partsOf(statement), before)
          : raw;
      }
      if (statement.kind === 'note') {
        const id = entry.note ?? '';
        const [note, before] = [now.notes?.get(id), was.notes?.get(id)];
        if (note === undefined || (note.of !== undefined && !isKept(note.of, group)))
          return undefined;
        notes.push(id);
        if (note.of !== undefined) {
          edges.push(note.line ?? id);
          name(note.of, group);
        }
        return note.label === before?.label && note.of === before.of
          ? raw
          : grammar.note?.(note, partsOf(statement));
      }
      if (statement.kind === 'part')
        return entry.inside === undefined || now.groups.has(entry.inside) ? raw : undefined;
      if (statement.kind === 'other') return looks.look(said, raw);
      const id = statement.id ?? entry.ends;
      if (statement.kind === 'open' || entry.ends !== undefined)
        return id !== undefined && now.groups.has(id) ? (next.get(i) ?? raw) : undefined;
      if (id !== undefined && !isHere(id)) return undefined;
      const text = next.has(i) ? next.get(i) : raw;
      if (text !== undefined && id !== undefined) name(id, group);
      return text;
    };
    entries.forEach((entry, i) => {
      const own = indentOf(entry.gap) ?? '';
      if (entry.ends !== undefined && now.groups.has(entry.ends)) {
        append(entry.ends, indentInside(entry.ends, own));
        layHome(entry.last, entry.ends, indentInside(entry.ends, own));
      }
      if (entry.statement.kind === 'part') layHome(entry.last, entry.group, own);
      const raw = print(entry, i);
      const { kind, id } = entry.statement;
      const isInside = kind === 'row' || kind === 'sign' || (kind === 'end' && id !== undefined);
      // The comments in a table go with it
      const isGone = raw === undefined && isInside && id !== undefined && !isHere(id);
      pieces.push({ gap: isGone ? entry.gap.replace(/^[\s\S]*(?=\r?\n)/u, '') : entry.gap, raw });
      const isOpening = entry.statement.opens === true;
      below.get(i)?.forEach((text) => line(isOpening ? `${own}  ` : own, text));
    });
    const indent = indentIn(entries, '  ');
    append(undefined, indent);
    later.filter((text) => text !== '').forEach((text) => line(indent, text));
    now.edges.forEach((edge, key) => {
      if (laid.has(key)) return;
      line(indent, grammar.edge(edge));
      lay(key, edge, undefined);
    });
    now.notes?.forEach((note, id) => {
      if (notes.includes(id)) return;
      line(indent, grammar.note?.(note) ?? '');
      notes.push(id);
      if (note.of !== undefined) edges.push(note.line ?? id);
    });
    looks.added().forEach((text) => line(indent, text));
    return { text: joinedPieces(head, pieces, rest), edges, notes };
  };
