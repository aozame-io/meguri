/** The look of one thing for others, chosen by what they are, and shapes the other way around. */
import { styleChanges, styleTextOf, withStyleChanges } from '../file/styleText';
import type { Line, Page, Shape, Thing } from '../model';
import { sameCorners } from '../shapes/corners';
import { isLocked } from '../shapes/place';
import { styledBy } from '../style';
import { PLAIN_FLOW } from '../textFlow';
import type { Editor } from './editor';
import { patched } from './edits';
import { lookSeen, withTableLook, withTableText } from './tableLooks';

type Drawn = Shape | Line;

/** The page with the look of `from` on the things: what has no meaning for one of them is left out. */
function dressed(page: Page, ids: readonly string[], from: Drawn): Page {
  const { textLook } = from;
  const isLine = from.kind === 'line';
  const {
    fill,
    gradient,
    gradientTo,
    body,
    rounded,
    shade,
    paints,
    border,
    effects,
    mix,
    ...rest
  } = from.kind === 'shape' ? lookSeen(page, from) : from.look;
  // What it does not say goes from the others too
  const drawn = { fade: undefined, dashStays: undefined, ...rest };
  const { beside, inset, sideways, align, valign, back, edge, wraps, ...letters } = textLook;
  const kinds = new Map(page.things.map((thing) => [thing.id, thing.kind]));
  const [alike, others] = [
    ids.filter((id) => kinds.get(id) === from.kind),
    ids.filter((id) => kinds.get(id) !== from.kind),
  ];
  const inside = isLine
    ? {}
    : { fill, gradient, gradientTo, body, shade, paints, border, effects, mix };
  let next = withTableLook(page, alike, { ...drawn, ...inside, rounded });
  next = withTableLook(next, others, drawn);
  next = withTableText(next, ids, { ...PLAIN_FLOW, ...letters });
  next = withTableText(
    next,
    alike,
    isLine ? { back, edge } : { beside, inset, sideways, align, valign, back, edge, wraps },
  );
  return patched(next, alike, (thing): Thing => {
    if (thing.kind === 'layer') return thing;
    const { styled } = from;
    if (thing.kind === 'shape' && from.kind === 'shape')
      return {
        ...sameCorners(thing, from),
        // How things lie in it is no look, and stays its own
        styled: styledBy(
          (part) =>
            (part === 'gap' || part === 'across' || part === 'down' ? thing.styled : styled)?.[
              part
            ],
        ),
      };
    if (thing.kind === 'shape' || from.kind !== 'line') return { ...thing, styled };
    const { route, leans, apart, upright, curved, start, end, flow, jump } = from;
    const way = { route, leans, apart, upright, curved, start, end, flow, jump, body: from.body };
    return { ...thing, styled, ...way };
  });
}

export function lookCommands(editor: Editor) {
  let kept: Drawn | undefined;
  const drawn = (): Drawn[] => editor.chosen().filter((thing) => thing.kind !== 'layer');
  return {
    /** Keeps the look of the chosen thing, for others. */
    copyLook(): void {
      [kept] = drawn();
    },
    hasLook: (): boolean => kept !== undefined,
    /** Gives the chosen things the look that was kept. */
    pasteLook(): void {
      const from = kept;
      if (from !== undefined) editor.edit((page) => dressed(page, editor.selection(), from));
    },
    /** The look of the first chosen thing as the text that a `.drawio` file has for it, a key on each line. */
    styleText: (): string | undefined => {
      const [first] = drawn();
      return first === undefined ? undefined : styleTextOf(first);
    },
    /** Takes that text back, changed. The other chosen things get what was changed in it, and keep the rest of theirs. */
    setStyleText(text: string): void {
      const [first] = drawn();
      if (first === undefined) return;
      const changes = styleChanges(first, text);
      if (Object.keys(changes).length === 0) return;
      editor.edit((page) =>
        patched(page, editor.selection(), (thing) =>
          thing.kind === 'layer' ? thing : withStyleChanges(thing, changes),
        ),
      );
    },
    /** Chooses all shapes, or all lines, that can be chosen and lie in no other shape. */
    selectKind(kind: 'shape' | 'line'): void {
      const { family, order } = editor.scene();
      const free = order.filter(
        (thing) =>
          thing.kind === kind &&
          !isLocked(family, thing) &&
          family.byId.get(thing.parent ?? '')?.kind === 'layer',
      );
      editor.select(free.map(({ id }) => id));
    },
    /** Turns each chosen shape the other way around, in its own place. */
    flip(axis: 'x' | 'y'): void {
      editor.edit((page) =>
        patched(page, editor.selection(), (thing) => {
          if (thing.kind !== 'shape') return thing;
          return axis === 'x'
            ? { ...thing, flipX: !thing.flipX }
            : { ...thing, flipY: !thing.flipY };
        }),
      );
    },
  };
}
