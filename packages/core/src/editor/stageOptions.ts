/** What the page around it gives the drawing on the screen. */
import type { CommentPlace } from '../comment';
import type { Diagram } from '../model';
import type { MenuAsked } from './doubleClick';
import type { Lead } from './links';
import type { Screens } from './screens';

export type StageOptions = {
  diagram: Diagram;
  /** Only to look at: nothing in it can be changed. */
  fixed?: boolean;
  /**
   * What paints the drawing: `svg`, the browser, or `gpu`, the graphics card, which is quicker with large drawings. Where that cannot be
   * used, the browser does it. With `auto`, as when it is left out, it does it, too, where the page has no real graphics card, unless
   * thousands of things are seen.
   */
  paints?: 'svg' | 'gpu' | 'auto' | undefined;
  /** What a new text says, and the name of the field a text is typed in. */
  words?: () => { newText: string; typing: string; naming?: string };
  onChange?: (diagram: Diagram) => void;
  /** Something that the panels show is another now. */
  onState?: () => void;
  save?: () => (() => void) | undefined;
  /** The menu was asked for, on what is chosen now. Left out, the browser shows its own. */
  onMenu?: (asked: MenuAsked) => void;
  /** Files were let go or pasted, and none of them is a picture that can be shown. */
  noPicture?: () => void;
  /** Ctrl+F: the field to look for a text in. */
  search?: () => void;
  /** The tool `comment` was pressed on the drawing: where a new comment belongs. */
  onComment?: (place: CommentPlace) => void;
  /** What a shape shows whose data has a `screen`: a page of an app or a component, by that name. */
  screens?: Screens;
  /** What a press or Enter on a thing does while `fixed`, instead of opening its link. */
  lead?: Lead;
  /** The whole editor, with the panels. The keys with Ctrl work in all of it. */
  whole?: HTMLElement | null;
};
