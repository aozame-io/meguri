/** What an app gives the editor. */
import type { Diagram, Formulas, KitSource, OwnShape, Screens } from '@meguri-dev/core';

import type { ScreenChoice } from './screenPart';
import type { DiagramOwnWords } from './words';
import type { WorkflowOptions } from './workflow';

export type DiagramEditorProps = {
  /** What the drawing is, in a few words: the name of the editor for screen readers. */
  label: string;
  /** The drawing, as `readDiagram` or `newDiagram` gives it. Another one than the editor passed to `onChange` last is opened anew, without a way back to the one before. */
  diagram?: Diagram;
  /** The drawing to begin with, when the editor keeps it itself. */
  defaultDiagram?: Diagram;
  /** An edit was made: once for each step that can be undone, not while something is dragged. */
  onChange?: (diagram: Diagram) => void;
  /** Ctrl+S or ⌘S on the drawing, and “Save” in the menu. Left out, there is no such item, and the key is the browser's. */
  onSave?: (diagram: Diagram) => void;
  /** “Open” in the menu, when the app has a way of its own to choose a file. Left out, a file from the device is opened. */
  onOpen?: () => void;
  /** The shapes of the reader's own below the list of shapes, when the app keeps them. */
  ownShapes?: readonly OwnShape[];
  /** The reader's own shapes to begin with, when the editor keeps them itself. */
  defaultOwnShapes?: readonly OwnShape[];
  /** A shape was kept, or taken out of them. */
  onOwnShapesChange?: (shapes: readonly OwnShape[]) => void;
  /** Kits of the app: drawings whose components and styles can be used in this one. Those that are used are kept in the file; when the app gives another version, the reader is offered an update. Keep the `id` of a kit the same in all versions. */
  kits?: readonly KitSource[];
  /** Templates of the app, before ours in the window that the File menu opens. `drawing` is the text of a `.drawio` file. */
  templates?: readonly OwnShape[];
  /** Workflows of the app, such as an approval: the list has only its steps in place of the shapes, and the panel what the app asks of the chosen one. `workflowOf` reads the drawing as data. */
  workflow?: WorkflowOptions;
  /** What draws the formulas in the texts: `mathjax` from `meguri/math`. It is loaded with the first page that has formulas. Left out, they stay as they are written. */
  formulas?: () => Promise<Formulas>;
  /** Real screens in the drawing: makes what a shape shows whose data has a `screen`, such as an `<iframe>` of that page. A double click or Enter lets the reader use it, and a press beside it ends that. The name comes from the file: look it up in a list of your own. */
  screens?: Screens;
  /** The screens to choose from, for a field in the panel: the names that `screens` knows. Left out, the name of a screen is written into the data of the shape. */
  screenList?: readonly ScreenChoice[];
  /** The id of one of the `scenarios` of a flow, which stands out: what it does not pass is drawn faintly. The drawing stays as it is. Left out, all look the same. */
  scenario?: string;
  /** The name of who is here, for the comments that they write. With it, comments can be written, also with `readOnly`; left out, those in the file are only read. They come with the diagram in `onChange`. */
  author?: string;
  /** The name of the files that are downloaded, without the end such as `.drawio`. */
  name?: string;
  /** To look at: it can be moved, zoomed and downloaded, not changed. */
  readOnly?: boolean;
  /** What the drawing is on in the dark theme: `theme` for dark paper and colors that suit it, `white` for white paper and the colors of the file. */
  paper?: 'theme' | 'white';
  /** What paints the drawing: `svg` for the browser, `gpu` for the graphics card, which is quicker with large drawings. Where that cannot be used, the browser does it. Left out or `auto`, the browser does it also where there is no real graphics card, unless thousands of things are in sight. It is read once, when the editor is made. */
  paints?: 'svg' | 'gpu' | 'auto';
  /** A locale for the words, such as `ja`. Left out, that of `UiProvider`, then of the page. */
  locale?: string;
  /** Words of your own in place of ours: `{ save: 'Publish' }`. */
  words?: DiagramOwnWords;
  /** For its place on the page, such as the height. */
  className?: string | undefined;
};
