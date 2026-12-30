/** What the page around it gives the drawing on the screen, and what it gets back. */
import type { ThingId } from '../brands';
import type { CommentPlace } from '../comment';
import type { Only } from '../database/only';
import type { HtmlLeftOut } from '../draw/htmlPicture';
import type { ScreenPictures } from '../draw/standIns';
import type { Diagram, Page } from '../model';
import type { WorkflowRules } from '../workflow/workflow';
import type { Commands } from './commands';
import type { MenuAsked } from './doubleClick';
import type { Editor } from './editor';
import type { Lead } from './links';
import type { PinOptions } from './pins';
import type { Screens } from './screens';
import type { Prompts } from './slotMarks';
import type { Stamp } from './softening';
import type { Typing } from './typing';

export type StageOptions = {
  diagram: Diagram;
  /** Only to look at: nothing in it can be changed. */
  fixed?: boolean;
  /** What a new text says, the name of the field a text is typed in, and what empty places on a slide say. */
  words?: () => {
    newText: string;
    typing: string;
    naming?: string;
    frameName?: string;
    prompts?: Prompts;
  };
  onChange?: (diagram: Diagram) => void;
  /** Something that the panels show is another now. */
  onState?: () => void;
  save?: () => (() => void) | undefined;
  /** The menu was asked for, on what is chosen now. Left out, the browser shows its own. */
  onMenu?: (asked: MenuAsked) => void;
  /** Files were let go or pasted, and none of them is a picture or a video that can be shown: it may be a video that is too large. */
  noPicture?: (isTooLarge: boolean) => void;
  /** HTML came to the page as a picture: what of it is not in that, which can be nothing. */
  onHtml?: (left: readonly HtmlLeftOut[]) => void;
  /** Ctrl+F: the field to look for a text in. */
  search?: () => void;
  /** The tool `comment` was pressed on the drawing: where a new comment belongs. */
  onComment?: (place: CommentPlace) => void;
  /** What a shape shows whose data has a `screen`: a page of an app or a component, by that name. */
  screens?: Screens;
  /** What the app draws in the place of each step of a workflow, by the id of the step. It is seen and not used: a press is for the step. One without a child leaves the step as it is drawn. */
  stepContent?: (id: ThingId) => HTMLElement;
  /** Whether only steps come to the page: then a double click beside them begins no text. */
  onlySteps?: () => boolean;
  /** What alone can be put on the page. With `database`, a line from one table to another makes it refer to that. With `places` things are only moved, and lines bent. */
  only?: () => Only | undefined;
  /** Where only tables are drawn, their texts are not typed in the drawing: the fields for what is chosen are asked for. */
  onDetails?: () => void;
  /** Whether videos play in their shapes. It needs `screens`, among which they lie. */
  films?: boolean;
  /** Whether the view stays as `editor.set` has it: the pointer and the wheel do not move it. */
  rests?: () => boolean;
  /** Whether the pointer and the wheel move the view only as far as the drawing stays in sight. */
  staysInSight?: boolean;
  /** What is hidden on a page at first, each time that it is shown while `fixed`. */
  hidesOn?: (page: Page) => Iterable<string>;
  /** The time of its motions that a page begins with, while `fixed`. */
  timeOn?: ((page: Page) => number | undefined) | undefined;
  /** What a press or Enter on a thing does while `fixed`, instead of opening its link. */
  lead?: Lead;
  /** The steps that the workflows of the app have: the arrow beside one adds another, as its kind says. */
  workflow?: () => WorkflowRules | undefined;
  /** The whole editor, with the panels. The keys with Ctrl work in all of it. */
  whole?: HTMLElement | null;
};

export type Stage = {
  readonly editor: Editor;
  readonly commands: Commands;
  /** Shows what is dragged in from outside where it would land; `false` when that is beside the drawing. */
  place: (what: Stamp, at: { clientX: number; clientY: number }, drops: boolean) => boolean;
  /** Puts the pictures among the files on the page. */
  addPictures: (files: readonly Blob[]) => void;
  /** Draws the small picture of the page there; nowhere with `undefined`. */
  mapOn: (place: HTMLElement | undefined) => void;
  /** Shows these signs of comments; none with `undefined`. */
  pinsOn: (options: PinOptions | undefined) => void;
  /** Lets the pointer and the keys into the real screen of that shape, or into none. `false` when it shows none. */
  enter: (id: ThingId | undefined) => boolean;
  /** Pictures of the real screens that have been in sight on this page, for `drawSvg`. Those of other sites are not among them. */
  screenPictures: () => Promise<ScreenPictures>;
  /** Asks for the real screens again that there was nothing for, as when a catalog has been opened since. With the address of a catalog, for all that are from it too. */
  renewScreens: (catalog?: string) => void;
  /** Draws from now on: the place for the drawing has the size that it keeps. */
  appear: () => void;
  /** The look of the letters that are chosen in the field for a text, and the place of the buttons for it. */
  letters: Pick<Typing, 'barOn' | 'change'>;
  /** Gives the keyboard to the drawing. */
  focus: () => void;
  destroy: () => void;
};

/** What it says where the app has no words for it. */
export const STAGE_WORDS = {
  newText: 'Text',
  typing: 'Text',
  naming: 'Name',
  frameName: 'Frame',
  prompts: { title: 'Title', subtitle: 'Subtitle', body: 'Text' },
};
