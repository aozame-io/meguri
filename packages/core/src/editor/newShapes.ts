/** The shapes that are offered: how large a new one is, and what it is made from. */
import { Color, sure, type ThingId } from '../brands';
import type { Box } from '../canvas/geometry';
import type { Size } from '../canvas/view';
import { CHART, SAMPLE_CHART } from '../chart';
import { newShape } from '../file/fresh';
import { richOf, type Look, type Shape } from '../model';
import type { Params } from '../shapes/form';
import { ON_SIDE } from '../shapes/lanes';
import { DEVICES } from '../shapes/networkForms';
import type { Stack } from '../stack';
import { BPMN_SHAPES, paramsFor } from './bpmnShapes';
import { nameSize } from './drafts';
import { MORE_SHAPES } from './moreShapes';

const SIZES: Readonly<Record<string, Size>> = {
  ellipse: { width: 120, height: 80 },
  doubleEllipse: { width: 120, height: 80 },
  rhombus: { width: 80, height: 80 },
  triangle: { width: 60, height: 80 },
  hexagon: { width: 120, height: 80 },
  cylinder: { width: 60, height: 80 },
  cloud: { width: 120, height: 80 },
  document: { width: 120, height: 80 },
  internalStorage: { width: 80, height: 80 },
  dataStorage: { width: 100, height: 80 },
  offPageConnector: { width: 80, height: 80 },
  delay: { width: 80, height: 40 },
  tape: { width: 120, height: 100 },
  note: { width: 80, height: 100 },
  card: { width: 80, height: 100 },
  cube: { width: 120, height: 80 },
  callout: { width: 120, height: 80 },
  person: { width: 30, height: 60 },
  text: { width: 60, height: 30 },
  line: { width: 160, height: 10 },
  swimlane: { width: 200, height: 200 },
  swimlaneOnSide: { width: 320, height: 120 },
  stackFrame: { width: 200, height: 200 },
  table: { width: 180, height: 120 },
  titledTable: { width: 180, height: 150 },
  laneTable: { width: 280, height: 240 },
  umlClass: { width: 120, height: 80 },
  itemList: { width: 120, height: 80 },
  terminator: { width: 120, height: 40 },
  multiDocument: { width: 120, height: 80 },
  display: { width: 120, height: 60 },
  orEllipse: { width: 60, height: 60 },
  sumEllipse: { width: 60, height: 60 },
  collate: { width: 60, height: 60 },
  sortShape: { width: 80, height: 80 },
  star: { width: 80, height: 80 },
  polygon: { width: 80, height: 80 },
  cross: { width: 80, height: 80 },
  corner: { width: 80, height: 80 },
  tee: { width: 80, height: 80 },
  curlyBracket: { width: 20, height: 120 },
  message: { width: 60, height: 40 },
  singleArrow: { width: 100, height: 60 },
  doubleArrow: { width: 100, height: 60 },
  module: { width: 120, height: 60 },
  folder: { width: 120, height: 80 },
  umlFrame: { width: 300, height: 200 },
  umlLifeline: { width: 100, height: 300 },
  umlBoundary: { width: 100, height: 80 },
  umlControl: { width: 70, height: 80 },
  umlEntity: { width: 80, height: 80 },
  umlDestroy: { width: 30, height: 30 },
};
const STANDARD: Size = { width: 120, height: 60 };
export const sizeOf = (shape: string): Size =>
  SIZES[shape] ??
  MORE_SHAPES[shape]?.size ??
  SCREENS[shape] ??
  BPMN_SHAPES[shape]?.size ??
  DEVICES[shape]?.size ??
  STANDARD;

/** Offered under a name of their own, though they are another form with its title elsewhere. */
export const LANE_ON_SIDE = 'swimlaneOnSide';
const ROUNDED = 'roundedRectangle';
/** A container that is as large as what lies in it, one below the other. */
export const FRAME = 'stackFrame';
const PADDING = 16;
/** What comes on top of a screen, such as a question. */
const DIALOG = 'dialogScreen';
/** A small one with only its name in it, to plan the way through an app with. */
export const NAMED_SCREEN = 'screen';
/** Goes around screens that belong together, with its title in it above them. */
export const SECTION = 'section';
/** How far what is in a section stays from its edge, and below its title. */
export const SECTION_ROOM = { side: 40, top: 100 } as const;
/** Frames with the size of a screen, whose things have places of their own. */
/** A screen of any size, as its tool draws it. */
export const PLAIN_FRAME = 'frame';
/** Light, as it only tells where the screen ends on the white sheet. */
const EDGE = sure(Color, '#c5ccd6');
/** There are many of them side by side, and little in them. */
const NAMED_EDGE = sure(Color, '#7a8699');
const SCREENS: Readonly<Record<string, Size>> = {
  [NAMED_SCREEN]: { width: 200, height: 140 },
  [PLAIN_FRAME]: { width: 100, height: 100 },
  phoneScreen: { width: 390, height: 844 },
  tabletScreen: { width: 820, height: 1180 },
  desktopScreen: { width: 1440, height: 1024 },
  // A4: other papers are chosen for it afterwards
  paperFrame: { width: 827, height: 1169 },
  // It has room on a phone too
  [DIALOG]: { width: 320, height: 200 },
  [SECTION]: { width: 960, height: 1000 },
};
export const isScreen = (shape: string): boolean => Object.hasOwn(SCREENS, shape);
export const STACK: Stack = {
  way: 'column',
  gap: 10,
  padding: { top: PADDING, right: PADDING, bottom: PADDING, left: PADDING },
  align: 'start',
  along: 'start',
};
/** Rows of text one below the other: such a list gets longer with each that is put into it. */
export const ROW_STACK: Stack = {
  ...STACK,
  gap: 0,
  padding: { top: 0, right: 0, bottom: 0, left: 0 },
};
const FORM_OF: Readonly<Record<string, string>> = {
  [LANE_ON_SIDE]: 'swimlane',
  [ROUNDED]: 'rectangle',
  [FRAME]: 'rectangle',
};
export const isRounded = (shape: string): boolean =>
  shape === ROUNDED || MORE_SHAPES[shape]?.look?.rounded === true;
export const iconLook = (shape: string): Partial<Look> => MORE_SHAPES[shape]?.look ?? {};
export const formNameOf = (shape: string): string =>
  FORM_OF[shape] ??
  (isScreen(shape) ? 'rectangle' : undefined) ??
  BPMN_SHAPES[shape]?.form ??
  MORE_SHAPES[shape]?.form ??
  shape;
const ROUND = paramsFor({ rectStyle: 'rounded' });
/** The numbers to draw the small picture of a shape by, on which details have to be larger. */
export function iconParams(shape: string): Params {
  const bpmn = BPMN_SHAPES[shape];
  // So small, the sign of a task is all that can be seen of it
  if (bpmn !== undefined) return { ...bpmn.params, ...ROUND, markerSize: 40, size: 14 };
  if (shape === 'process') return { size: 0.15 };
  if (shape === LANE_ON_SIDE) return { startSize: 70, [ON_SIDE]: 1 };
  if (shape === 'umlLifeline') return { size: 90 };
  if (shape === 'umlFrame') return { width: 140, height: 90 };
  if (shape === 'module') return { jettyWidth: 36, jettyHeight: 14 };
  if (formNameOf(shape) === 'swimlane') return { startSize: 60 };
  return MORE_SHAPES[shape]?.params ?? {};
}

/** Lines longer than this are broken when a text is pasted, at a width that reads well. */
const [LONG, READABLE] = [60, 360];
/** A new text with what was pasted, around the same middle. */
export function pastedText(thing: Shape, text: string): Shape {
  const { box } = thing;
  const isLong = text.split('\n').some((line) => line.length > LONG);
  return {
    ...thing,
    text: richOf(text),
    ...(isLong
      ? {
          sizing: { height: 'content' },
          box: { ...box, x: box.x + (box.width - READABLE) / 2, width: READABLE },
          textLook: { ...thing.textLook, align: 'left' },
        }
      : {}),
  };
}

export function freshShape(shape: string, layer: ThingId, box: Box): Shape {
  const thing = newShape(formNameOf(shape), layer, box);
  const bpmn = BPMN_SHAPES[shape];
  if (bpmn !== undefined) return { ...thing, params: { ...thing.params, ...bpmn.params } };
  const more = MORE_SHAPES[shape];
  if (more !== undefined)
    return {
      ...thing,
      params: { ...thing.params, ...more.params },
      look: { ...thing.look, ...more.look },
      textLook: { ...thing.textLook, ...more.textLook },
      ...(shape === CHART ? { chart: SAMPLE_CHART } : {}),
    };
  // As wide as what is written, until it gets a width by hand: then its lines break there
  if (shape === 'text') return { ...thing, sizing: { width: 'content', height: 'content' } };
  if (shape === FRAME)
    return {
      ...thing,
      container: true,
      foldable: false,
      stack: STACK,
      sizing: { width: 'content', height: 'content' },
    };
  if (shape === SECTION)
    return {
      ...thing,
      container: true,
      foldable: true,
      section: true,
      look: { ...thing.look, fill: '#f3f5f8', stroke: EDGE },
      textLook: {
        ...thing.textLook,
        size: 20,
        bold: true,
        align: 'left',
        valign: 'top',
        inset: { top: 16, right: 24, bottom: 16, left: 40 },
      },
    };
  if (isScreen(shape)) {
    const screen = {
      ...thing,
      container: true,
      foldable: false,
      clips: true,
      look: { ...thing.look, stroke: EDGE },
    };
    if (shape === NAMED_SCREEN) {
      const look = { ...screen.look, stroke: NAMED_EDGE };
      const textLook = { ...thing.textLook, size: nameSize(box.width), bold: true };
      return { ...screen, look, textLook };
    }
    if (shape !== DIALOG) return screen;
    const params = { ...thing.params, absoluteArcSize: 1, arcSize: 24 };
    return { ...screen, params, look: { ...screen.look, rounded: true } };
  }
  if (isRounded(shape)) return { ...thing, look: { ...thing.look, rounded: true } };
  return shape === LANE_ON_SIDE
    ? { ...thing, textLook: { ...thing.textLook, sideways: true } }
    : thing;
}
