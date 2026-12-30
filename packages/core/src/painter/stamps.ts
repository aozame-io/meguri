/**
 * Letters and pictures for the graphics card. The browser draws them, as it has the fonts and reads the pictures, onto sheets that the card
 * gets as textures. The program asks for each one when it is seen first (`packages/core/painter/src/painting.rs`), and again
 * when the view is zoomed.
 */
import { toned } from '../tone';
import { placed, realOf } from './forms';
import { letteredPicture } from './lettered';
import type { Letters, Stamped } from './stamped';

/** The sides of a sheet, in dots. */
const SIDE = 2048;
/** So many dots there may be on all of them, which are about 100 MB: a phone closes a page that takes too much. Then they are begun anew. */
const MOST = 6 * SIDE * SIDE;
/** Beside a stamp, so that nothing of the next one is seen in it. */
const EDGE = 1;

type Sheet = {
  readonly texture: WebGLTexture;
  readonly wide: number;
  readonly high: number;
  /** Where the next one goes: in a row of stamps, which is so high. */
  x: number;
  y: number;
  row: number;
  /** The program has not heard of it: it cannot while it asks for a stamp. */
  isNew: boolean;
};
/** The left upper corner in the drawing, the size there, and how it is drawn with one dot to a unit. */
type Drawn = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly draw: (pen: CanvasRenderingContext2D) => void;
  readonly tone?: readonly number[] | undefined;
};
type Kept = { readonly asked: string; readonly said: number[] };

const fontOf = ({ look }: Letters): string =>
  `${look['font-style']} ${look['font-weight']} ${look['font-size']}px ${look['font-family']}`;
const isSeen = (color: string): boolean => color !== 'none' && color !== 'transparent';
/** Where the lines at letters are, and how thick, in parts of their size. */
const LINES = { underline: 0.1, 'line-through': -0.31 };
const THICK = 0.07;

export class Stamps {
  readonly #gl: WebGL2RenderingContext;
  readonly #page: Document;
  readonly #onSheet: (index: number, sheet: Pick<Sheet, 'texture' | 'wide' | 'high'>) => void;
  readonly #onPicture: () => void;
  readonly #ruler: CanvasRenderingContext2D;
  readonly #largest: number;
  readonly #all = new Map<number, Stamped>();
  readonly #kept = new Map<number, Kept>();
  readonly #pictures = new Map<string, HTMLImageElement>();
  #sheets: Sheet[] = [];
  /** The sheet that is being filled, and the canvas for it, from where to where that is another than the texture. All sheets are filled on this one. */
  #open: Sheet | undefined;
  #pen: CanvasRenderingContext2D | undefined;
  #from = SIDE;
  #to = 0;
  /** The colors for the paper. */
  shade: (color: string) => string = (color) => color;

  /** `onSheet`: there is another texture. `onPicture`: one that was not there yet can be drawn now. */
  constructor(
    gl: WebGL2RenderingContext,
    page: Document,
    on: {
      sheet: (index: number, sheet: Pick<Sheet, 'texture' | 'wide' | 'high'>) => void;
      picture: () => void;
    },
  ) {
    this.#gl = gl;
    this.#page = page;
    this.#onSheet = on.sheet;
    this.#onPicture = on.picture;
    this.#ruler = this.#penOf(1, 1);
    this.#largest = Math.min(4096, Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)));
  }
  set(number: number, stamped: Stamped): void {
    this.#all.set(number, stamped);
  }
  drop(number: number): void {
    this.#all.delete(number);
    this.#kept.delete(number);
  }
  /** Begins the sheets anew. */
  clear(): void {
    this.#kept.clear();
    this.#sheets.forEach(({ texture }) => {
      this.#gl.deleteTexture(texture);
    });
    this.#sheets = [];
    this.#open = undefined;
  }
  /** Gives back what it holds: some browsers keep the dots of a canvas long after nobody has it any more. */
  destroy(): void {
    this.clear();
    if (this.#pen !== undefined) this.#pen.canvas.width = 0;
    this.#pen = undefined;
  }
  /** What the program calls (`painter.rs`), which says there what it gets. */
  draw(number: number, scale: number, part: Float64Array): number[] {
    const asked = `${String(scale)} ${part.join(' ')}`;
    const kept = this.#kept.get(number);
    if (kept?.asked === asked) return kept.said;
    const stamped = this.#all.get(number);
    const drawn = stamped && (stamped.kind === 'text' ? this.#text(stamped) : this.#image(stamped));
    if (drawn === undefined) return [0];
    const said = this.#stamped(drawn, scale, part);
    if (said.length > 0) this.#kept.set(number, { asked, said });
    return said;
  }
  /** Gives the card what was drawn since the last time. */
  hand(): void {
    this.#handOpen();
    this.#sheets.forEach((sheet, index) => {
      if (sheet.isNew) this.#onSheet(index, sheet);
      sheet.isNew = false;
    });
  }

  #handOpen(): void {
    if (this.#open !== undefined && this.#pen !== undefined && this.#to > this.#from)
      this.#send(this.#open, this.#pen, this.#from, this.#to);
    [this.#from, this.#to] = [SIDE, 0];
  }
  /** The rows of a canvas for the texture of a sheet. */
  #send({ texture, wide }: Sheet, { canvas }: CanvasRenderingContext2D, from: number, to: number) {
    const gl = this.#gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, from);
    const { RGBA, UNSIGNED_BYTE } = gl;
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, from, wide, to - from, RGBA, UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }
  #penOf(width: number, height: number): CanvasRenderingContext2D {
    const canvas = this.#page.createElement('canvas');
    Object.assign(canvas, { width, height });
    const pen = canvas.getContext('2d');
    if (pen === null) throw new Error('no canvas to draw on');
    return pen;
  }
  #newSheet(wide: number, high: number): Sheet | undefined {
    const gl = this.#gl;
    const dots = this.#sheets.reduce((sum, one) => sum + one.wide * one.high, wide * high);
    if (dots > MOST && this.#sheets.length > 0) return undefined;
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, wide, high);
    gl.bindTexture(gl.TEXTURE_2D, null);
    const sheet = { texture, wide, high, isNew: true, x: 0, y: 0, row: 0 };
    this.#sheets.push(sheet);
    return sheet;
  }
  /** Room on the open sheet, or on another that is opened. */
  #room(wide: number, high: number): Sheet | undefined {
    const open = this.#open;
    if (open !== undefined) {
      if (open.x + wide > SIDE) Object.assign(open, { x: 0, y: open.y + open.row, row: 0 });
      if (open.y + Math.max(open.row, high) <= SIDE) return open;
    }
    this.#handOpen();
    this.#open = this.#newSheet(SIDE, SIDE);
    this.#pen ??= this.#penOf(SIDE, SIDE);
    this.#pen.clearRect(0, 0, SIDE, SIDE);
    return this.#open;
  }
  #stamped(drawn: Drawn, scale: number, part: Float64Array): number[] {
    const [left = 0, top = 0, right = 0, bottom = 0] = part;
    const [x, y] = [Math.max(left, drawn.x), Math.max(top, drawn.y)];
    const width = Math.min(right, drawn.x + drawn.width) - x;
    const height = Math.min(bottom, drawn.y + drawn.height) - y;
    if (width <= 0 || height <= 0) return [0];
    const dots = Math.min(scale, (this.#largest - 4 * EDGE) / Math.max(width, height));
    const [wide, high] = [Math.ceil(width * dots) + 1, Math.ceil(height * dots) + 1];
    const [needsWide, needsHigh] = [wide + 2 * EDGE, high + 2 * EDGE];
    const isOwn = needsWide > SIDE / 2 || needsHigh > SIDE / 2;
    const sheet = isOwn ? this.#newSheet(needsWide, needsHigh) : this.#room(needsWide, needsHigh);
    const pen = isOwn && sheet !== undefined ? this.#penOf(needsWide, needsHigh) : this.#pen;
    if (sheet === undefined || pen === undefined) return [];
    const [toX, toY] = [sheet.x + EDGE, sheet.y + EDGE];
    pen.save();
    pen.beginPath();
    pen.rect(toX, toY, wide, high);
    pen.clip();
    pen.setTransform(dots, 0, 0, dots, toX - x * dots, toY - y * dots);
    drawn.draw(pen);
    pen.restore();
    if (drawn.tone !== undefined) {
      const dotted = pen.getImageData(toX, toY, wide, high);
      toned(dotted.data, drawn.tone);
      pen.putImageData(dotted, toX, toY);
    }
    if (isOwn) {
      this.#send(sheet, pen, 0, needsHigh);
      pen.canvas.width = 0;
    } else {
      sheet.x += needsWide;
      sheet.row = Math.max(sheet.row, needsHigh);
      this.#from = Math.min(this.#from, sheet.y);
      this.#to = Math.max(this.#to, sheet.y + sheet.row);
    }
    return [this.#sheets.indexOf(sheet), toX, toY, toX + wide, toY + high, x, y, dots];
  }

  #text(stamped: Extract<Stamped, { kind: 'text' }>): Drawn | undefined {
    if (stamped.style !== undefined) return this.#styled(stamped);
    const { x, y, anchor, pieces } = stamped;
    const pen = this.#ruler;
    let [width, base, above, below] = [0, 0, 0, 0];
    const laid = pieces.map((piece) => {
      const set = (to: CanvasRenderingContext2D): void => {
        to.font = fontOf(piece);
        to.letterSpacing = `${piece.look['letter-spacing']}px`;
        to.textRendering = 'geometricPrecision';
      };
      set(pen);
      const text = piece.text.replaceAll(/[\n\r\t]/gu, ' ');
      const size = realOf(piece.look['font-size']);
      const measured = pen.measureText(text);
      const at = { left: width, base: (base += piece.drop), width: measured.width };
      width += measured.width;
      above = Math.max(above, measured.actualBoundingBoxAscent - base, size - base);
      below = Math.max(below, measured.actualBoundingBoxDescent + base, size * 0.3 + base);
      return Object.assign(at, { set, text, size, piece });
    });
    const start =
      x -
      { start: 0, middle: width / 2, end: width }[
        anchor === 'middle' || anchor === 'end' ? anchor : 'start'
      ];
    // A slanted letter leans out of its place
    const beside = Math.max(...laid.map(({ size }) => size)) * 0.4;
    return {
      x: start - beside,
      y: y - above - 1,
      width: width + 2 * beside,
      height: above + below + 2,
      draw: (to) => {
        laid.forEach(({ left, base: down, width: wide, set, text, size, piece }) => {
          const { look, lines = '' } = piece;
          const color = this.shade(look.fill);
          if (!isSeen(color)) return;
          set(to);
          to.fillStyle = color;
          to.globalAlpha = realOf(look['fill-opacity'], 1);
          to.fillText(text, start + left, y + down);
          Object.entries(LINES).forEach(([name, at]) => {
            if (!lines.includes(name)) return;
            to.fillRect(start + left, y + down + (at - THICK / 2) * size, wide, THICK * size);
          });
        });
      },
    };
  }
  /** A canvas knows nothing of the forms of a font, but a picture with a text in it does. */
  #styled(stamped: Extract<Stamped, { kind: 'text' }>): Drawn | undefined {
    const { href, box } = letteredPicture(stamped, this.shade, this.#page);
    return this.#image({ kind: 'image', href, fit: 'none', box, tone: undefined });
  }
  #image({ href, fit, box, tone }: Extract<Stamped, { kind: 'image' }>): Drawn | undefined {
    const picture = this.#pictures.get(href) ?? this.#asked(href);
    if (!picture.complete || picture.naturalWidth === 0) return undefined;
    const [x, y, width, height] = box;
    const at = placed(box, fit, picture);
    return {
      x,
      y,
      width,
      height,
      tone,
      draw(pen) {
        pen.beginPath();
        pen.rect(x, y, width, height);
        pen.clip();
        pen.imageSmoothingQuality = 'high';
        pen.drawImage(picture, ...at);
      },
    };
  }
  #asked(href: string): HTMLImageElement {
    const picture = this.#page.createElement('img');
    this.#pictures.set(href, picture);
    picture.addEventListener('load', () => {
      this.#onPicture();
    });
    picture.src = href;
    return picture;
  }
}
