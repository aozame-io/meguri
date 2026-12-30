/**
 * A design for a database that finds things by its keys and indexes. It is told by cards with a title and rows, and those are
 * all that is known of it, so that they can be typed on the page and in a text. What is asked of the database stands on
 * cards called `reads`, and a line leads from each such row to what finds it. What else there is, each database has its own.
 */
import type { MEANINGS } from '../about';
import type { ThingId } from '../brands';
import type { Look } from '../model';
import type { DesignName } from './known';

export type Row = { readonly id: ThingId; readonly text: string };
export type Card<Kind extends string = string> = Row & {
  readonly kind: Kind;
  readonly rows: readonly Row[];
};
type Meaning = (typeof MEANINGS)[number];

/** How one of the things that are asked for is found. */
export type Way = {
  /** The row that asks for it. */
  readonly id: ThingId;
  readonly name: string;
  /** What is read, and what is known when it is. */
  readonly of: string;
  readonly by: string;
  /** What the database does. Empty where that cannot be told yet. */
  readonly label: string;
  /** `lost`: nothing but reading everything finds it. */
  readonly look: 'good' | 'costly' | 'lost';
  /** The card that it is found with. Missing where there is none: then nothing leads there. */
  readonly card?: ThingId | undefined;
  /** The row of the key or the index in it. Without one the line leads to the title. */
  readonly target?: ThingId | undefined;
  /** What that is called. */
  readonly place: string;
  /** The condition for the keys. */
  readonly keys: string;
};
export type Problem<Kind extends string = string> = {
  readonly kind: Kind;
  /** The card or the row that it is about. */
  readonly id: ThingId;
  /** What it is called, and what is wrong with it: names of fields or items. */
  readonly names: readonly string[];
};
/** A text in our own words, and what of a file did not come into it, with how often. */
export type FromFile = { readonly text: string; readonly left: ReadonlyMap<string, number> };

/** What the columns of the document are called, and what stands in them. */
export type DesignTitles = Readonly<
  Record<'reads' | 'read' | 'item' | 'by' | 'way' | 'keys' | 'notes' | 'items' | 'fields', string>
>;
/** What others take. */
type DesignFile = {
  readonly title: string;
  readonly end: string;
  readonly type: string;
  readonly text: string;
};

/** What is known of one database. */
export type Speech = {
  readonly name: DesignName;
  /** The first line of its text. */
  readonly header: string;
  /** The word before the title of a card, with what the card means. */
  readonly meant: Readonly<Record<string, Meaning>>;
  readonly looks: Readonly<Record<string, Pick<Look, 'fill' | 'stroke'>>>;
  /** What a card can be called that has no title of its own. */
  readonly titles: Readonly<Record<string, string>>;
  readonly answer: Meaning;
  /** Lines from a row to the card that it names. */
  readonly link?: Meaning | undefined;
  /** The cards on the right that no line leads to, so that they can stand closer. */
  readonly close?: string | undefined;
  readonly ways: (cards: readonly Card[]) => readonly Way[];
  readonly links?: (
    cards: readonly Card[],
  ) => readonly { readonly from: ThingId; readonly to: ThingId }[];
  /** Which card stands on the left of which. */
  readonly beside: (cards: readonly Card[]) => readonly (readonly [ThingId, ThingId])[];
  readonly problems: (cards: readonly Card[]) => readonly Problem[];
  /** What each kind of problem is called for an AI. */
  readonly said: Readonly<Record<string, string>>;
  /** Reads a file of others, or gives nothing for one that is none of this database. */
  readonly fromFile: (file: unknown) => FromFile | undefined;
  /** The kind of the cards that a button adds, with the rows that such a one begins with. */
  readonly newKind: string;
  readonly freshRows: (cards: readonly Card[]) => readonly string[];
  /** Something to ask for, to begin an access pattern with: `Customer by customerId`. */
  readonly firstAsk: (cards: readonly Card[]) => string;
  readonly files: (cards: readonly Card[]) => readonly DesignFile[];
  /** A document in Markdown. */
  readonly sheet: (
    cards: readonly Card[],
    titles: DesignTitles,
    notesOf: (read: string) => string,
  ) => string;
};
