/** The statements of a flowchart of Mermaid, a swimlane diagram or an agentflow, each with the very letters that it has in the text. */
import type { Direction } from './sketch';

/** One place that names a node or a group: `A`, `A[Start]`, `A@{ shape: doc }:::hot`. */
export type Mention = {
  readonly id: string;
  /** What is written right behind the name about its form and text. */
  readonly dress: string;
  /** `:::hot` */
  readonly wears: string;
  readonly label?: string | undefined;
  readonly shape?: string | undefined;
  readonly flipped?: boolean | undefined;
  /** It says how a line moves, and is about no node. */
  readonly isAside?: boolean | undefined;
};
export type Link = {
  readonly raw: string;
  /** The text on it, as it is written, and where that stands in `raw`. */
  readonly text: string;
  readonly textAt: number;
  readonly start: string;
  readonly end: string;
  readonly isThick: boolean;
  readonly isDotted: boolean;
  readonly isHidden: boolean;
};
/** `gap` is all that stands before it since the end of the one before: line breaks, spaces, comments. */
export type Written = { readonly gap: string; readonly raw: string };
export type Chain = Written & {
  readonly kind: 'chain';
  /** `connector ` before a name. */
  readonly lead?: string | undefined;
  readonly lists: readonly (readonly Mention[])[];
  readonly links: readonly Link[];
};
export type Block = Written & {
  readonly kind: 'block';
  /** How it begins. All in a `global` lies in no group. */
  readonly word: 'subgraph' | 'flow' | 'global';
  readonly id: string;
  readonly label: string;
  readonly items: readonly Item[];
  /** Left out where the text ends before it does. */
  readonly end: Written | undefined;
};
export type Item =
  | Chain
  | Block
  | (Written & { readonly kind: 'turn'; readonly to: Direction })
  /** `classDef`, `class` and `style`. */
  | (Written & { readonly kind: 'look' })
  | (Written & { readonly kind: 'linkStyle'; readonly which: string; readonly style: string })
  /** What is not drawn. */
  | (Written & { readonly kind: 'aside' });
export type FlowText = {
  /** `lanes` is a swimlane diagram, where the groups are lanes, and `agents` an agentflow, whose groups are flows. */
  readonly kind: 'flow' | 'lanes' | 'agents';
  /** All up to the first statement, but not the gap before that. */
  readonly head: string;
  readonly direction: Direction;
  readonly items: readonly Item[];
  readonly rest: string;
};
