/** Activity diagrams of PlantUML, whose steps follow each other line by line: `start`, `:do this;`, `if (ready?) then (yes)`. */
import { readLines } from '../written/lines';
import { drafting, type Sketch, type SketchNode } from '../written/sketch';
import { BLACK } from '../written/states';
import { labelOf } from '../written/words';
import { BAR, type Block, DOT, inOne, STEP, STEPS, type Tip } from './steps';
import { colorIn, lookIn, PASSED, saidIn } from './text';

const wayFrom = (from: string | undefined, label = ''): Tip[] =>
  from === undefined ? [] : [{ from, label: saidIn(label) }];

export function readActivity(text: string): Sketch {
  const draft = drafting();
  const names = new Map<string, number>();
  const blocks: Block[] = [];
  let tips: Tip[] = [];
  let pending: string | undefined;
  let last: string | undefined;
  let lane: string | undefined;
  /** `label` stands before the step that a `goto` leads to. */
  const marks = new Map<string, string>();
  const jumps: (Tip & { readonly to: string })[] = [];
  let marked: string[] = [];

  /** A name that stays the same when other steps come or go. */
  const nameFor = (said: string): string => {
    const count = (names.get(said) ?? 0) + 1;
    names.set(said, count);
    return count === 1 ? said : `${said} ${String(count)}`;
  };
  const join = ({ from, label }: Tip, to: string): void => {
    const words = pending ?? label;
    draft.edges.push({ from, to, label: words, start: 'none', end: 'classic' });
  };
  const place = (said: string, what: Partial<SketchNode>): string => {
    const label = saidIn(said);
    const id = nameFor(label === '' ? (what.shape ?? '') : label);
    draft.node(id, { shape: 'roundedRectangle', ...what, label });
    tips.forEach((tip) => {
      join(tip, id);
    });
    pending = undefined;
    marked.forEach((name) => {
      marks.set(name, id);
    });
    marked = [];
    blocks.forEach((block) => {
      if (block.kind === 'repeat') block.at ??= id;
    });
    tips = [{ from: id, label: '' }];
    last = id;
    return id;
  };
  const step = (found: Readonly<Record<string, string | undefined>>): string => {
    const { color, said = '', sign = '' } = found;
    // The end of a mark such as </b> is none of the step
    const isMark = sign === '>' && /<\/?\w+$/u.test(said);
    return place(isMark ? `${said}>` : said, { ...STEPS[isMark ? '' : sign], look: lookIn(color) });
  };
  const ask = (said: string): string => place(said, { shape: 'rhombus' });
  const begin = (kind: Block['kind'], at?: string): void => {
    blocks.push({ kind, at, done: [], hasElse: false });
  };
  const inner = (...kinds: readonly Block['kind'][]): Block | undefined => {
    const block = blocks.at(-1);
    return block !== undefined && kinds.includes(block.kind) ? block : undefined;
  };
  const end = (...kinds: readonly Block['kind'][]): Block | undefined =>
    inner(...kinds) === undefined ? undefined : blocks.pop();
  /** The lines that go back to where a loop begins, through a step of their own if it has one. */
  const goBack = ({ back }: Block, to: string | undefined): void => {
    if (to === undefined) return;
    const on = back ?? to;
    tips.forEach((tip) => {
      join(tip, on);
    });
    pending = undefined;
    if (back !== undefined) join({ from: back, label: '' }, to);
  };

  readLines(inOne(text), [
    [/^start$/iu, () => place('', { shape: 'ellipse', size: DOT, look: BLACK })],
    [
      /^(?:stop|end)$/iu,
      () => {
        place('', { shape: 'doubleEllipse', size: DOT });
        tips = [];
      },
    ],
    [
      /^(?:kill|detach)$/iu,
      () => {
        tips = [];
      },
    ],
    [new RegExp(`^${STEP}$`, 'u'), step],
    [
      /^if ?\((?<asked>.*?)\) ?(?:(?:is|equals?) ?\((?<is>.*?)\) ?)?(?:then)? ?(?:\((?<yes>.*)\))?$/iu,
      ({ asked = '', is, yes }) => {
        const id = ask(asked);
        begin('if', id);
        tips = wayFrom(id, is ?? yes);
      },
    ],
    [
      /^(?:\((?<no>.*?)\) ?)?else ?if ?\((?<asked>.*?)\) ?(?:(?:is|equals?) ?\((?<is>.*?)\) ?)?(?:then)? ?(?:\((?<yes>.*)\))?$/iu,
      ({ no, asked = '', is, yes }) => {
        const block = inner('if');
        if (block === undefined) return null;
        block.done.push(...tips);
        tips = wayFrom(block.at, no);
        block.at = ask(asked);
        tips = wayFrom(block.at, is ?? yes);
        return true;
      },
    ],
    [
      /^else ?(?:\((?<no>.*)\))?$/iu,
      ({ no }) => {
        const block = inner('if');
        if (block === undefined) return null;
        block.done.push(...tips);
        block.hasElse = true;
        tips = wayFrom(block.at, no);
        return true;
      },
    ],
    [
      /^end ?if$/iu,
      () => {
        const block = end('if');
        if (block === undefined) return null;
        tips = [...block.done, ...tips, ...(block.hasElse ? [] : wayFrom(block.at))];
        return true;
      },
    ],
    [/^switch ?\((?<asked>.*)\)$/iu, ({ asked = '' }) => begin('switch', ask(asked))],
    [
      /^case ?\((?<is>.*)\)$/iu,
      ({ is }) => {
        const block = inner('switch');
        if (block === undefined) return null;
        // Before the first one there is only the question
        if (block.hasElse) block.done.push(...tips);
        block.hasElse = true;
        tips = wayFrom(block.at, is);
        return true;
      },
    ],
    [
      /^end ?switch$/iu,
      () => {
        const block = end('switch');
        if (block === undefined) return null;
        tips = [...block.done, ...tips];
        return true;
      },
    ],
    [
      /^while ?\((?<asked>.*?)\) ?(?:is ?\((?<yes>.*)\))?$/iu,
      ({ asked = '', yes }) => {
        const id = ask(asked);
        begin('while', id);
        tips = wayFrom(id, yes);
      },
    ],
    [
      /^end ?while ?(?:\((?<no>.*)\))?$/iu,
      ({ no }) => {
        const block = end('while');
        if (block === undefined) return null;
        goBack(block, block.at);
        tips = [...wayFrom(block.at, no), ...block.done];
        return true;
      },
    ],
    [
      /^repeat ?while ?(?:\((?<asked>.*?)\))? ?(?:is ?\((?<yes>.*?)\))? ?(?:not ?\((?<no>.*)\))?$/iu,
      ({ asked = '', yes, no }) => {
        const block = end('repeat');
        if (block === undefined) return null;
        const first = block.at;
        const id = ask(asked);
        tips = wayFrom(id, yes);
        goBack(block, first);
        tips = [...wayFrom(id, no), ...block.done];
        return true;
      },
    ],
    [
      new RegExp(String.raw`^repeat ?(?<first>${STEP})?$`, 'iu'),
      (found) => {
        begin('repeat');
        if (found['first'] !== undefined) step(found);
      },
    ],
    [
      new RegExp(`^backward ?${STEP}$`, 'iu'),
      ({ color, said = '' }) => {
        const block = inner('while', 'repeat');
        if (block === undefined) return null;
        const label = saidIn(said);
        block.back = nameFor(label);
        draft.node(block.back, { label, shape: 'roundedRectangle', look: lookIn(color) });
        return true;
      },
    ],
    [
      /^break$/iu,
      () => {
        const loop = blocks.findLast(({ kind }) => kind === 'while' || kind === 'repeat');
        if (loop === undefined) return null;
        loop.done.push(...tips);
        tips = [];
        return true;
      },
    ],
    [/^(?:fork|split)$/iu, () => begin('fork', place('', BAR))],
    [
      /^(?:fork|split) ?again$/iu,
      () => {
        const block = inner('fork');
        if (block === undefined) return null;
        block.done.push(...tips);
        tips = wayFrom(block.at);
        return true;
      },
    ],
    [
      /^(?:end ?(?<word>fork|split|merge))(?: ?\{.*\})?$/iu,
      ({ word = '' }) => {
        const block = end('fork');
        if (block === undefined) return null;
        tips = [...block.done, ...tips];
        if (tips.length > 0 && word.toLowerCase() !== 'merge') place('', BAR);
        return true;
      },
    ],
    [/^-(?:\[[^\]]*\])?-?>? ?(?<said>.*)$/u, ({ said = '' }) => void (pending = saidIn(said))],
    [
      /^\((?<letter>[^)*]{1,2})\)$/u,
      ({ letter = '' }) => place(letter, { shape: 'circle', size: { width: 30, height: 30 } }),
    ],
    [
      /^\|(?:(?<color>#\w+)\|)?(?<name>[^|]+)\|(?<title>[^|]+)?\|?$/u,
      ({ color, name = '', title }) => {
        if (lane !== undefined) draft.closeGroup();
        lane = name;
        const known = draft.groups.get(name)?.label;
        const look = color === undefined ? {} : { look: { fill: colorIn(color) } };
        draft.openGroup(name, title === undefined ? (known ?? saidIn(name)) : saidIn(title), look);
      },
    ],
    [
      /^(?:partition|group|package|rectangle|card) (?:(?<first>#\S+) )?(?<name>"[^"]*"|[^{#]+?) ?(?<color>#\S+)?(?: ?\{)?$/iu,
      ({ name = '', first, color = first }) => {
        draft.openGroup(nameFor(labelOf(name)), saidIn(name), { look: lookIn(color) });
      },
    ],
    [/^(?:\}|end ?(?:partition|group))$/iu, () => (draft.closeGroup() ? true : null)],
    [
      /^(?:floating )?note(?: (?:left|right))?(?: ?#\S+)? ?: ?(?<said>.*)$/iu,
      ({ said = '' }) => {
        const label = saidIn(said);
        const id = nameFor(`note ${label}`);
        draft.node(id, { label, shape: 'note' });
        if (last === undefined) return;
        const look = { dash: [3, 3] };
        draft.edges.push({ from: last, to: id, label: '', start: 'none', end: 'none', look });
      },
    ],
    [/^label (?<name>\S+)$/iu, ({ name = '' }) => marked.push(name)],
    [
      /^goto (?<to>\S+)$/iu,
      ({ to = '' }) => {
        jumps.push(...tips.map(({ from, label }) => ({ from, label: pending ?? label, to })));
        tips = [];
        pending = undefined;
      },
    ],
    [PASSED, () => undefined],
  ]);
  jumps.forEach(({ to: name, ...tip }) => {
    const to = marks.get(name);
    if (to !== undefined) draft.edges.push({ ...tip, to, start: 'none', end: 'classic' });
  });
  const sketch = draft.finish();
  const lanes = new Set(
    sketch.groups.filter(({ group }) => group === undefined).map(({ id }) => id),
  );
  const hasLanes =
    lane !== undefined &&
    lanes.size === sketch.groups.length &&
    sketch.nodes.every(({ group }) => lanes.has(group ?? ''));
  return { ...sketch, hasLanes };
}
