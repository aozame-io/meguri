/** Writes a flowchart of Mermaid anew after its drawing was changed. All that still holds stays as somebody wrote it. */
import { chainTexts } from './flowChains';
import type { Block, Item } from './flowItems';
import { planFor, type Plan } from './flowPlan';
import { flowLooks } from './flowStyles';
import { parseFlow } from './flowText';
import { linkFor } from './flowWords';
import { indentIn, indentOf, joinedPieces, newlineOf, type Piece } from './pieces';
import { freeName, written, type Rewritten, type Saying } from './saying';

function opening(block: Block, { was, now }: Plan): string {
  const [before, after] = [was.groups.get(block.id), now.groups.get(block.id)];
  if (after === undefined || before?.label === after.label) return block.raw;
  const { title, more = '' } =
    /\[(?<title>.*)\]\s*(?<more>@\{[\s\S]*\})?$/u.exec(block.raw)?.groups ?? {};
  return `${block.word} ${block.id} [${written(after.label, title)}]${more}`;
}

export function rewriteFlow(whole: string, was: Saying, now: Saying): Rewritten {
  const text = parseFlow(whole);
  const newline = newlineOf(whole);
  const plan = planFor(text, was, now);
  const { all, edges, hasMoved, isNamed, isTold, mentioned, freshDress, lay, joined } = plan;
  const looks = flowLooks(plan);
  /** Those that name lines by their numbers can only be written when all lines have one. */
  const pieces: (Piece | (() => Piece))[] = [];
  const line = (indent: string, raw: string): void => {
    pieces.push({ gap: `${newline}${indent}`, raw });
  };
  // One that is opened several times is told of by the last one
  const blocks = new Map(
    all.flatMap((item) => (item.kind === 'block' ? [[item.id, item] as const] : [])),
  );
  function print(item: Item, group: string | undefined): void {
    const { gap, raw } = item;
    if (item.kind === 'block' && item.word === 'global') printGlobal(item, gap, group);
    else if (item.kind === 'block') {
      const isAway = hasMoved(item.id) && now.groups.get(item.id)?.group !== group;
      if (isAway && now.groups.has(item.id)) pieces.push({ gap, raw: undefined });
      else printBlock(item, gap, group);
    } else if (item.kind === 'chain') {
      const texts = chainTexts(item, group, plan);
      const indent = indentOf(gap);
      const next = indent === undefined ? '; ' : `${newline}${indent}`;
      if (texts.length === 0) pieces.push({ gap, raw: undefined });
      pieces.push(...texts.map((one, i) => ({ gap: i === 0 ? gap : next, raw: one })));
    } else if (item.kind === 'linkStyle') {
      const before = edges.length;
      pieces.push(() => ({ gap, raw: looks.linkStyle(item, before) }));
    } else if (item.kind === 'look') pieces.push({ gap, raw: looks.look(item) });
    else if (item.kind === 'aside') pieces.push({ gap, raw: looks.aside(raw) });
    else pieces.push({ gap, raw });
  }
  function printBlock(block: Block, gap: string, around: string | undefined): void {
    const isLeft = now.groups.has(block.id);
    const group = isLeft ? block.id : around;
    const isLast = blocks.get(block.id) === block;
    pieces.push({ gap, raw: isLeft ? (isLast ? opening(block, plan) : block.raw) : undefined });
    block.items.forEach((item) => print(item, group));
    const own = indentOf(gap) ?? '';
    if (isLeft && isLast) append(block.items, block.id, indentIn(block.items, `${own}  `));
    const end = block.end ?? { gap: `${newline}${own}`, raw: 'end' };
    pieces.push({ gap: end.gap, raw: isLeft ? end.raw : undefined });
  }
  /** All that lies in no group, wherever this stands. */
  function printGlobal({ raw, items, end }: Block, gap: string, group: string | undefined): void {
    pieces.push({ gap, raw });
    items.forEach((item) => print(item, group));
    if (end !== undefined) pieces.push(end);
  }
  /** What is new in a group, or outside of all. */
  function append(items: readonly Item[], group: string | undefined, indent: string): void {
    now.nodes.forEach((node, id) => {
      if (node.group !== group || isNamed(id, group)) return;
      if (group === undefined && joined.has(id)) return;
      line(indent, `${id}${isTold(id) ? '' : freshDress(id)}`);
      mentioned(id, group);
    });
    now.groups.forEach(({ label, group: outer }, id) => {
      const block = blocks.get(id);
      const isThere = block !== undefined && (!hasMoved(id) || items.includes(block));
      if (outer !== group || isThere) return;
      if (block === undefined) {
        line(
          indent,
          `${text.kind === 'agents' ? 'flow' : 'subgraph'} ${id}${label === id ? '' : ` [${written(label)}]`}`,
        );
        append([], id, `${indent}  `);
        line(indent, 'end');
      } else printBlock(block, `${newline}${indent}`, group);
    });
  }

  text.items.forEach((item) => print(item, undefined));
  const indent = indentIn(text.items, '  ');
  append(text.items, undefined, indent);
  now.edges.forEach((edge, key) => {
    if (plan.isLaid(key)) return;
    const [from, to] = [edge.from, edge.to].map((id) => {
      const isNew = !isNamed(id);
      mentioned(id, undefined);
      return isNew ? `${id}${freshDress(id)}` : id;
    });
    line(indent, `${from ?? ''} ${linkFor(edge)} ${to ?? ''}`);
    lay(key);
  });
  const ready = pieces.map((piece) => (typeof piece === 'function' ? piece() : piece));
  const added = looks.added().map((raw) => ({ gap: `${newline}${indent}`, raw }));
  return { text: joinedPieces(text.head, [...ready, ...added], text.rest), edges };
}

/** The same text with a name for each group that has only a title. Without one nothing can be said of it. */
export function namedGroups(whole: string): string {
  const { head, items, rest } = parseFlow(whole);
  const taken = new Set(whole.match(/[\p{L}\p{N}_]+/gu));
  const textOf = (item: Item): string => {
    if (item.kind !== 'block') return `${item.gap}${item.raw}`;
    let open = item.raw;
    if (item.word !== 'global' && !/^(?:subgraph|flow)\s+[^\s["]+\s*(?:\[|@|$)/u.test(open)) {
      const id = freeName(item.label, taken);
      taken.add(id);
      open = `${item.word} ${id} [${written(item.label)}]`;
    }
    const end = item.end === undefined ? '' : `${item.end.gap}${item.end.raw}`;
    return `${item.gap}${open}${item.items.map(textOf).join('')}${end}`;
  };
  return `${head}${items.map(textOf).join('')}${rest}`;
}
