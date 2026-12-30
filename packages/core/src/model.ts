/**
 * What a drawing is made of. These are values: nothing in them ever changes, and an edit makes a new page that shares
 * everything else with the old one. The form is our own; file/ reads `.drawio` files into it and writes it back.
 */
import type { About } from './about';
import type { Asks } from './asks';
import type { Body } from './body';
import { type Color, PageId, type ThingId, sure } from './brands';
import type { Box, Point } from './canvas/geometry';
import type { Size } from './canvas/view';
import type { Cells } from './cells/cells';
import type { CsvForm } from './cells/csv';
import type { Chart } from './chart';
import type { Arranged } from './columns';
import type { Comment } from './comment';
import type { Component } from './component';
import type { Entrance } from './entrance';
import type { XmlElement } from './file/xml';
import type { Flow } from './flow';
import type { FontFile } from './fontFile';
import type { Measured } from './handover';
import { newId } from './id';
import type { Jump } from './jump';
import type { Kit } from './kit';
import type { Look, TextLook } from './look';
import type { Markdown } from './markdown';
import type { Opening } from './opening';
import type { PageGuides } from './pageGuides';
import type { Passage } from './passage';
import type { Pictured } from './picture';
import type { RichText } from './rich';
import type { Routed } from './routing';
import type { Rule } from './rule';
import type { Way } from './shapes/knots';
import type { Backdrop } from './sheet';
import type { Slide } from './slide';
import type { Styled, Styles } from './style';
import type { Check, Trigger } from './trigger';

export type { About, Datum } from './about';
export type { Flow } from './flow';
export { LOOK, TEXT_LOOK, type Look, type TextLook } from './look';
export type { Fade } from './shade';
export type { RichText, Run } from './rich';
export { SKETCH_FILLS, type Sketch, type SketchFill } from './sketch';

/** What was read from a file, so that writing changes only what was edited. */
export type Kept = {
  readonly cell: XmlElement;
  /** `object` or `UserObject`, which carries data around the cell. */
  readonly around: XmlElement | undefined;
};

/** What stands for some of the colors of a thing on dark paper, by those colors. The others get one that is worked out. */
export type Darks = Readonly<Record<string, Color>>;

type Common = About & {
  readonly id: ThingId;
  /** What it lies in: a layer, or another shape. */
  readonly parent: ThingId | undefined;
  readonly text: RichText;
  /** The component it is a copy of, or the thing in it that this one stands for in a copy. */
  readonly copyOf?: ThingId | undefined;
  /** The same for things that stand for each other in the variants of a component. */
  readonly role?: ThingId | undefined;
  /** In a component: what its copies can have another of. */
  readonly asks?: Asks | undefined;
  readonly styled?: Styled | undefined;
  readonly darks?: Darks | undefined;
  /** When it comes up on a slide that is shown to others. Left out, it is there from the beginning. */
  readonly enters?: Entrance | undefined;
  /** The number on its label. An empty one is counted: from 1 on, from the back to the front. */
  readonly number?: string | undefined;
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
    /** Drawn below the text, which is its title. */
    readonly chart?: Chart | undefined;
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
  readonly thing: ThingId | undefined;
  /** A fixed place on the thing, as parts of its width and height; else the side that suits the way. */
  readonly at: Point | undefined;
  /** A place on the sheet, used when there is no thing. */
  readonly point: Point | undefined;
};
export type Arrow = { readonly head: string; readonly size: number; readonly filled: boolean };
export type Line = Common &
  Routed & {
    readonly kind: 'line';
    readonly from: End;
    readonly to: End;
    /** The points it goes through on its way. */
    readonly via: readonly Point[];
    readonly curved: boolean;
    readonly start: Arrow;
    readonly end: Arrow;
    readonly flow?: Flow | undefined;
    readonly jump?: Jump | undefined;
    readonly passage?: Passage | undefined;
    /** What begins the move that it is while the screens are tried. Left out, a press. */
    readonly trigger?: Trigger | undefined;
    /** When it is one. Of several lines from the same place, the first goes on whose check holds. */
    readonly when?: Check | undefined;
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
  readonly id: PageId;
  readonly name: string;
  /** The name of the folder that it is in, among the pages. */
  readonly folder?: string | undefined;
  /** It is a table of texts, as in a spreadsheet, and no paper to draw on. */
  readonly cells?: Cells | undefined;
  /** From the back to the front. */
  readonly things: readonly Thing[];
  readonly grid: boolean;
  readonly gridSize: number;
  /** The color of the paper. */
  readonly background: Color | undefined;
  /** Whether formulas in the texts are drawn: `$$…$$`, `\\(…\\)` and AsciiMath between backticks. */
  readonly math?: boolean | undefined;
  /** What changes the look of things by their data. The first rule that sets something wins. */
  readonly rules?: readonly Rule[] | undefined;
  readonly comments?: readonly Comment[] | undefined;
  /** Left out, the page has no end. */
  readonly slide?: Slide | undefined;
  /** What the speaker wants to say. The others do not see it. */
  readonly notes?: string | undefined;
  readonly guides?: PageGuides | undefined;
  /** What it does by itself while it is presented. */
  readonly opening?: Opening | undefined;
  /** Distances that whoever builds it is to see. One whose shapes are gone is not shown. */
  readonly measures?: readonly Measured[] | undefined;
  /** The size of the sheets of paper it is meant for, in hundredths of an inch. Left out, no sheets are shown. */
  readonly paper?: Size | undefined;
  /** What lies behind all things. */
  readonly backdrop?: Backdrop | undefined;
  readonly kept:
    | {
        readonly page: XmlElement;
        readonly model: XmlElement;
        readonly root: XmlElement | undefined;
      }
    | undefined;
};
/** `json` is the form of our own, `drawio` that of diagrams.net, `flow` a `*.flow.json` file: screens and moves, `md` a text of Markdown with diagrams of Mermaid, and `csv` a table of texts. */
export type DiagramFormat = 'json' | 'drawio' | 'flow' | 'md' | 'csv';
/** Of a workbook of Excel: bold or colored letters and colors that follow a rule (`look`), merged cells, sums that we cannot work out, sheets that are hidden there, and pictures with charts. */
export type Unread = 'look' | 'merged' | 'sums' | 'hidden' | 'pictures';
export type Diagram = {
  readonly pages: readonly Page[];
  readonly styles?: Styles | undefined;
  readonly kits?: readonly Kit[] | undefined;
  /** The files of fonts that its texts are written in. */
  readonly fonts?: readonly FontFile[] | undefined;
  /** The form of the file it came from, in which it is saved again. Left out, it is `json`. */
  readonly format?: DiagramFormat | undefined;
  /** The `*.flow.json` file as it was read, so that writing changes only what was edited. */
  readonly flow?: Readonly<Record<string, unknown>> | undefined;
  /** The text of Markdown as it was read. */
  readonly markdown?: Markdown | undefined;
  /** How the file with its table was written. */
  readonly csv?: CsvForm | undefined;
  /** What the file has that was not read into the drawing, for whoever opens it. It is not saved. */
  readonly unread?: ReadonlySet<Unread> | undefined;
  readonly kept: XmlElement | undefined;
};

export const NO_ARROW: Arrow = { head: 'none', size: 6, filled: true };

export const plain = (text: RichText): string => text.map((run) => run.text).join('');
export const richOf = (text: string): RichText => (text === '' ? [] : [{ text }]);

const COMMON = { text: [], hidden: false, locked: false, kept: undefined } as const;

export function newLayer(id: ThingId = newId()): Layer {
  return { ...COMMON, kind: 'layer', id, parent: undefined };
}
export const endAt = (thing: ThingId, at?: Point): End => ({ thing, at, point: undefined });
export const endOn = (point: Point): End => ({ thing: undefined, at: undefined, point });

export const newPage = (name: string): Page => ({
  id: sure(PageId, newId()),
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
