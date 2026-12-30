/**
 * What paints marks with the graphics card (`packages/core/painter`, Rust as WebAssembly, over WebGL2). It is loaded when it is
 * asked for first, and where it cannot be, or something cannot be painted, there is none: the browser draws the SVG itself.
 */
import { bytesOf } from '../bytes';
import type { Mark } from '../canvas/marks';
import type { Size, View } from '../canvas/view';
import { shade, writeThing, type Flat } from './flat';
import { Kept, restOf, type Area, type At } from './kept';
import { NotDrawnError } from './looks';
import type { Stamped } from './stamped';
import { Stamps } from './stamps';

const programOf = () => import('./glue');
type Program = Awaited<ReturnType<typeof programOf>>;

/** What is painted. */
type Painted = {
  readonly marks: readonly Mark[];
  readonly view: View;
  /** In the units of the page, and how many dots of the screen there are to one. */
  readonly size: Size;
  readonly dots: number;
  readonly isDark: boolean;
  /** Whether what flows along lines moves. */
  readonly moves: boolean;
};
export type Brush = {
  /** `quick`: the letters need not be as sharp as they can be. Tells whether something moves; nothing when it cannot be painted. */
  paint: (what: Painted, quick: boolean) => { moving: boolean } | undefined;
  destroy: () => void;
};

/** Once it has broken off, nobody knows what is in its memory, which all brushes share. */
let isBroken = false;
let program: Promise<Program | undefined> | undefined;
async function loaded(): Promise<Program | undefined> {
  try {
    const [glue, { WASM }] = await Promise.all([programOf(), import('./wasm')]);
    const bytes = bytesOf(WASM);
    await glue.default({ module_or_path: bytes });
    return glue;
  } catch {
    // An old browser, or a page that allows no WebAssembly
    return undefined;
  }
}

/** The numbers of the marks that the program knows, and of the stamps in them. */
type Known = { readonly number: number; readonly stamps: readonly Mark[] };

const isSame = (one: Painted, other: Painted): boolean =>
  one.marks === other.marks &&
  one.dots === other.dots &&
  one.isDark === other.isDark &&
  one.moves === other.moves &&
  one.size.width === other.size.width &&
  one.size.height === other.size.height &&
  one.view.x === other.view.x &&
  one.view.y === other.view.y &&
  one.view.scale === other.view.scale;

function brushOn(
  canvas: HTMLCanvasElement,
  glue: Program,
  onPicture: () => void,
): Brush | undefined {
  const painter = glue.Painter.begin(canvas);
  const gl = painter && canvas.getContext('webgl2');
  if (painter === undefined || gl === null || gl === undefined) return undefined;
  const stamps = new Stamps(gl, canvas.ownerDocument, {
    sheet: (index, { texture, wide, high }) => {
      painter.page(index, texture, wide, high);
    },
    picture() {
      painter.forget_stamps();
      painted = undefined;
      kept.at = undefined;
      onPicture();
    },
  });
  const kept = new Kept(gl);
  let count = 0;
  /** What is on the canvas, while nothing in it moves. */
  let painted: { readonly what: Painted; readonly quick: boolean } | undefined;
  let known = new Map<Mark, Known>();
  /** Which one from the back each thing is, by its number. */
  let places: ReadonlyMap<number, number> = new Map();
  let last: Pick<Painted, 'marks' | 'isDark'> | undefined;
  const used = new Map<Mark, { readonly number: number; users: number }>();
  const next = (): number => {
    count += 1;
    return count;
  };
  const forget = (gone: readonly Known[]): void => {
    if (gone.length > 0) painter.drop_things(Uint32Array.from(gone, ({ number }) => number));
    gone
      .flatMap((one) => one.stamps)
      .forEach((of) => {
        const one = used.get(of);
        if (one === undefined) return;
        one.users -= 1;
        if (one.users > 0) return;
        used.delete(of);
        stamps.drop(one.number);
      });
  };
  const write = (to: Flat, of: Mark, isDark: boolean): Known => {
    const own: Mark[] = [];
    const stamp = (inner: Mark, stamped: Stamped): number => {
      const one = used.get(inner) ?? { number: next(), users: 0 };
      if (one.users === 0) stamps.set(one.number, stamped);
      one.users += 1;
      used.set(inner, one);
      own.push(inner);
      return one.number;
    };
    const number = next();
    writeThing(to, number, of, { isDark, stamp });
    return { number, stamps: own };
  };
  /**
   * Tells the program what is another than at the last time. Gives the boxes where that is seen: `'all'` when it may be everywhere. Nothing when
   * the program cannot read it.
   */
  const bring = (
    marks: readonly Mark[],
    isDark: boolean,
  ): readonly number[] | 'all' | undefined => {
    const isOther = last?.isDark !== isDark;
    if (last?.isDark !== isDark) {
      forget([...known.values()]);
      known = new Map();
      stamps.shade = (color) => shade(color, isDark);
    } else if (last.marks === marks) return [];
    const flat: Flat = { numbers: [], texts: [] };
    const now = new Map<Mark, Known>();
    const fresh: number[] = [];
    let [place, isInOrder] = [0, true];
    marks.forEach((of) => {
      const one = known.get(of);
      const is = one ?? write(flat, of, isDark);
      now.set(of, is);
      if (one === undefined) fresh.push(is.number);
      else {
        const before = places.get(one.number) ?? 0;
        isInOrder &&= before >= place;
        place = before;
      }
    });
    const isRead =
      flat.numbers.length === 0 ||
      painter.bring(Float64Array.from(flat.numbers), flat.texts.join('\n'));
    const order = Uint32Array.from(marks, (of) => now.get(of)?.number ?? 0);
    painter.order(order);
    places = new Map(Array.from(order, (number, at) => [number, at]));
    const gone = [...known].flatMap(([of, one]) => (now.has(of) ? [] : [one]));
    const others = painter.boxes(Uint32Array.from([...fresh, ...gone.map(({ number }) => number)]));
    forget(gone);
    known = now;
    last = { marks, isDark };
    if (!isRead) return undefined;
    return isOther || !isInOrder ? 'all' : [...others];
  };
  /** Puts a part of the picture together. */
  const lay = (
    { width, height }: Size,
    { scale, x, y }: At,
    area: Area,
    quick: boolean,
    moves: boolean,
  ): boolean | undefined =>
    painter.lay(
      stamps,
      Uint16Array.of(width, height),
      Float64Array.of(scale, x, y),
      Uint16Array.from(area),
      quick,
      moves ? performance.now() : undefined,
    );
  /** Goes on from the last picture. `false` when it cannot. */
  const goOn = (at: At, size: Size, changed: readonly number[], moves: boolean): boolean => {
    if (kept.at === undefined || !kept.isOf(size)) return false;
    const rest = restOf(kept.at, at, size, changed);
    if (rest === undefined) return false;
    kept.at = undefined;
    if (rest.by.some((by) => by !== 0)) kept.push(rest.by);
    const isDone = rest.areas.every((area) => {
      if (lay(size, rest.at, area, false, moves) !== false) return false;
      stamps.hand();
      if (!painter.paint(area[0], area[1])) return false;
      kept.take(area);
      return true;
    });
    if (!isDone) return false;
    kept.show();
    kept.at = rest.at;
    return true;
  };
  const paintNow: Brush['paint'] = ({ marks, view, size: place, dots, isDark, moves }, quick) => {
    const changed = bring(marks, isDark);
    if (changed === undefined) return undefined;
    const size = {
      width: Math.round(place.width * dots),
      height: Math.round(place.height * dots),
    };
    const { width, height } = size;
    if (width === 0 || height === 0) {
      kept.at = undefined;
      return { moving: false };
    }
    if (canvas.width !== width || canvas.height !== height)
      Object.assign(canvas, { width, height });
    const scale = view.scale * dots;
    const at = { scale, x: -view.x * scale, y: -view.y * scale };
    if (!quick && changed !== 'all' && goOn(at, size, changed, moves)) return { moving: false };
    kept.at = undefined;
    const all: Area = [0, 0, width, height];
    let moving = lay(size, at, all, quick, moves);
    if (moving === undefined) {
      // The sheets are full of letters that nobody sees any more
      stamps.clear();
      painter.forget_stamps();
      moving = lay(size, at, all, quick, moves);
    }
    if (moving === undefined) return undefined;
    stamps.hand();
    if (!painter.paint(0, 0)) return undefined;
    if (!quick && !moving) kept.keep(at, size);
    return { moving };
  };
  return {
    paint(what, quick) {
      // Nothing can be made on a lost one, which would break the program off
      if (isBroken || gl.isContextLost()) return undefined;
      if (painted !== undefined && !(painted.quick && !quick) && isSame(painted.what, what))
        return { moving: false };
      painted = undefined;
      try {
        const done = paintNow(what, quick);
        if (done?.moving === false) painted = { what, quick };
        return done;
      } catch (error) {
        isBroken = !(error instanceof NotDrawnError);
        return undefined;
      }
    },
    destroy() {
      try {
        painter.free();
      } catch {
        // It broke off in the middle of something, and is not used again
      }
      stamps.destroy();
      kept.destroy();
      if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

/** A brush for the canvas; none where the graphics card cannot be used. `onPicture`: a picture has come, and can be painted now. */
export async function brushFor(
  canvas: HTMLCanvasElement,
  onPicture: () => void,
): Promise<Brush | undefined> {
  program ??= loaded();
  const glue = await program;
  try {
    return isBroken ? undefined : glue && brushOn(canvas, glue, onPicture);
  } catch {
    return undefined;
  }
}
