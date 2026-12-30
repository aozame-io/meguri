/** What an app gives the editor. */
import type {
  Catalog,
  CatalogFiles,
  Diagram,
  Formulas,
  IconSet,
  KitSource,
  OwnShape,
  Screens,
} from '@meguri-dev/core';

import type { ReactNode } from '#jsx';

import type { ScreenChoice } from './screenPart';
import type { DiagramOwnWords } from './words';
import type { WorkflowOptions } from './workflow';

/** `noCatalog`: there is none in those files. `notKept`: it is open, but only until the app is closed. */
export type CatalogCopyProblem = 'noCatalog' | 'notKept' | 'tooLarge';
/** Something that the app does with the file. */
export type FileItem = { title: string; onClick: () => void };
/** A folder that the app has open, for documents that are made of the drawing. All ways begin at the folder: `docs/design.md`. */
export type DocumentFolder = {
  /** Reads which files are there. Throws when the folder may not be read. */
  look: () => Promise<{
    /** The way to the file of the drawing. Left out when that is not in the folder. */
    drawing?: string | undefined;
    /** The files of Markdown and MDX. `isBusy`: the app has changes to it that are not in the file. */
    files: readonly { way: string; file: Blob; isBusy: boolean }[];
  }>;
  /** Asks the reader, when needed, whether files may be written. Called right after a press. */
  allow: () => Promise<boolean>;
  /** The file as it is now. Nothing when there is none. */
  read: (way: string) => Promise<Blob | undefined>;
  /** Writes the texts one after the other, and makes the folders for them. */
  write: (files: ReadonlyMap<string, string>) => Promise<void>;
};
export type DiagramEditorProps = {
  /** What the drawing is, in a few words: the name of the editor for screen readers. */
  label: string;
  /** The drawing, as `readDiagram` or `newDiagram` gives it. Another one than the editor passed to `onChange` last is opened anew, without a way back to the one before. */
  diagram?: Diagram;
  /** The `diagram` of now is the one before, changed by somebody else, such as an AI that wrote the file. The page, the zoom and what is chosen stay, and undo takes the change back. */
  follows?: boolean;
  /** The row that is chosen first where the page is a table, such as one that was looked for: from 0, the names of the columns count too. */
  tableRow?: number | undefined;
  /** The drawing to begin with, when the editor keeps it itself. */
  defaultDiagram?: Diagram;
  /** An edit was made: once for each step that can be undone, not while something is dragged. */
  onChange?: (diagram: Diagram) => void;
  /** Ctrl+S or ⌘S on the drawing, and “Save” in the menu. Left out, there is no such item, and the key is the browser's. */
  onSave?: (diagram: Diagram) => void;
  /** “Open” in the menu, when the app has a way of its own to choose a file. Left out, a file from the device is opened. */
  onOpen?: () => void;
  /** What the app does with the file besides, such as “New” or “Save as”: more items for the File menu, after “Open” and “Save”. */
  fileItems?: readonly FileItem[];
  /** Parts of the app at the start of the bar, such as the name of the drawing, so that there is only one bar above it. On a phone they have a line of their own. */
  barStart?: ReactNode;
  /** Parts of the app at the end of the bar, such as a button that shares the drawing. */
  barEnd?: ReactNode;
  /** The shapes of the reader's own below the list of shapes, when the app keeps them. */
  ownShapes?: readonly OwnShape[];
  /** The reader's own shapes to begin with, when the editor keeps them itself. */
  defaultOwnShapes?: readonly OwnShape[];
  /** A shape was kept, or taken out of them. */
  onOwnShapesChange?: (shapes: readonly OwnShape[]) => void;
  /** Kits of the app: drawings whose components and styles can be used in this one. Those that are used are kept in the file; when the app gives another version, the reader is offered an update. Keep the `id` of a kit the same in all versions. */
  kits?: readonly KitSource[];
  /** Pictures that somebody else drew, such as the logos of a cloud, with frames that go around them and drawings to begin with. They stand below the shapes, and “Find a shape” finds them. Each set is read when the reader first opens it or looks for something. */
  iconSets?: readonly IconSet[];
  /** The kinds that are open in the list of shapes to begin with, as `onOpenShapesChange` told them. `general` when it is left out. */
  defaultOpenShapes?: readonly string[];
  /** A kind was opened or closed in the list of shapes: the names of all that are open now, for an app that keeps them. */
  onOpenShapesChange?: (names: readonly string[]) => void;
  /** Whether the shapes and lines of a new drawing begin in soft colors instead of black and white. A drawing that has shapes goes on as it is, and one from a `.drawio` file stays black and white. The panel of the page has a switch for it. */
  softColors?: boolean;
  /** That switch was pressed, for an app that keeps the choice for the next drawing. */
  onSoftColorsChange?: (soft: boolean) => void;
  /** Workflows of the app, such as an approval: the list has only its steps in place of the shapes, and the panel what the app asks of the chosen one. `workflowOf` reads the drawing as data. */
  workflow?: WorkflowOptions;
  /** What draws the formulas in the texts: `mathjax` from `meguri/math`. It is loaded with the first page that has formulas. Left out, they stay as they are written. */
  formulas?: () => Promise<Formulas>;
  /** Real screens in the drawing: makes what a shape shows whose data has a `screen`, such as an `<iframe>` of that page. A double click or Enter lets the reader use it, and a press beside it ends that. The name comes from the file: look it up in a list of your own. */
  screens?: Screens;
  /** The screens to choose from, for a field in the panel: the names that `screens` knows. Left out, the name of a screen is written into the data of the shape. */
  screenList?: readonly ScreenChoice[];
  /** Catalogs of components that the app has opened with `openCatalog`, such as the one of its own design system. Their parts are listed with the shapes, are shown in the drawing as they really are, and take other props in the panel. */
  catalogs?: readonly Catalog[];
  /** Addresses of more catalogs, which the reader opens and closes, when the app keeps them. With this or `defaultCatalogUrls` there is a field for an address; left out, only the `catalogs` of the app are there. The code of a catalog runs in a closed frame. */
  catalogUrls?: readonly string[];
  /** Addresses of the catalogs to begin with, when the editor keeps them itself: `[]` for none yet. */
  defaultCatalogUrls?: readonly string[];
  /** The reader opened a catalog, or closed one. */
  onCatalogUrlsChange?: (urls: readonly string[]) => void;
  /** The reader chose a folder or a ZIP archive with a catalog on this computer. The app opens it with `copyOf` and `openCopy`, keeps it, and passes it in `catalogs`. It gives back what went wrong. Left out, there are no buttons for that. */
  onCatalogFiles?: (files: CatalogFiles) => Promise<CatalogCopyProblem | undefined>;
  /** The reader no longer wants a catalog that came from this computer. */
  onCatalogRemove?: (address: string) => void;
  /** The id of one of the `scenarios` of a flow, which stands out: what it does not pass is drawn faintly. The drawing stays as it is. Left out, all look the same. */
  scenario?: string;
  /** The name of who is here, for the comments that they write. With it, comments can be written, also with `readOnly`; left out, those in the file are only read. They come with the diagram in `onChange`. */
  author?: string;
  /** The file that the drawing is in, best with the way to it: `docs/login.megu`. It stands in what “Copy “here” for the AI” copies, so that the AI knows where to look. */
  file?: string | undefined;
  /** The folder that documents of the drawing are saved in, and renewed in later without choosing them. Left out, they are downloads. */
  documentFolder?: DocumentFolder | undefined;
  /** The name of the files that are downloaded, without the end such as `.drawio`. */
  name?: string;
  /** An earlier state of the drawing, such as one of a history that the app keeps. What is new, gone or changed since then is listed in the panel, and what is new or changed is marked in the drawing. */
  earlier?: Diagram | undefined;
  /** To look at: it can be moved, zoomed and downloaded, not changed. */
  readOnly?: boolean;
  /** What the drawing is on in the dark theme: `theme` for dark paper and colors that suit it, `white` for white paper and the colors of the file. */
  paper?: 'theme' | 'white';
  /** A locale for the words, such as `ja`. Left out, that of `UiProvider`, then of the page. */
  locale?: string;
  /** Words of your own in place of ours: `{ save: 'Publish' }`. */
  words?: DiagramOwnWords;
  /** For its place on the page, such as the height. */
  className?: string | undefined;
};
/** Whether not all of our shapes can be put on the page. */
export const isLimitedBy = ({ workflow }: DiagramEditorProps): boolean => workflow !== undefined;
