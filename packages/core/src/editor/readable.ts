/** Whether the texts can be read on what is behind them, and the same colors so that they can. */
import type { Color, ThingId } from '../brands';
import { add, between, middle, type Point } from '../canvas/geometry';
import {
  contrastOf,
  isLarge,
  laidOn,
  madeReadable,
  readable,
  type Light,
  type Readable,
} from '../contrast';
import type { Scene } from '../draw/scene';
import type { Line, Shape, Thing } from '../model';
import { isLane } from '../shapes/lanes';
import { isHit, isOn, textBox, type Placed } from '../shapes/place';
import type { Editor } from './editor';
import { patched } from './edits';

type Drawn = Shape | Line;
const WHITE: Light = [1, 1, 1];
/** So many are looked at. In more, nobody would go through the list. */
const MOST = 2000;
/** For each text all things of the page are looked at. More than so many looks would hold up the panel at each step. */
const MOST_LOOKS = 1_000_000;

/** What the shape puts over the light that is there; nothing where that is more than one color. */
function under(placed: Placed, at: Point, below: Light | undefined): Light | undefined {
  const { look, shape } = placed.shape;
  if (shape === 'image') return undefined;
  if (look.gradient !== undefined || look.paints?.some(({ off }) => off !== true) === true)
    return undefined;
  const fill = isLane(placed.shape) && !isHit(placed, at) ? look.body : look.fill;
  if (fill === undefined || fill === 'none') return below;
  const covers = below ?? (look.opacity === 1 ? WHITE : undefined);
  return covers && laidOn(fill, look.opacity, covers);
}

/** Where the text of a thing is, about its middle. */
function spotOf(scene: Scene, thing: Drawn): Point | undefined {
  if (thing.kind === 'line') {
    const points = scene.lines.get(thing.id)?.points ?? [];
    const half = Math.floor((points.length - 1) / 2);
    const [a, b] = [points[half], points[half + 1]];
    return a && b && between(a, b);
  }
  const placed = scene.placed.get(thing.id);
  if (placed === undefined) return undefined;
  const { box, rotation } = placed;
  const { x, y } = thing.textLook.beside;
  if (x !== 0 || y !== 0) return add(middle(box), { x: x * box.width, y: y * box.height });
  return isLane(thing) && rotation === 0 ? add(middle(textBox(placed)), box) : middle(box);
}

type Told = { readonly ratio: number; readonly level: Readable; readonly color: string };
export type FaintText = { readonly id: ThingId; readonly ratio: number };

/** What is behind the texts, each time for the things as they are now. */
function lookingBehind(scene: Scene) {
  const paper = laidOn(scene.page.background ?? '#ffffff', 1, WHITE) ?? WHITE;
  const drawn = scene.order.map(({ id }) => scene.placed.get(id));
  return (thing: Drawn): Light | undefined => {
    const at = spotOf(scene, thing);
    if (at === undefined) return undefined;
    const { back, beside } = thing.textLook;
    const isInside = beside.x === 0 && beside.y === 0;
    const own = scene.order.findIndex(({ id }) => id === thing.id);
    const end = isInside ? own + 1 : own;
    // For each text all things are gone through, so nothing is made on the way
    const below = drawn.reduce<Light | undefined>(
      (light, placed, i) =>
        i < end && placed !== undefined && isOn(placed, at) ? under(placed, at, light) : light,
      paper,
    );
    return back === undefined ? below : laidOn(back, 1, below ?? WHITE);
  };
}
const inMind = new WeakMap<Scene, ReturnType<typeof lookingBehind>>();
function behind(scene: Scene, thing: Drawn): Light | undefined {
  const look = inMind.get(scene) ?? lookingBehind(scene);
  inMind.set(scene, look);
  return look(thing);
}

const isWritten = (thing: Thing): thing is Drawn =>
  thing.kind !== 'layer' && thing.text.some(({ text }) => text.trim() !== '');

/** Each color of the text, on what is behind it. */
function toldOf(thing: Drawn, back: Light): Told[] {
  const { textLook, text } = thing;
  return text
    .filter((run) => run.text.trim() !== '')
    .flatMap((run) => {
      const color = run.color ?? textLook.color;
      const on = run.back === undefined ? back : laidOn(run.back, 1, back);
      const light = on && laidOn(color, 1, on);
      if (on === undefined || light === undefined) return [];
      const ratio = contrastOf(light, on);
      const large = isLarge(run.size ?? textLook.size, run.bold ?? textLook.bold);
      return [{ ratio, level: readable(ratio, large), color }];
    });
}
const ORDER = { low: 0, AA: 1, AAA: 2 } as const;
/** The one that is the hardest to read. */
const worst = (all: readonly Told[]): Told | undefined =>
  all.toSorted((a, b) => ORDER[a.level] - ORDER[b.level] || a.ratio - b.ratio)[0];

/** The color itself where it can be read, or one that can. */
function fixed(color: Color, on: Light, isBig: boolean): Color {
  const light = laidOn(color, 1, on);
  if (light === undefined || readable(contrastOf(light, on), isBig) !== 'low') return color;
  return madeReadable(color, on, isBig) ?? color;
}

const cleared = (thing: Drawn, back: Light): Drawn => {
  const { textLook } = thing;
  const large = isLarge(textLook.size, textLook.bold);
  return {
    ...thing,
    textLook: { ...textLook, color: fixed(textLook.color, back, large) },
    text: thing.text.map((run) => {
      const on = run.back === undefined ? back : (laidOn(run.back, 1, back) ?? back);
      if (run.color === undefined && run.back === undefined && run.size === undefined) return run;
      const now = run.color ?? textLook.color;
      const next = fixed(now, on, isLarge(run.size ?? textLook.size, run.bold ?? textLook.bold));
      return next === now ? run : { ...run, color: next };
    }),
  };
};

/** Asked for with each step of the panel, also when only something else than the drawing has changed. */
const faint = new WeakMap<Scene, readonly FaintText[]>();

export function readableCommands(editor: Editor) {
  const toldFor = (thing: Thing): Told | undefined => {
    if (!isWritten(thing)) return undefined;
    const back = behind(editor.scene(), thing);
    return back && worst(toldOf(thing, back));
  };
  return {
    /** How well the chosen texts can be read, by the one that is the hardest. Nothing over a picture or a gradient, and for very many. */
    legible(): Told | undefined {
      const chosen = editor.chosen();
      if (chosen.length * editor.scene().order.length > MOST_LOOKS) return undefined;
      return worst(chosen.flatMap((thing) => toldFor(thing) ?? []));
    },
    /** The texts of the page that are hard to read, from the hardest on. */
    faintTexts(): readonly FaintText[] {
      const scene = editor.scene();
      const { order } = scene;
      if (order.length > MOST) return [];
      const known = faint.get(scene);
      if (known !== undefined) return known;
      const found = order
        .flatMap((thing) => {
          const told = toldFor(thing);
          return told?.level === 'low' ? [{ id: thing.id, ratio: told.ratio }] : [];
        })
        .toSorted((a, b) => a.ratio - b.ratio);
      faint.set(scene, found);
      return found;
    },
    /** Makes the color of these texts lighter or darker, until they can be read. */
    makeLegible(ids: readonly string[] = editor.selection()): void {
      const scene = editor.scene();
      editor.edit((page) =>
        patched(page, ids, (thing) => {
          const back = isWritten(thing) ? behind(scene, thing) : undefined;
          return thing.kind === 'layer' || back === undefined ? thing : cleared(thing, back);
        }),
      );
    },
  };
}
