/**
 * The last picture, kept on a texture. When the view was only pushed, or only a few things are others, most of the next one is on
 * it already, and only the rest has to be painted.
 */
import type { Size } from '../canvas/view';

/** Left, top, width and height, in dots. */
export type Area = readonly [left: number, top: number, width: number, height: number];
/** How many dots there are to a unit of the drawing, and where in the picture its zero is. */
export type At = { readonly scale: number; readonly x: number; readonly y: number };

/** What is to be done to have the next picture from the last one. */
export type Rest = {
  /** Where the last picture goes, in whole dots. */
  readonly by: readonly [x: number, y: number];
  readonly at: At;
  readonly areas: readonly Area[];
};

/** A push by so little less or more than whole dots is not seen. */
const NEAR = 0.01;
/** With more than this part of the picture to paint, it is as well painted as a whole. */
const MOST = 0.6;
/** What is at the edge of a thing reaches a little out of its box. */
const EDGE = 2;

/**
 * The parts of a picture of that size that the last one, at `last`, does not have: beside it, and where things are others.
 * `changed`: their boxes in the drawing (left, top, right, bottom), one after the other. Nothing when it is as well painted as a whole.
 */
export function restOf(
  last: At,
  at: At,
  { width, height }: Size,
  changed: readonly number[],
): Rest | undefined {
  const by = [at.x - last.x, at.y - last.y].map(Math.round);
  const [x = 0, y = 0] = by;
  const is = { scale: at.scale, x: last.x + x, y: last.y + y };
  if (at.scale !== last.scale || Math.max(Math.abs(at.x - is.x), Math.abs(at.y - is.y)) > NEAR)
    return undefined;
  const beside: Area[] = [
    [x > 0 ? 0 : width + x, 0, Math.abs(x), height],
    [0, y > 0 ? 0 : height + y, width, Math.abs(y)],
  ];
  const sides = beside.filter((area) => area[2] > 0 && area[3] > 0);
  const holds = ([left, top, wide, high]: Area, [l, t, r, b]: readonly number[]): boolean =>
    l !== undefined &&
    t !== undefined &&
    r !== undefined &&
    b !== undefined &&
    l >= left &&
    t >= top &&
    r <= left + wide &&
    b <= top + high;
  const boxes = Array.from({ length: changed.length / 4 }, (_, i) => {
    const [l = 0, t = 0, r = 0, b = 0] = changed.slice(i * 4, i * 4 + 4);
    return [
      Math.max(0, Math.floor(l * is.scale + is.x) - EDGE),
      Math.max(0, Math.floor(t * is.scale + is.y) - EDGE),
      Math.min(width, Math.ceil(r * is.scale + is.x) + EDGE),
      Math.min(height, Math.ceil(b * is.scale + is.y) + EDGE),
    ] as const;
  }).filter(
    // What comes into sight is painted beside the last picture
    (box) => box[0] < box[2] && box[1] < box[3] && !sides.some((side) => holds(side, box)),
  );
  const [left, top, right, bottom] = boxes.reduce<readonly [number, number, number, number]>(
    (one, box) => [
      Math.min(one[0], box[0]),
      Math.min(one[1], box[1]),
      Math.max(one[2], box[2]),
      Math.max(one[3], box[3]),
    ],
    [Infinity, Infinity, 0, 0],
  );
  const areas: Area[] =
    boxes.length === 0 ? sides : [...sides, [left, top, right - left, bottom - top]];
  const sum = areas.reduce((before, area) => before + area[2] * area[3], 0);
  return sum > MOST * width * height ? undefined : { by: [x, y], at: is, areas };
}

export class Kept {
  readonly #gl: WebGL2RenderingContext;
  #texture: WebGLTexture | null = null;
  #frame: WebGLFramebuffer | null = null;
  #size: Size = { width: 0, height: 0 };
  /** Where the drawing is in it. Nothing while there is no picture to go on from. */
  at: At | undefined;

  constructor(gl: WebGL2RenderingContext) {
    this.#gl = gl;
  }
  isOf({ width, height }: Size): boolean {
    return this.#size.width === width && this.#size.height === height;
  }
  /** Takes all that was painted. */
  keep(at: At, size: Size): void {
    const gl = this.#gl;
    if (!this.isOf(size)) {
      this.destroy();
      this.#texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.#texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, size.width, size.height);
      gl.bindTexture(gl.TEXTURE_2D, null);
      this.#frame = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.#frame);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        this.#texture,
        0,
      );
      this.#size = size;
    }
    this.take([0, 0, size.width, size.height]);
    this.at = at;
  }
  /** Takes a part of what was painted. */
  take([left, top, width, height]: Area): void {
    this.#copy(null, this.#frame, [left, this.#size.height - top - height, width, height]);
  }
  /** Goes on by so many dots. What is painted is undone. */
  push([x, y]: Rest['by']): void {
    const { width, height } = this.#size;
    // Not onto itself, which no card has to do right
    this.#copy(this.#frame, null, [0, 0, width, height], [x, -y]);
    this.#copy(null, this.#frame, [0, 0, width, height]);
  }
  /** Gives the canvas all of it. */
  show(): void {
    this.#copy(this.#frame, null, [0, 0, this.#size.width, this.#size.height]);
  }
  destroy(): void {
    this.#gl.deleteFramebuffer(this.#frame);
    this.#gl.deleteTexture(this.#texture);
    [this.#frame, this.#texture, this.#size] = [null, null, { width: 0, height: 0 }];
    this.at = undefined;
  }

  /** `area`: as the card counts it, from below. Nothing stands for the canvas. */
  #copy(
    from: WebGLFramebuffer | null,
    to: WebGLFramebuffer | null,
    [left, low, width, height]: Area,
    [x, y]: readonly [number, number] = [0, 0],
  ): void {
    const gl = this.#gl;
    const [right, high] = [left + width, low + height];
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to);
    // WebKit empties the canvas for the next picture once something is drawn or cleared on it, but not before a copy to it. Then the copy
    // would be emptied with the rest
    if (to === null) gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blitFramebuffer(
      left,
      low,
      right,
      high,
      left + x,
      low + y,
      right + x,
      high + y,
      gl.COLOR_BUFFER_BIT,
      gl.NEAREST,
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
}
