/** Styles in the editor: made, changed, and given to what is chosen. */
import { type Color, StyleId, type ThingId } from '../brands';
import { freshId } from '../id';
import { allStyles } from '../kit';
import { plain, type Page } from '../model';
import { altered, inMode, modesOn } from '../modes';
import {
  eachStyle,
  NO_STYLES,
  STYLED_PARTS,
  textStyleOf,
  type ColorStyle,
  type LengthStyle,
  type StyledPart,
  type Styles,
  type SwitchStyle,
  type TextStyle,
  type WordStyle,
} from '../style';
import type { Editor } from './editor';
import { patched } from './edits';
import { isLength, lengthened, lengthsAt, lengthSeen } from './lengths';
import { modeCommands } from './modes';
import { colorIn, colorOf, lengthIn, spoken, textIn, type Drawn } from './restyling';
import { type Stray, strayColors } from './strays';
import { partsOf, withTableLook, withTableText } from './tableLooks';
import { colorCommands } from './usedColors';

/** The things going by a style, or by none and as they look. */
function withStyle(
  page: Page,
  ids: readonly ThingId[],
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
    if (part === 'words' || part === 'shown') return spoken(named, styles);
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
  named: { readonly id: StyleId; readonly name: string },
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
  const { words = [], switches = [] } = styles;
  if (part === 'words')
    return { ...styles, words: [...words, { ...named, words: plain(thing.text) }] };
  if (part === 'shown')
    return { ...styles, switches: [...switches, { ...named, on: !thing.hidden }] };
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
    if (part === 'words') return [{ part, isSet: plain(thing.text) !== '' }];
    if (part === 'text' || part === 'shown') return [{ part, isSet: true }];
    return [{ part, isSet: colorOf(thing, part) !== undefined }];
  });

type Change<T> = Partial<Omit<T, 'id' | 'modes'>>;
export function styleCommands(editor: Editor) {
  const stylesNow = (): Styles => editor.diagram().styles ?? NO_STYLES;
  const put = (change: (styles: Styles) => Styles, group?: string): void => {
    editor.editAll(
      (diagram) => ({ ...diagram, styles: change(diagram.styles ?? NO_STYLES) }),
      group,
    );
  };
  /** Changes one style in the mode that the drawing is in. */
  const alter = (id: string, change: { name?: string }): void => {
    put((styles) => altered(styles, id, change), `style ${id} ${Object.keys(change).join(' ')}`);
  };
  const strays = strayColors(editor);
  return {
    ...colorCommands(editor),
    /** The colors on the page that are nearly those of a style, but do not go by it. */
    strayColors: strays,
    /** Lets them go by those styles. */
    styleStrays(these: readonly Stray[] = strays()): void {
      const isFor = modesOn(editor.page(), allStyles(editor.diagram()));
      editor.edit((page) =>
        these.reduce(
          (next, { style, at }) =>
            at.reduce((so, { id, part }) => withStyle(so, [id], part, style.id, isFor(id)), next),
          page,
        ),
      );
    },
    ...modeCommands(editor),
    /** Those of the drawing itself, and not of its kits, as they are in its mode. */
    styles: (): Styles => inMode(stylesNow(), stylesNow().mode),
    addColorStyle(name: string, color: Color): void {
      put((styles) => ({
        ...styles,
        colors: [...styles.colors, { id: freshId(StyleId), name, color }],
      }));
    },
    /** Whatever it is for: the ids are of all of them together. */
    renameStyle(id: string, name: string): void {
      alter(id, { name });
    },
    changeColorStyle(id: string, change: Change<ColorStyle>): void {
      alter(id, change);
    },
    changeTextStyle(id: string, change: Change<TextStyle>): void {
      alter(id, change);
    },
    addLengthStyle(name: string, length: number): void {
      put(({ lengths = [], ...styles }) => ({
        ...styles,
        lengths: [...lengths, { id: freshId(StyleId), name, length }],
      }));
    },
    changeLengthStyle(id: string, change: Change<LengthStyle>): void {
      alter(id, change);
    },
    addWordStyle(name: string, words: string): void {
      put((styles) => ({
        ...styles,
        words: [...(styles.words ?? []), { id: freshId(StyleId), name, words }],
      }));
    },
    changeWordStyle(id: string, change: Change<WordStyle>): void {
      alter(id, change);
    },
    addSwitchStyle(name: string, on: boolean): void {
      put((styles) => ({
        ...styles,
        switches: [...(styles.switches ?? []), { id: freshId(StyleId), name, on }],
      }));
    },
    changeSwitchStyle(id: string, change: Change<SwitchStyle>): void {
      alter(id, change);
    },
    /** What goes by the style stays as it looks. */
    removeStyle(id: string): void {
      put((styles) => eachStyle(styles, (those) => those.filter((one) => one.id !== id)));
    },
    /** Lets what is chosen go by a style. */
    applyStyle(part: StyledPart, style: StyleId | undefined): void {
      const isFor = modesOn(editor.page(), allStyles(editor.diagram()));
      editor.edit((page) =>
        [...Map.groupBy(editor.selection(), isFor)].reduce(
          (next, [styles, ids]) => withStyle(next, ids, part, style, styles),
          page,
        ),
      );
    },
    /** Makes a style of how the first chosen thing looks, that what is chosen goes by. */
    makeStyle(part: StyledPart, name: string): void {
      const first = editor.chosen().find((thing) => thing.kind !== 'layer');
      if (first === undefined) return;
      const id = freshId(StyleId);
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
