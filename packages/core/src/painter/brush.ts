/**
 * What paints marks with the graphics card (`packages/core/painter`, Rust as WebAssembly, over WebGL2). It is loaded when it is
 * asked for first, and where it cannot be, or something cannot be painted, there is none: the browser draws the SVG itself.
 */
import type { Mark } from '../canvas/marks';
import type { Size, View } from '../canvas/view';
import { shade, writeThing, type Flat, type Stamped } from './flat';
import { NotDrawnError } from './looks';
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
  /** There is a graphics card, and not only a program that does what one would, as far as the browser tells. */
  readonly isReal: boolean;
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
    const bytes = Uint8Array.from(atob(WASM), (letter) => letter.codePointAt(0) ?? 0);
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

function isRealCard(gl: WebGL2RenderingContext): boolean {
  const told = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(told?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
  return !/swiftshader|llvmpipe|softpipe|software|basic render/iu.test(name);
}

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
      onPicture();
    },
  });
  let count = 0;
  /** What is on the canvas, while nothing in it moves. */
  let painted: { readonly what: Painted; readonly quick: boolean } | undefined;
  let known = new Map<Mark, Known>();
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
  /** Tells the program what is another than at the last time. */
  const bring = (marks: readonly Mark[], isDark: boolean): boolean => {
    if (last?.isDark !== isDark) {
      forget([...known.values()]);
      known = new Map();
      stamps.shade = (color) => shade(color, isDark);
    } else if (last.marks === marks) return true;
    const flat: Flat = { numbers: [], texts: [] };
    const now = new Map<Mark, Known>();
    marks.forEach((of) => {
      now.set(of, known.get(of) ?? write(flat, of, isDark));
    });
    const isRead =
      flat.numbers.length === 0 ||
      painter.bring(Float64Array.from(flat.numbers), flat.texts.join('\n'));
    painter.order(Uint32Array.from(marks, (of) => now.get(of)?.number ?? 0));
    forget([...known].flatMap(([of, one]) => (now.has(of) ? [] : [one])));
    known = now;
    last = { marks, isDark };
    return isRead;
  };
  const paintNow: Brush['paint'] = ({ marks, view, size, dots, isDark, moves }, quick) => {
    if (!bring(marks, isDark)) return undefined;
    const [width, height] = [size.width, size.height].map((side) => Math.round(side * dots));
    if (width === undefined || height === undefined || width === 0 || height === 0)
      return { moving: false };
    if (canvas.width !== width || canvas.height !== height)
      Object.assign(canvas, { width, height });
    const lay = (): boolean | undefined =>
      painter.lay(
        stamps,
        Uint16Array.of(width, height),
        Float64Array.of(view.scale * dots, -view.x, -view.y),
        quick,
        moves ? performance.now() : undefined,
      );
    let moving = lay();
    if (moving === undefined) {
      // The sheets are full of letters that nobody sees any more
      stamps.clear();
      painter.forget_stamps();
      moving = lay();
    }
    if (moving === undefined) return undefined;
    stamps.hand();
    return painter.paint() ? { moving } : undefined;
  };
  return {
    isReal: isRealCard(gl),
    paint(what, quick) {
      if (isBroken) return undefined;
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
      gl.getExtension('WEBGL_lose_context')?.loseContext();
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
