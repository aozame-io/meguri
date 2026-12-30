/** The words that a design for a database needs, whichever it is. */
import type { DesignTitles } from '@meguri-dev/core/internal';

/** What it is about, and what is wrong with it: the name of a field, an index or a card. */
type Said = (name: string, what: string) => string;
/** `Trouble` and `Kind` are all that one database has; who shows any of them asks by a name. */
export type DesignWords<Trouble extends string = string, Kind extends string = string> = {
  /** The part of the panel for the page. */
  title: string;
  /** What is read, with how it is found. */
  reads: string;
  problems: string;
  problem: Readonly<Record<Trouble, Said>>;
  /** Buttons that add a row to the card of each kind, and what stands in it at first. */
  addRow: Readonly<Record<Kind, string>>;
  newRow: Readonly<Record<Kind, string>>;
  /** The text of the chosen row. */
  rowText: string;
  /** How a row of each kind is written. */
  hint: Readonly<Record<Kind, string>>;
  addCard: string;
  newCard: string;
  /** Where it is read, and the condition for the keys. */
  from: string;
  keys: string;
  /** The window that writes it out, and the item that opens it. */
  exportIt: string;
  sheet: string;
  fileHint: string;
  count: (count: number) => string;
  titles: DesignTitles;
  makeText: string;
  makeTextHint: string;
};
