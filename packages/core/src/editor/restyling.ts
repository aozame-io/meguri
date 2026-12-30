import type { Color } from '../brands';
import { allStyles } from '../kit';
import { plain, type Darks, type Diagram, type Line, type Shape, type Thing } from '../model';
import { inEachMode, modesOn } from '../modes';
/**
 * What goes by a style changes with it: a thing goes by one as long as it looks like it, and one that is given another
 * look by hand goes by it no longer.
 */
import { stopsSeen } from '../paint';
import { familyOf } from '../shapes/place';
import { isTable } from '../shapes/tables';
import { anyOf } from '../shapes/things';
import {
  STYLED_PARTS,
  textStyleOf,
  type ColorStyle,
  type Styles,
  type TextStyle,
  type TextStyleLook,
} from '../style';
import { patched } from './edits';
import { isLength, lengthened, lengthOf } from './lengths';
import { repapered } from './theming';

const COLOR_PARTS = ['fill', 'stroke', 'color'] as const;
export type Drawn = Shape | Line;

const sameText = (a: TextStyleLook, b: TextStyleLook): boolean =>
  JSON.stringify(textStyleOf(a)) === JSON.stringify(textStyleOf(b));

const colorStyleIn = (styles: Styles, id: string): ColorStyle | undefined =>
  styles.colors.find((one) => one.id === id);
export const colorIn = (styles: Styles, id: string): Color | undefined =>
  colorStyleIn(styles, id)?.color;
export const textIn = (styles: Styles, id: string): TextStyle | undefined =>
  styles.texts.find((one) => one.id === id);
export const lengthIn = (styles: Styles, id: string): number | undefined =>
  styles.lengths?.find((one) => one.id === id)?.length;

export const colorOf = ({ look, textLook }: Drawn, part: 'fill' | 'stroke' | 'color') =>
  part === 'color' ? textLook.color : look[part];
function colored(thing: Drawn, part: 'fill' | 'stroke' | 'color', color: Color): Drawn {
  if (part === 'color') return { ...thing, textLook: { ...thing.textLook, color } };
  // The room behind the cells of a table has the color of the whole
  const body = part === 'fill' && isTable(thing) && thing.look.body === thing.look.fill;
  return { ...thing, look: { ...thing.look, [part]: color, ...(body ? { body: color } : {}) } };
}

/** A length can be said too, as a number. */
const wordsIn = (styles: Styles, id: string): string | undefined =>
  styles.words?.find((one) => one.id === id)?.words ?? lengthIn(styles, id)?.toString();
const switchIn = (styles: Styles, id: string): boolean | undefined =>
  styles.switches?.find((one) => one.id === id)?.on;
/** With these words, which look as its first ones did. */
export const saying = (thing: Drawn, words: string): Drawn => ({
  ...thing,
  text: words === '' ? [] : [{ ...thing.text[0], text: words }],
});
/** The thing with what its styles say of its words, and of whether it is seen. */
export function spoken(thing: Drawn, styles: Styles): Drawn {
  const { words = '', shown = '' } = thing.styled ?? {};
  const [text, on] = [wordsIn(styles, words), switchIn(styles, shown)];
  const said = text === undefined || text === plain(thing.text) ? thing : saying(thing, text);
  return on === undefined || said.hidden === !on ? said : { ...said, hidden: !on };
}

const worded = (thing: Drawn, style: TextStyle): Drawn => ({
  ...thing,
  textLook: { ...thing.textLook, ...textStyleOf(style) },
});

/** The dark colors of the thing as its styles are now. A color that is no longer on it needs none. */
function darksFor(thing: Drawn, was: Styles, is: Styles): Darks | undefined {
  const { look, textLook, styled = {}, darks } = thing;
  const now = new Map(Object.entries(darks ?? {}));
  COLOR_PARTS.forEach((part) => {
    const id = styled[part] ?? '';
    const [before, style] = [colorStyleIn(was, id), colorStyleIn(is, id)];
    if (style === undefined) return;
    if (before?.dark !== undefined && now.get(before.color) === before.dark)
      now.delete(before.color);
    if (style.dark !== undefined) now.set(style.color, style.dark);
  });
  const { fill, gradient, body, stroke } = look;
  const over = look.paints?.flatMap((paint) => stopsSeen(paint).map((stop) => stop.color)) ?? [];
  const used = new Set<string | undefined>([
    fill,
    gradient,
    body,
    stroke,
    textLook.color,
    textLook.back,
    ...over,
  ]);
  const next = Object.fromEntries([...now].filter(([light]) => used.has(light)));
  if (JSON.stringify(next) === JSON.stringify(darks ?? {})) return darks;
  // The cell of a file may say other ones, so that there are none has to be said too
  return Object.keys(next).length === 0 && thing.kept === undefined ? undefined : next;
}

/** The thing as its styles are now, and going only by those that it looks like. */
function restyled(thing: Thing, was: Styles, is: Styles): Thing {
  if (thing.kind === 'layer' || thing.styled === undefined) return thing;
  const { styled: ids } = thing;
  let next: Drawn = thing;
  const styled: Record<string, string> = {};
  STYLED_PARTS.forEach((part) => {
    const id = ids[part];
    if (id === undefined) return;
    if (part === 'text') {
      const [before, now] = [textIn(was, id), textIn(is, id)];
      if (now === undefined) return;
      if (before !== undefined && sameText(before, next.textLook) && !sameText(before, now))
        next = worded(next, now);
      if (sameText(now, next.textLook)) styled[part] = id;
      return;
    }
    if (isLength(part)) {
      const [before, now] = [lengthIn(was, id), lengthIn(is, id)];
      if (now === undefined) return;
      if (before !== now && before === lengthOf(next, part) && next.kind === 'shape')
        next = lengthened(next, part, now);
      if (lengthOf(next, part) === now) styled[part] = id;
      return;
    }
    if (part === 'words') {
      const [before, now] = [wordsIn(was, id), wordsIn(is, id)];
      if (now === undefined) return;
      if (before !== now && before === plain(next.text)) next = saying(next, now);
      if (plain(next.text) === now) styled[part] = id;
      return;
    }
    if (part === 'shown') {
      const [before, now] = [switchIn(was, id), switchIn(is, id)];
      if (now === undefined) return;
      if (before !== now && before === !next.hidden) next = { ...next, hidden: !now };
      if (next.hidden === !now) styled[part] = id;
      return;
    }
    const [before, now] = [colorIn(was, id), colorIn(is, id)];
    if (now === undefined) return;
    if (before !== now && before === colorOf(next, part)) next = colored(next, part, now);
    if (colorOf(next, part) === now) styled[part] = id;
  });
  const darks = darksFor(next, was, is);
  if (darks !== next.darks) next = { ...next, darks };
  const { styled: old } = thing;
  if (STYLED_PARTS.every((part) => styled[part] === old[part])) return next;
  return { ...next, styled: Object.keys(styled).length === 0 ? undefined : styled };
}

const areStyled = anyOf((thing) => thing.styled !== undefined);
/** How the styles were for a thing that is new on the page: as in the mode that it looks like. */
const agreeing = (thing: Thing, styles: Styles): Styles =>
  inEachMode(styles).find((those) => restyled(thing, those, those) === thing) ?? styles;

/** The drawing with its things as their styles say. */
export function withStyles(before: Diagram, next: Diagram): Diagram {
  const now = repapered(before, next);
  const [was, is] = [allStyles(before), allStyles(now)];
  const pages = now.pages.map((page, at) => {
    const old = before.pages[at];
    if ((was === is && page === old) || !areStyled(page.things)) return page;
    const isFor = modesOn(page, is);
    const { byId } = familyOf(old?.id === page.id ? old.things : []);
    const then = old === undefined ? undefined : modesOn(old, was);
    return patched(
      page,
      page.things.flatMap(({ id, styled }) => (styled === undefined ? [] : [id])),
      (thing) =>
        restyled(
          thing,
          then !== undefined && byId.has(thing.id) ? then(thing.id) : agreeing(thing, was),
          isFor(thing.id),
        ),
    );
  });
  return pages.every((page, i) => page === now.pages[i]) ? now : { ...now, pages };
}
