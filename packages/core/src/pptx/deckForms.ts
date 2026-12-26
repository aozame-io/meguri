/** The forms of a PowerPoint file as ours: by its name, as an outline that is worked out from it, or as it was drawn. */
import type { Point } from '../canvas/geometry';
import type { Size } from '../canvas/view';
import type { XmlElement } from '../file/xml';
import type { Shape } from '../model';
import { framedWay, wayOfPath } from '../shapes/knots';
import { mapped } from '../shapes/path';
import { nameOfWay } from '../shapes/wayForm';
import { formFor } from '../visio/forms';
import type { Outline } from '../visio/geometry';
import { allIn, into } from './deckXml';
import { lengthIn, pathIn, workedOut } from './ownPaths';
import { presetOf } from './presetForms';

export type DeckForm = Pick<Shape, 'shape' | 'params' | 'way'> & {
  readonly rounded: boolean;
  /** Whether it has an inside, and an edge. */
  readonly isFilled: boolean;
  readonly isDrawn: boolean;
  /** What the form leaves for a text, as parts of the width and height at each side. */
  readonly room: Room;
};
type Room = {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
};
const ALL: Room = { left: 0, top: 0, right: 0, bottom: 0 };
const even = (across: number, down = across): Room => ({
  left: across,
  top: down,
  right: across,
  bottom: down,
});
const inEllipse = even((1 - Math.SQRT1_2) / 2);
const PLAIN = { params: {}, rounded: false, isFilled: true, isDrawn: true, room: ALL } as const;
const BOX_FORM: DeckForm = { ...PLAIN, shape: 'rectangle' };

/** Those that this editor has too, or one that shows the same. */
const NAMED: Readonly<Record<string, string>> = {
  rect: 'rectangle',
  flowChartProcess: 'rectangle',
  ellipse: 'ellipse',
  flowChartConnector: 'ellipse',
  diamond: 'rhombus',
  flowChartDecision: 'rhombus',
  can: 'cylinder',
  flowChartMagneticDisk: 'cylinder',
  cube: 'cube',
  cloud: 'cloud',
  cloudCallout: 'cloud',
  flowChartDocument: 'document',
  flowChartPredefinedProcess: 'process',
  flowChartInternalStorage: 'internalStorage',
  heart: 'mxgraph.basic.heart',
  sun: 'mxgraph.basic.sun',
  moon: 'mxgraph.basic.moon',
  lightningBolt: 'mxgraph.basic.flash',
  smileyFace: 'mxgraph.basic.smiley',
  noSmoking: 'mxgraph.basic.no_symbol',
};
/** How round the corners are when the file does not say it, in parts of 100,000 of the shorter side. */
const ROUND: Readonly<Record<string, number>> = {
  roundRect: 16_667,
  flowChartAlternateProcess: 16_667,
  flowChartTerminator: 50_000,
};
const under: Room = { left: 0.25, top: 0.5, right: 0.25, bottom: 0 };
/** About what each leaves: a text has to stand on the form, and not beside it. */
const ROOMS: Readonly<Record<string, Room>> = {
  ellipse: inEllipse,
  flowChartConnector: inEllipse,
  wedgeEllipseCallout: inEllipse,
  chord: inEllipse,
  pie: inEllipse,
  diamond: even(0.25),
  flowChartDecision: even(0.25),
  triangle: under,
  flowChartExtract: under,
  flowChartMerge: { ...under, top: 0, bottom: 0.5 },
  rtTriangle: { left: 0.08, top: 0.58, right: 0.42, bottom: 0.08 },
  pentagon: { left: 0.19, top: 0.2, right: 0.19, bottom: 0 },
  hexagon: even(0.15),
  heptagon: even(0.12),
  octagon: even(0.09),
  decagon: even(0.1),
  dodecagon: even(0.13),
  parallelogram: even(0.17),
  flowChartInputOutput: even(0.2, 0),
  trapezoid: { left: 0.17, top: 0.17, right: 0.17, bottom: 0 },
  flowChartManualOperation: even(0.2, 0),
  flowChartManualInput: { ...ALL, top: 0.2 },
  flowChartOffpageConnector: { ...ALL, bottom: 0.2 },
  flowChartCollate: even(0.25),
  chevron: even(0.3, 0),
  upArrow: even(0.25, 0),
  downArrow: even(0.25, 0),
  leftRightArrow: even(0.12, 0.25),
  upDownArrow: even(0.25, 0.12),
  mathPlus: even(0.13, 0.38),
  mathMinus: even(0.13, 0.38),
  star4: even(0.4),
  star5: even(0.31, 0.38),
  star6: even(0.25),
  star7: even(0.23),
  star8: even(0.23),
  star10: even(0.2),
  star12: even(0.21),
};

/** The numbers that a form is bent by, which the file has in the order of its handles. */
function bendsOf(form: XmlElement): (at: number, standard: number) => number {
  const numbers = allIn(into(form, 'avLst'), 'gd').map(({ attrs }) =>
    Number(/^val (?<number>-?\d+)$/u.exec(attrs['fmla'] ?? '')?.groups?.['number'] ?? Number.NaN),
  );
  return (at, standard) => {
    const value = numbers[at];
    return value === undefined || !Number.isFinite(value) ? standard : value;
  };
}

/** One outline as a form whose points can be moved, wherever it is a single one. */
function drawnForm(outlines: readonly Outline[], size: Size): DeckForm | undefined {
  const form = formFor(outlines, size, 0);
  if (form === undefined) return undefined;
  const { shape, params, rounded, isFilled, isDrawn } = form;
  const made: DeckForm = { shape, params, rounded, isFilled, isDrawn, room: ALL };
  const [only, ...others] = outlines;
  if (!shape.startsWith('stencil(') || only === undefined || others.length > 0) return made;
  const drawn = wayOfPath(only.path);
  if (drawn === undefined || !only.isDrawn || only.isFilled !== drawn.closed) return made;
  const { way, box } = framedWay(drawn);
  const isWhole =
    Math.abs(box.x) < 0.5 &&
    Math.abs(box.y) < 0.5 &&
    Math.abs(box.width - size.width) < 0.5 &&
    Math.abs(box.height - size.height) < 0.5;
  // The points of a form lie on the edges of its box
  return isWhole ? { ...made, shape: nameOfWay(way), way } : made;
}

function namedForm(form: XmlElement, size: Size): DeckForm {
  const { prst = 'rect' } = form.attrs;
  const bend = bendsOf(form);
  const room = ROOMS[prst] ?? ALL;
  const round = ROUND[prst];
  if (round !== undefined) {
    const arcSize = Math.min(50, Math.max(0, bend(0, round) / 1000));
    return { ...BOX_FORM, rounded: arcSize > 0, params: { arcSize } };
  }
  const known = NAMED[prst];
  if (known !== undefined) return { ...BOX_FORM, shape: known, room };
  const { width, height } = size;
  const preset = width > 0 && height > 0 ? presetOf(prst, width, height, bend) : undefined;
  if (preset === undefined) return BOX_FORM;
  const { path, inside } = preset;
  const outlines =
    inside === undefined
      ? [{ path, isFilled: !preset.isOpen, isDrawn: true }]
      : [
          { path: inside, isFilled: true, isDrawn: false },
          { path, isFilled: false, isDrawn: true },
        ];
  return { ...(drawnForm(outlines, size) ?? BOX_FORM), room };
}

const EMU = 9525;
function ownForm(form: XmlElement, size: Size): DeckForm | undefined {
  const lengths = { width: size.width * EMU, height: size.height * EMU };
  const names = workedOut(form, lengths);
  const outlines = allIn(into(form, 'pathLst'), 'path').flatMap((element): Outline[] => {
    const { w = '0', h = '0', fill = 'norm', stroke = '1' } = element.attrs;
    // Each path has a grid of its own, that is pulled to the size of the shape
    const [wide, high] = [Number(w) || lengths.width, Number(h) || lengths.height];
    const put = ({ x, y }: Point): Point => ({
      x: wide === 0 ? 0 : (x / wide) * size.width,
      y: high === 0 ? 0 : (y / high) * size.height,
    });
    const path = mapped(pathIn(element, names), put);
    const [isFilled, isDrawn] = [fill !== 'none', stroke !== '0' && stroke !== 'false'];
    return path.length === 0 ? [] : [{ path, isFilled, isDrawn }];
  });
  const made = drawnForm(outlines, size);
  const rect = into(form, 'rect');
  if (made === undefined || rect === undefined || size.width === 0 || size.height === 0)
    return made;
  const at = (name: string, whole: number): number =>
    Math.min(1, Math.max(0, lengthIn(names, rect.attrs[name]) / whole));
  const room = {
    left: at('l', lengths.width),
    top: at('t', lengths.height),
    right: 1 - at('r', lengths.width),
    bottom: 1 - at('b', lengths.height),
  };
  const isSound = room.left + room.right < 1 && room.top + room.bottom < 1;
  return isSound ? { ...made, room } : made;
}

/** The form that one of these elements gives a shape; a box when none does. */
export function formIn(holders: readonly (XmlElement | undefined)[], size: Size): DeckForm {
  const given = holders
    .map((holder) => into(holder, 'prstGeom') ?? into(holder, 'custGeom'))
    .find((one) => one !== undefined);
  if (given === undefined) return BOX_FORM;
  return given.name === 'prstGeom' ? namedForm(given, size) : (ownForm(given, size) ?? BOX_FORM);
}
