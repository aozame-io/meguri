/** A text of Markdown as it was read, with its diagrams of Mermaid. */
import type { Page } from './model';

export type MarkdownBlock = {
  /** The page as it was read. */
  readonly page: Page;
  /** The line that it begins with, the lines within, and the end. */
  readonly open: string;
  readonly inner: string;
  readonly close: string;
  /** What each of its lines begins with, as in a list. */
  readonly indent: string;
};
export type Markdown = {
  /** What stands around the diagrams: one more than there are of them. */
  readonly parts: readonly string[];
  readonly blocks: readonly MarkdownBlock[];
  /** It is MDX: there can be components and expressions in it. They are never run. */
  readonly isMdx?: true;
};
