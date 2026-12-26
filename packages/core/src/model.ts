/** What a drawing is made of: values that never change, so an edit makes a new page that shares the rest with the old one.
 * The form is our own; file/ reads `.drawio` files into it and writes it back. */
import type { About } from './about';
import type { Body } from './body';
import type { Box, Point } from './canvas/geometry';
import type { Arranged } from './columns';
import type { Comment } from './comment';
import type { Component } from './component';
import type { XmlElement } from './file/xml';
import type { Flow } from './flow';
import { newId } from './id';
import type { Jump } from './jump';
import type { Kit } from './kit';
import type { ListKind } from './lists';
import type { Passage } from './passage';
import type { Pictured } from './picture';
import type { Rule } from './rule';
import type { Fade, Shade } from './shade';
import type { Way } from './shapes/knots';
import type { Sketch } from './sketch';
import type { Sides } from './stack';
import type { Styled, Styles } from './style';
import type { TextFlow } from './textFlow';

export type { About, Datum } from './about';
export type { Flow } from './flow';
export type { Fade } from './shade';
export { SKETCH_FILLS, type Sketch, type SketchFill } from './sketch';

/** A piece of a text with one look. What is left out is as the whole text is. */
export type Run = {
  readonly text: string;
  readonly bold?: boolean | undefined;
  readonly italic?: boolean | undefined;
  readonly underline?: boolean | undefined;
  readonly strike?: boolean | undefined;
  readonly color?: string | undefined;
  readonly size?: number | undefined;
  readonly family?: string | undefined;
  /** A color behind these letters. */
  readonly back?: string | undefined;
  /** Small, below or above the others. */
  readonly level?: 'sub' | 'sup' | undefined;
  /** For the line that begins with it. */
  readonly align?: 'left' | 'center' | 'right' | undefined;
  /** The same for a line with a dot or a number before it, and for how many steps further in it stands. */
  readonly list?: ListKind | undefined;
  readonly depth?: number | undefined;
};
/** A text with its line breaks (`\n`) in it. */
export type RichText = readonly Run[];

export type Look = {
  /** A CSS color, or nothing for no fill. */
  readonly fill: string | undefined;
  /** A second color that the fill runs into. */
  readonly gradient: string | undefined;
  readonly gradientTo: 'north' | 'east' | 'south' | 'west' | 'radial';
  /** The color of a lane below its title; nothing lets the paper be seen. */
  readonly body: string | undefined;
  readonly stroke: string | undefined;
  readonly strokeWidth: number;
  /** The lengths of the dashes and the gaps, for a line of width 1; none for a whole line. */
  readonly dash: readonly number[];
  /** Those lengths are for a line of any width. */
  readonly dashStays?: boolean | undefined;
  /** From 0 to 1. */
  readonly opacity: number;
  readonly fade?: Fade | undefined;
  readonly rounded: boolean;
  readonly shadow: boolean;
  /** Left out, it is the usual shadow. */
  readonly shade?: Shade | undefined;
  /** Drawn as if by hand. */
  readonly sketch: Sketch | undefined;
};

export type TextLook = TextFlow & {
  readonly size: number;
  readonly family: string;
  readonly color: string;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly underline: boolean;
  readonly strike: boolean;
  /** From one line to the next, in text sizes. */
  readonly lineHeight: number;
  /** Between the letters, in pixels. Less than 0, they stand closer. */
  readonly letterSpacing: number;
  readonly align: 'left' | 'center' | 'right';
  readonly valign: 'top' | 'middle' | 'bottom';
  /** Whether long lines go on below; else they run over the edge. */
  readonly wraps: boolean;
  /** Written from the bottom to the top. */
  readonly sideways: boolean;
  /** It is not shown. */
  readonly unseen?: boolean | undefined;
  /** A color behind the letters. */
  readonly back: string | undefined;
  readonly edge?: string | undefined;
  /** Beside, above or below the shape rather than on it: -1, 0 or 1 on each axis. */
  readonly beside: Point;
  readonly inset: Sides;
};

/** What was read from a file, so that writing changes only what was edited. */
export type Kept = {
  readonly cell: XmlElement;
  /** `object` or `UserObject`, which carries data around the cell. */
  readonly around: XmlElement | undefined;
};

/** What stands for some of the colors of a thing on dark paper, by those colors. The others get one that is worked out. */
export type Darks = Readonly<Record<string, string>>;

type Common = About & {
  readonly id: string;
  /** What it lies in: a layer, or another shape. */
  readonly parent: string | undefined;
  readonly text: RichText;
  /** The component it is a copy of, or the thing in it that this one stands for in a copy. */
  readonly copyOf?: string | undefined;
  /** The same for things that stand for each other in the variants of a component. */
  readonly role?: string | undefined;
  readonly styled?: Styled | undefined;
  readonly darks?: Darks | undefined;
  readonly hidden: boolean;
  readonly locked: boolean;
  /** Whether the rules of the page leave it as it is. */
  readonly unruled?: boolean | undefined;
  readonly kept: Kept | undefined;
};
export type Layer = Common & { readonly kind: 'layer' };

export type Shape = Common &
  Pictured &
  Arranged & {
    readonly kind: 'shape';
    readonly component?: Component | undefined;
    /** The name of the form: `rectangle`, `ellipse`… One we do not know is drawn as a rectangle. */
    readonly shape: string;
    /** Its place in what it lies in. */
    readonly box: Box;
    /** In degrees, clockwise around the middle. */
    readonly rotation: number;
    readonly flipX: boolean;
    readonly flipY: boolean;
    /** The numbers that bend the form: how far a corner is cut, how high a lid is. */
    readonly params: Readonly<Record<string, number>>;
    /** Whether other shapes can be put into it. */
    readonly container: boolean;
    /** Folded: only its title is seen, and nothing that lies in it. */
    readonly collapsed: boolean;
    /** Whether it can be folded by its sign. */
    readonly foldable: boolean;
    /** The size it takes when it is folded next, or opened again. */
    readonly otherSize: { readonly width: number; readonly height: number } | undefined;
    /**
     * For what stays at a place of the thing it lies in: on a line from -1 to 1 along it, and how far beside
     * it; on a shape as parts of its width and height. `x` and `y` of the box are then a shift from there.
     */
    readonly placed: Point | undefined;
    /** The points of a form that was drawn with the pen. `shape` holds the outline that they make. */
    readonly way?: Way | undefined;
    readonly look: Look;
    readonly textLook: TextLook;
  };

/** Where a line begins or ends: at a thing, or at a free point. */
export type End = {
  readonly thing: string | undefined;
  /** A fixed place on the thing, as parts of its width and height; else the side that suits the way. */
  readonly at: Point | undefined;
  /** A place on the sheet, used when there is no thing. */
  readonly point: Point | undefined;
};
export type Arrow = { readonly head: string; readonly size: number; readonly filled: boolean };
/** `around` has right angles too, and goes around the shapes in between. */
type Route = 'straight' | 'orthogonal' | 'around';
export type Leaning = 'across' | 'down';

export type Line = Common & {
  readonly kind: 'line';
  readonly from: End;
  readonly to: End;
  /** The points it goes through on its way. */
  readonly via: readonly Point[];
  readonly route: Route;
  /** The way that a line with right angles leaves and comes in. Left out, the shorter one. */
  readonly leans?: Leaning | undefined;
  readonly curved: boolean;
  readonly start: Arrow;
  readonly end: Arrow;
  readonly flow?: Flow | undefined;
  readonly jump?: Jump | undefined;
  readonly passage?: Passage | undefined;
  /** Left out, it is one stroke with signs at its ends. */
  readonly body?: Body | undefined;
  /** Where its text stands along it, from -1 to 1, and how far beside; and how far that is moved. */
  readonly textAt: Point;
  readonly textBy: Point;
  readonly look: Look;
  readonly textLook: TextLook;
};
export type Thing = Layer | Shape | Line;

export type Page = {
  readonly id: string;
  readonly name: string;
  /** From the back to the front. */
  readonly things: readonly Thing[];
  readonly grid: boolean;
  readonly gridSize: number;
  /** The color of the paper. */
  readonly background: string | undefined;
  /** Whether formulas in the texts are drawn: `$$…$$`, `\\(…\\)` and AsciiMath between backticks. */
  readonly math?: boolean | undefined;
  /** What changes the look of things by their data. The first rule that sets something wins. */
  readonly rules?: readonly Rule[] | undefined;
  readonly comments?: readonly Comment[] | undefined;
  readonly kept:
    | {
        readonly page: XmlElement;
        readonly model: XmlElement;
        readonly root: XmlElement | undefined;
      }
    | undefined;
};
/** `json` is the form of our own, `drawio` that of diagrams.net, and `flow` a `*.flow.json` file: screens and moves. */
export type DiagramFormat = 'json' | 'drawio' | 'flow';
export type Diagram = {
  readonly pages: readonly Page[];
  readonly styles?: Styles | undefined;
  readonly kits?: readonly Kit[] | undefined;
  /** The form of the file it came from, in which it is saved again. Left out, it is `json`. */
  readonly format?: DiagramFormat | undefined;
  /** The `*.flow.json` file as it was read, so that writing changes only what was edited. */
  readonly flow?: Readonly<Record<string, unknown>> | undefined;
  readonly kept: XmlElement | undefined;
};

export const LOOK: Look = {
  fill: '#ffffff',
  gradient: undefined,
  gradientTo: 'south',
  body: undefined,
  stroke: '#000000',
  strokeWidth: 1,
  dash: [],
  opacity: 1,
  rounded: false,
  shadow: false,
  sketch: undefined,
};
export const TEXT_LOOK: TextLook = {
  size: 12,
  family: 'Helvetica',
  color: '#000000',
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  lineHeight: 1.2,
  letterSpacing: 0,
  align: 'center',
  valign: 'middle',
  wraps: true,
  sideways: false,
  back: undefined,
  beside: { x: 0, y: 0 },
  inset: { top: 2, right: 2, bottom: 2, left: 2 },
};
export const NO_ARROW: Arrow = { head: 'none', size: 6, filled: true };

export const plain = (text: RichText): string => text.map((run) => run.text).join('');
export const richOf = (text: string): RichText => (text === '' ? [] : [{ text }]);

const COMMON = { text: [], hidden: false, locked: false, kept: undefined } as const;

export function newLayer(id: string = newId()): Layer {
  return { ...COMMON, kind: 'layer', id, parent: undefined };
}
export const endAt = (thing: string, at?: Point): End => ({ thing, at, point: undefined });
export const endOn = (point: Point): End => ({ thing: undefined, at: undefined, point });

export const newPage = (name: string): Page => ({
  id: newId(),
  name,
  things: [newLayer()],
  grid: true,
  gridSize: 10,
  background: undefined,
  kept: undefined,
});
/** An empty drawing with one page. */
export const newDiagram = (name = 'Page-1'): Diagram => ({
  pages: [newPage(name)],
  kept: undefined,
});
