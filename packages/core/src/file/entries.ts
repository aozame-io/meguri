import { tidy, tidyPart } from '../canvas/marks';
import { SQUARELY } from '../lines/levels';
import type { Arrow, Line, Look, Shape, TextLook } from '../model';
import { wordFor } from '../shapes/bpmnWords';
import { LINE_DOWN } from '../shapes/fileForms';
import { canFitText } from '../shapes/fitting';
import { pointsFor, POINTS } from '../shapes/rays';
import { CELL_LINES } from '../shapes/tables';
import { TAB_ON_RIGHT } from '../shapes/umlForms';
import { bodyIn } from './bodies';
import { borderIn } from './borders';
import { chartIn } from './charts';
import { clipsIn, columnsIn } from './columns';
import { asksIn, componentIn, linksIn } from './components';
import { asPicture, lyingIn } from './crops';
import { withDarks } from './darks';
import { deedsIn } from './deeds';
import { flowIn, sketchIn } from './effects';
import { entersIn } from './entrances';
import { exportsIn } from './exported';
import { fadeIn, unseenIn } from './fades';
import { textFlowIn } from './flows';
import { jumpIn } from './jumps';
import { listsIn, unlisted } from './listed';
import { effectsIn } from './mixing';
import { TURNS } from './names';
import { numberIn } from './numbers';
import { orderingIn } from './orderings';
import { paintsIn } from './paints';
import { leadingIn } from './passages';
import { portsAs } from './ports';
/** The keys of a style that say how a thing looks. The other way of readCell.ts: what that reads, this writes. */
import { routeAs } from './routes';
import { shadeIn } from './shades';
import { showsIn, slotIn } from './slides';
import { spacingIn } from './spacings';
import { anchorsIn, sizingIn, stackIn } from './stacks';
import { styledIn } from './styles';
import { wayIn } from './ways';

export type Entries = Record<string, string | undefined>;

const bit = (on: boolean): string => (on ? '1' : '0');
const numbered = (value: number): string => String(tidy(value));
const parted = (value: number): string => String(tidyPart(value));

const looks = (look: Look): Entries => ({
  fillColor: look.fill ?? 'none',
  gradientColor: look.gradient ?? 'none',
  gradientDirection: look.gradientTo,
  ...paintsIn(look.paints, 'meguriPaints'),
  ...borderIn(look.border),
  swimlaneFillColor: look.body ?? 'none',
  strokeColor: look.stroke ?? 'none',
  strokeWidth: numbered(look.strokeWidth),
  dashed: bit(look.dash.length > 0),
  dashPattern: look.dash.length > 0 ? look.dash.join(' ') : undefined,
  fixDash: look.dashStays === true ? '1' : undefined,
  opacity: numbered(look.opacity * 100),
  ...fadeIn(look.fade),
  rounded: bit(look.rounded),
  shadow: bit(look.shadow),
  ...shadeIn(look.shade),
  ...effectsIn(look),
  ...sketchIn(look.sketch),
});

const texts = (look: TextLook): Entries => ({
  fontSize: numbered(look.size),
  fontFamily: look.family,
  fontColor: look.color,
  fontStyle: String(
    Number(look.bold) +
      2 * Number(look.italic) +
      4 * Number(look.underline) +
      8 * Number(look.strike),
  ),
  ...spacingIn(look),
  ...textFlowIn(look),
  align: look.align,
  verticalAlign: look.valign,
  whiteSpace: look.wraps ? 'wrap' : 'nowrap',
  horizontal: bit(!look.sideways),
  ...unseenIn(look.unseen),
  labelBackgroundColor: look.back ?? 'none',
  labelBorderColor: look.edge ?? 'none',
  labelPosition: ['left', 'center', 'right'][look.beside.x + 1],
  verticalLabelPosition: ['top', 'middle', 'bottom'][look.beside.y + 1],
});

const arrows = ({ head, size, filled }: Arrow, side: 'start' | 'end'): Entries => ({
  [`${side}Arrow`]: head,
  [`${side}Size`]: numbered(size),
  [`${side}Fill`]: bit(filled),
});

/** In a style the address stands without its `;base64`, because `;` ends the value there. */
const imageIn = (image: string | undefined): string | undefined =>
  image?.replace(';base64,', ',').replaceAll(';', '%3B');

const ownEntries = (thing: Shape | Line): Entries => ({
  ...(thing.kind === 'shape' && thing.shape === 'image'
    ? asPicture(looks(thing.look))
    : looks(thing.look)),
  ...texts(thing.textLook),
  ...(thing.locked ? { locked: '1' } : {}),
  ...linksIn(thing),
  ...asksIn(thing.asks),
  ...styledIn(thing.styled),
  ...entersIn(thing.enters),
  ...numberIn(thing.number),
  ...(thing.unruled === true ? { styleRules: '0' } : {}),
  ...(thing.kind === 'shape'
    ? {
        ...Object.fromEntries(
          unlisted(thing.params).map(([name, value]) => {
            if (name === 'turns') return ['direction', TURNS[value]];
            if (name === LINE_DOWN) return ['line', 'vertical'];
            if (name === CELL_LINES) return ['tableRender', 'collapsed'];
            if (name === SQUARELY) return ['perimeter', 'orthogonalPerimeter'];
            if (name === TAB_ON_RIGHT) return ['tabPosition', 'right'];
            return [name, wordFor(name, value) ?? parted(value)];
          }),
        ),
        ...(thing.shape === 'polygon' ? { [POINTS]: pointsFor(thing.params) } : {}),
        ...listsIn(thing.params),
        rotation: numbered(thing.rotation),
        flipH: bit(thing.flipX),
        flipV: bit(thing.flipY),
        image: imageIn(thing.image),
        ...lyingIn(thing, thing.shape),
        container: bit(thing.container),
        collapsible: bit(thing.foldable),
        ...componentIn(thing.component),
        ...wayIn(thing.way),
        ...stackIn(thing.stack),
        ...orderingIn(thing.ordering),
        ...sizingIn(thing.sizing, thing.stack === undefined && canFitText(thing)),
        ...anchorsIn(thing.anchors),
        ...portsAs(thing.ports),
        ...columnsIn(thing),
        ...clipsIn(thing),
        ...exportsIn(thing.exports),
        ...chartIn(thing.chart),
        ...slotIn(thing.slot),
        ...showsIn(thing.shows),
        ...deedsIn(thing.deeds),
        // A lane takes things in without being told, so it has to be told not to
        dropTarget: thing.container ? undefined : '0',
      }
    : {
        ...routeAs(thing),
        curved: bit(thing.curved),
        ...arrows(thing.start, 'start'),
        ...arrows(thing.end, 'end'),
        ...flowIn(thing.flow),
        ...jumpIn(thing.jump),
        ...leadingIn(thing),
        ...bodyIn(thing.body),
        exitX: thing.from.at === undefined ? undefined : parted(thing.from.at.x),
        exitY: thing.from.at === undefined ? undefined : parted(thing.from.at.y),
        entryX: thing.to.at === undefined ? undefined : parted(thing.to.at.x),
        entryY: thing.to.at === undefined ? undefined : parted(thing.to.at.y),
      }),
});

export const entriesOf = (thing: Shape | Line): Entries =>
  withDarks(ownEntries(thing), thing.darks);

/** What has to change in a style that says `before` for it to say `after`. */
export const changesOf = (before: Entries, after: Entries): Entries =>
  Object.fromEntries(
    [...new Set([...Object.keys(before), ...Object.keys(after)])]
      .filter((key) => before[key] !== after[key])
      .map((key) => [key, after[key]]),
  );
