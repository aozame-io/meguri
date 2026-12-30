/** What a kind of Mermaid text with one statement in each line has to say, for the one that writes it anew. */
import type { SaidEdge, SaidGroup, SaidLook, SaidNode, SaidNote } from './saying';

/** The named parts of a statement. */
export type Parts = Readonly<Record<string, string | undefined>>;
export type Statement = {
  /**
   * What it is about: a line of the drawing; a shape; a row of a table; what stands above the name of a class; a note; the
   * beginning and the end of a group or of the rows of a table; what stands between parts of a group; or something else.
   */
  readonly kind: 'edge' | 'node' | 'row' | 'sign' | 'note' | 'open' | 'end' | 'part' | 'other';
  /** The shape or the group that it is about. */
  readonly id?: string | undefined;
  readonly found?: RegExpExecArray | undefined;
  /** The parts that are names of things. */
  readonly names?: readonly string[];
  /** Whether it says more of a shape than its name. */
  readonly tells?: boolean;
  /** Whether the rows of the shape stand in the lines below it. */
  readonly opens?: boolean;
  /** Whether a row or a kind stands in the same line. */
  readonly isWhole?: boolean;
  /** Whether a row stands in a line of its own that names the table. */
  readonly isBeside?: boolean;
};

export type Grammar = {
  /** The text with spaces for all that is not read. */
  readonly clean?: (text: string) => string;
  /** Statements that go over several lines. */
  readonly whole?: RegExp;
  /** `table` is the shape whose rows are being told. */
  readonly read: (said: string, table: string | undefined) => Statement;
  /** The name of a thing as another statement has it. */
  readonly token: (id: string) => string;
  /** Which thing a name in a statement stands for. */
  readonly idOf: (name: string) => string;
  readonly edge: (edge: SaidEdge, old?: Parts, was?: SaidEdge) => string;
  /** Whether nothing is to be said of a shape but its name. */
  readonly isPlain: (id: string, node: SaidNode) => boolean;
  /** The shape with all that is said of it in one line, and with its name alone. */
  readonly node: (id: string, node: SaidNode, old?: Parts) => string;
  readonly bare: (id: string, old?: Parts) => string;
  readonly row?: (text: string) => string;
  readonly rowBeside?: (id: string, row: string) => string;
  /** Rows of another kind stand in a block of their own. */
  readonly block?: (row: string) => number;
  readonly sign?: (kind: string, id?: string) => string;
  readonly note?: (note: SaidNote, old?: Parts) => string;
  readonly group: (id: string, group: SaidGroup, old?: Parts) => string;
  readonly close: string;
  /** What stands between two parts of a group. */
  readonly between?: string;
  /** The group that a line can only be told in, or the part of one: `Moving 1` is the second of `Moving`. */
  readonly homeOf?: (edge: SaidEdge) => string | undefined;
  /** The look of a shape that nothing is said of, or nothing where no look can be told. */
  readonly standard: (node: SaidNode) => SaidLook | undefined;
  /** Whether lines only name things that are told elsewhere, and can stand in any group. */
  readonly hasFreeLines?: boolean;
  /** Whether dashes are told by the signs of a line. */
  readonly hasDashes: boolean;
};
