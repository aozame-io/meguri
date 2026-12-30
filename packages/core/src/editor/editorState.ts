/** What the editor knows beside the drawing: how far it is in its steps, what is seen, and what the pointer does. */
import type { ThingId } from '../brands';
import { begin, type History } from '../canvas/history';
import type { View } from '../canvas/view';
import type { Diagram, Page } from '../model';
import type { LettersSeen } from '../runs';
import { NO_VEILS, type Arriving, type Veils } from './acting';
import type { Blending } from './blending';
import type { ColorWay } from './colorWays';
import type { Glow } from './glowMarks';
import type { Moment } from './moments';
import type { Nudges } from './nudges';
import type { Piecing } from './pieces';
import type { Shaping } from './shaping';
import { SKETCHING, type Sketching } from './sketching';
import type { Standard } from './standard';

/** What is drawn by a drag from corner to corner. A text goes where the press is. */
export type DrawnShape = 'rectangle' | 'ellipse' | 'text' | 'frame';
export type ToolName =
  | 'select'
  | 'scale'
  | 'hand'
  | 'line'
  | 'pen'
  | 'freehand'
  | 'eraser'
  | 'lasso'
  | 'bucket'
  | 'builder'
  | 'source'
  | 'comment'
  | DrawnShape;
export type SeenAs = 'outlines' | 'dots';
export type EditorState = {
  readonly history: History<Moment>;
  /** The page as it looks in the middle of a drag, before that is an edit. */
  readonly draft: Page | undefined;
  readonly view: View;
  readonly tool: ToolName;
  /** The thing whose text is being typed. */
  readonly typing: string | undefined;
  /** How the chosen letters of it look. */
  readonly letters: LettersSeen | undefined;
  readonly shaping: Shaping | undefined;
  /** The picture that the handles cut now. */
  readonly piecing: Piecing | undefined;
  readonly cropping: string | undefined;
  /** The gradient that can be pulled now. */
  readonly blending: Blending | undefined;
  readonly fixed: boolean;
  /** What links have changed in a drawing that is only looked at. */
  readonly veils: Veils;
  /** What a link makes stand out for a moment. */
  readonly glows: readonly Glow[];
  /** Where a layout would put things, as long as only its button is pointed at. */
  readonly foreseen: { readonly ids: readonly ThingId[]; readonly page: Page } | undefined;
  /** What comes up on a slide right now. */
  readonly arriving: Arriving | undefined;
  /** How long the motions of the page have gone on, in milliseconds. Left out, everything is as it is drawn. */
  readonly time: number | undefined;
  /** Whether a new place, turn or opacity counts for that time only. */
  readonly records: boolean;
  /** Whether the time goes on. */
  readonly runs: boolean;
  /** Whether the paper is white in the dark theme too. */
  readonly whitePaper: boolean;
  /** Whether the rulers and the guide lines are seen; left out, they are where the page has such lines. */
  readonly rulers: boolean | undefined;
  /** Another way to see the things: only their outlines, or the dots of a picture. Left out, as they are. */
  readonly seenAs: SeenAs | undefined;
  /** Whether only the drawing is on the screen, without the bar and the panels. */
  readonly bare: boolean;
  /** How far the arrow keys move something. */
  readonly nudges: Nudges;
  /** How the hand draws. */
  readonly sketching: Sketching;
  /** The id of a scenario that stands out from what it does not pass. */
  readonly scenario: string | undefined;
  /** Whether what flows along the lines stands still. */
  readonly still: boolean;
  /** Whether the notes and the distances for whoever builds it are on the drawing. */
  readonly noted: boolean;
  /** The shape whose note is read now. */
  readonly reading: string | undefined;
  /** How colors are written in the CSS. */
  readonly colorWay: ColorWay;
  /** The drawing as it was before, that this one is compared with. */
  readonly earlier: Diagram | undefined;
  /** The layer that new things go into, while it can be seen and changed. */
  readonly layer: string | undefined;
  /** What new things look like. */
  readonly standard: Standard;
  /** Whether new things have soft colors in a drawing that says nothing about that yet. */
  readonly soft: boolean;
};

const FIRST_VIEW: View = { x: -40, y: -40, scale: 1 };

export const beginning = (moment: Moment): EditorState => ({
  history: begin(moment),
  draft: undefined,
  view: FIRST_VIEW,
  tool: 'select',
  typing: undefined,
  letters: undefined,
  shaping: undefined,
  piecing: undefined,
  cropping: undefined,
  blending: undefined,
  fixed: false,
  veils: NO_VEILS,
  glows: [],
  foreseen: undefined,
  arriving: undefined,
  time: undefined,
  records: false,
  runs: false,
  whitePaper: false,
  rulers: undefined,
  seenAs: undefined,
  bare: false,
  nudges: {},
  sketching: SKETCHING,
  scenario: undefined,
  still: false,
  noted: false,
  reading: undefined,
  colorWay: 'hex',
  earlier: undefined,
  layer: undefined,
  standard: {},
  soft: false,
});
