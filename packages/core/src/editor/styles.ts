/**
 * Styles in the editor. A thing goes by a style as long as it looks like it: when the style changes, the thing changes
 * with it, and one that is given another look by hand goes by the style no longer.
 */
import { newId } from '../id';
import { allStyles } from '../kit';
import type { Darks, Diagram, Line, Page, Shape, Thing } from '../model';
import { isTable } from '../shapes/tables';
import { anyOf } from '../shapes/things';
import {
  NO_STYLES,
  STYLED_PARTS,
  type ColorStyle,
  type LengthStyle,
  type StyledPart,
  type Styles,
  type TextStyle,
  type TextStyleLook,
} from '../style';
import type { Editor } from './editor';
import { patched } from './edits';
import { isLength, lengthened, lengthOf, lengthsAt, lengthSeen } from './lengths';
import { partsOf, withTableLook, withTableText } from './tableLooks';
import { colorCommands } from './usedColors';

const COLOR_PARTS = ['fill', 'stroke', 'color'] as const;
type Drawn = Shape | Line;

/** What a style says of a text, without its name. */
const textStyleOf = ({
  size,
  family,
  bold,
  italic,
  underline,
  strike,
  lineHeight,
  letterSpacing,
}: TextStyleLook): TextStyleLook => ({
  size,
  family,
  bold,
  italic,
  underline,
  strike,
  lineHeight,
  letterSpacing,
});
const sameText = (a: TextStyleLook, b: TextStyleLook): boolean =>
  JSON.stringify(textStyleOf(a)) === JSON.stringify(textStyleOf(b));

const colorStyleIn = (styles: Styles, id: string): ColorStyle | undefined =>
  styles.colors.find((one) => one.id === id);
const colorIn = (styles: Styles, id: string): string | undefined => colorStyleIn(styles, id)?.color;
const textIn = (styles: Styles, id: string): TextStyle | undefined =>
  styles.texts.find((one) => one.id === id);
const lengthIn = (styles: Styles, id: string): number | undefined =>
  styles.lengths?.find((one) => one.id === id)?.length;

const colorOf = ({ look, textLook }: Drawn, part: 'fill' | 'stroke' | 'color') =>
  part === 'color' ? textLook.color : look[part];
function colored(thing: Drawn, part: 'fill' | 'stroke' | 'color', color: string): Drawn {
  if (part === 'color') return { ...thing, textLook: { ...thing.textLook, color } };
  // The room behind the cells of a table has the color of the whole
  const body = part === 'fill' && isTable(thing) && thing.look.body === thing.look.fill;
  return { ...thing, look: { ...thing.look, [part]: color, ...(body ? { body: color } : {}) } };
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
  const over = look.paints?.flatMap(({ stops }) => stops.map((stop) => stop.color)) ?? [];
  const used = new Set([fill, gradient, body, stroke, textLook.color, textLook.back, ...over]);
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
/** The drawing with its things as their styles say. */
export function withStyles(before: Diagram, now: Diagram): Diagram {
  const [was, is] = [allStyles(before), allStyles(now)];
  const pages = now.pages.map((page, at) =>
    (was === is && page === before.pages[at]) || !areStyled(page.things)
      ? page
      : patched(
          page,
          page.things.flatMap(({ id, styled }) => (styled === undefined ? [] : [id])),
          (thing) => restyled(thing, was, is),
        ),
  );
  return pages.every((page, i) => page === now.pages[i]) ? now : { ...now, pages };
}

/** The things going by a style, or by none and as they look. */
function withStyle(
  page: Page,
  ids: readonly string[],
  part: StyledPart,
  style: string | undefined,
  styles: Styles = NO_STYLES,
): Page {
  const isOfText = part === 'color' || part === 'text';
  const all = isOfText ? [...ids, ...partsOf(page, ids)] : ids;
  const color = style === undefined ? undefined : colorIn(styles, style);
  const text = style === undefined ? undefined : textIn(styles, style);
  let next = page;
  if (part === 'text' && text !== undefined) next = withTableText(page, ids, textStyleOf(text));
  if (part === 'color' && color !== undefined) next = withTableText(page, ids, { color });
  if (part === 'fill' && color !== undefined)
    next = withTableLook(page, ids, { fill: color, gradient: undefined });
  if (part === 'stroke' && color !== undefined) next = withTableLook(page, ids, { stroke: color });
  const length = style === undefined || !isLength(part) ? undefined : lengthIn(styles, style);
  return patched(next, all, (thing) => {
    if (thing.kind === 'layer' || thing.styled?.[part] === style) return thing;
    const named = { ...thing, styled: { ...thing.styled, [part]: style } };
    return length === undefined || named.kind !== 'shape' || !isLength(part)
      ? named
      : lengthened(named, part, length);
  });
}

/** The styles with one more, made of how the thing looks. Nothing where the thing has nothing of the kind. */
function withNew(
  styles: Styles,
  thing: Drawn,
  part: StyledPart,
  named: { readonly id: string; readonly name: string },
): Styles | undefined {
  const { colors, texts, lengths = [] } = styles;
  if (part === 'text')
    return { ...styles, texts: [...texts, { ...named, ...textStyleOf(thing.textLook) }] };
  if (isLength(part)) {
    const length = lengthSeen(thing, part);
    return length === undefined
      ? undefined
      : { ...styles, lengths: [...lengths, { ...named, length }] };
  }
  const color = colorOf(thing, part);
  return color === undefined ? undefined : { ...styles, colors: [...colors, { ...named, color }] };
}

/** The parts of a thing that can go by a style, and whether it has something there to make one of. */
export const partsAt = (thing: Drawn): { part: StyledPart; isSet: boolean }[] =>
  STYLED_PARTS.flatMap((part): { part: StyledPart; isSet: boolean }[] => {
    if (isLength(part))
      return lengthsAt(thing).includes(part)
        ? [{ part, isSet: lengthSeen(thing, part) !== undefined }]
        : [];
    if (part === 'fill' && thing.kind !== 'shape') return [];
    return [{ part, isSet: part === 'text' || colorOf(thing, part) !== undefined }];
  });

export function styleCommands(editor: Editor) {
  const stylesNow = (): Styles => editor.diagram().styles ?? NO_STYLES;
  const put = (change: (styles: Styles) => Styles, group?: string): void => {
    editor.editAll(
      (diagram) => ({ ...diagram, styles: change(diagram.styles ?? NO_STYLES) }),
      group,
    );
  };
  return {
    ...colorCommands(editor),
    /** Those of the drawing itself, and not of its kits. */
    styles: stylesNow,
    addColorStyle(name: string, color: string): void {
      put((styles) => ({ ...styles, colors: [...styles.colors, { id: newId(), name, color }] }));
    },
    /** Of a color, a text or a length: the ids are of all of them together. */
    renameStyle(id: string, name: string): void {
      const named = <T extends { id: string }>(one: T): T =>
        one.id === id ? { ...one, name } : one;
      put(
        ({ colors, texts, lengths }) => ({
          colors: colors.map(named),
          texts: texts.map(named),
          lengths: lengths?.map(named),
        }),
        `style ${id} name`,
      );
    },
    changeColorStyle(id: string, change: Partial<Omit<ColorStyle, 'id'>>): void {
      put(
        (styles) => ({
          ...styles,
          colors: styles.colors.map((one) => (one.id === id ? { ...one, ...change } : one)),
        }),
        `style ${id} ${Object.keys(change).join(' ')}`,
      );
    },
    changeTextStyle(id: string, change: Partial<Omit<TextStyle, 'id'>>): void {
      put(
        (styles) => ({
          ...styles,
          texts: styles.texts.map((one) => (one.id === id ? { ...one, ...change } : one)),
        }),
        `style ${id} ${Object.keys(change).join(' ')}`,
      );
    },
    addLengthStyle(name: string, length: number): void {
      put(({ lengths = [], ...styles }) => ({
        ...styles,
        lengths: [...lengths, { id: newId(), name, length }],
      }));
    },
    changeLengthStyle(id: string, change: Partial<Omit<LengthStyle, 'id'>>): void {
      put(
        (styles) => ({
          ...styles,
          lengths: styles.lengths?.map((one) => (one.id === id ? { ...one, ...change } : one)),
        }),
        `style ${id} ${Object.keys(change).join(' ')}`,
      );
    },
    /** What goes by the style stays as it looks. */
    removeStyle(id: string): void {
      put(({ colors, texts, lengths }) => ({
        colors: colors.filter((one) => one.id !== id),
        texts: texts.filter((one) => one.id !== id),
        lengths: lengths?.filter((one) => one.id !== id),
      }));
    },
    /** Lets what is chosen go by a style. */
    applyStyle(part: StyledPart, style: string | undefined): void {
      editor.edit((page) =>
        withStyle(page, editor.selection(), part, style, allStyles(editor.diagram())),
      );
    },
    /** Makes a style of how the first chosen thing looks, that what is chosen goes by. */
    makeStyle(part: StyledPart, name: string): void {
      const first = editor.chosen().find((thing) => thing.kind !== 'layer');
      if (first === undefined) return;
      const id = newId();
      const styles = withNew(stylesNow(), first, part, { id, name });
      if (styles === undefined) return;
      const shown = editor.page().id;
      editor.editAll((diagram) => ({
        ...diagram,
        styles,
        pages: diagram.pages.map((page) =>
          page.id === shown ? withStyle(page, editor.selection(), part, id, styles) : page,
        ),
      }));
    },
  };
}
