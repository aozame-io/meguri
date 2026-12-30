/**
 * What a kind of Mermaid is to the one engine that reads and mends all of them (`mending.ts`). A reader draws the things and
 * says which words of the text each of them comes from. What is changed on the page is then changed in these words.
 */
import type { Line, Shape, Thing } from '../model';
import type { Home } from '../written/things';
import type { Side } from './side';

/** From one letter of the text up to another. */
export type Range = readonly [from: number, to: number];
/** What a thing says and where it stands, in words that can be compared. */
export type Values = Readonly<Record<string, string>>;
export type Statement = {
  /** The thing that shows it, or a name that `rows` has for a part of one. Left out, nothing on the page is about it. */
  readonly id?: string | undefined;
  readonly at: Range;
  /** Whether it can be moved among the others, with all that belongs to it. */
  readonly isNode?: boolean | undefined;
  /** The one that it belongs to. */
  readonly parent?: string | undefined;
  /** Where each of its values is written. An empty place is one where it can be written. */
  readonly words?: Readonly<Record<string, Range>> | undefined;
  /** What other statements call it. */
  readonly name?: string | undefined;
  /** Where it names others. Without `least` of them it says nothing, and goes. */
  readonly refs?: readonly { readonly at: Range; readonly name: string }[] | undefined;
  readonly least?: number | undefined;
  /** The one that ends here: all that is in it comes before this. */
  readonly closes?: string | undefined;
  /** What stands there without it, where all around it is still needed. */
  readonly stays?: string | undefined;
};
export type Telling = {
  readonly things: readonly Thing[];
  /** In the order of the text, and none in another. The first one is how it begins. */
  readonly says: readonly Statement[];
  /** The names of things that no statement is about, only the lines between them, by the ids of these. */
  readonly names?: ReadonlyMap<string, string> | undefined;
};

/** A part of a thing that has a statement of its own, such as a row of a chart. */
export type Row = {
  readonly id: string;
  /** The statement that it comes from, by its `id`, and what that says. Left out for a new one. */
  readonly like?: string | undefined;
  readonly was?: Values | undefined;
  readonly values: Values;
  /** The statement for one that the text has none for yet. */
  readonly raw?: string | undefined;
};
type New = {
  readonly thing: Thing;
  readonly label: string;
  readonly name: string;
  /** How many it lies in. */
  readonly depth: number;
  readonly parent: Thing | undefined;
  /** What that is called, or nothing. */
  readonly home: string;
  readonly side: Side;
};
export type Kind = {
  /** How a text of it begins. */
  readonly header: RegExp;
  readonly tell: (text: string, home: Home) => Telling;
  /** Left out, it is only what the thing says. */
  readonly valuesOf?: ((thing: Thing, side: Side) => Values) | undefined;
  /** A value as it is written in the text where `old` was. Nothing for one that the text has no words for. */
  readonly write: (field: string, value: string, old: string) => string | undefined;
  /** Where one stands among those beside it. Left out, places say nothing. */
  readonly order?: ((thing: Thing, side: Side, text: string) => number) | undefined;
  /** Whether one can belong to another. Left out, each can lie in every frame. */
  readonly fits?: ((thing: Shape, home: Shape) => boolean) | undefined;
  /** The statement for a new shape. Nothing for one that only stands there. */
  readonly anew?: ((one: New) => string | undefined) | undefined;
  /** How a new frame ends, behind all that is in it. */
  readonly closing?: string | undefined;
  /** Whether a new one goes on in the line of the one before it. */
  readonly isInline?: ((parent: Thing | undefined) => boolean) | undefined;
  /** What one belongs to, where no frame shows it. */
  readonly parentOf?: ((thing: Shape, side: Side) => Shape | undefined) | undefined;
  /** Whether each one says itself what it lies in, wherever it stands. Only frames come before what is in them. */
  readonly isFlat?: boolean | undefined;
  /** Whether it shows by the spaces before it what one belongs to. */
  readonly isIndented?: boolean | undefined;
  /** The statement for a new line between two that have names. */
  readonly edge?:
    | ((from: string, to: string, label: string, line: Line, side: Side) => string | undefined)
    | undefined;
  /** What a thing is called now, where that is written on it. Left out, it keeps its name. */
  readonly nameIn?: ((thing: Shape) => string | undefined) | undefined;
  /** Whether a new shape is there as soon as a line names it. */
  readonly isNamed?: ((thing: Shape) => boolean) | undefined;
  /** The same text with more statements that say less each, for a change that has no place in the ones before. */
  readonly plainer?: ((text: string) => string | undefined) | undefined;
  /** The text with a statement of their own for these, which only a line or a list named so far. */
  readonly apart?: ((text: string, names: ReadonlySet<string>) => string) | undefined;
  readonly isName?: ((text: string) => boolean) | undefined;
  readonly rows?: ((was: Side, now: Side) => readonly Row[]) | undefined;
  readonly isPlotted?: boolean | undefined;
};
