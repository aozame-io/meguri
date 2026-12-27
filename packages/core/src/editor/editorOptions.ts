/** What the editor needs from the page around it, and what it tells it. */
import type { Only } from '../database/only';
import type { Measure } from '../draw/text';
import type { Diagram, Page } from '../model';

export type EditorOptions = {
  measure: Measure;
  /** The drawing changed: once for each edit, not for every move of a drag. */
  onChange: (diagram: Diagram) => void;
  /** What is hidden on a page at first, each time that it is shown while `fixed`. */
  hidesOn?: ((page: Page) => Iterable<string>) | undefined;
  /** The time of its motions that a page begins with, each time that it is shown while `fixed`. */
  timeOn?: ((page: Page) => number | undefined) | undefined;
  /** What alone can come to a page. An edit that brings anything else leaves the drawing as it is. */
  only?: (() => Only | undefined) | undefined;
  onDraw: () => void;
};
