/** The lines under letters and through them, as the browser draws them in an SVG. */

/** Where they are, and how thick, in parts of the size of the letters. */
const PLACES = { underline: 0.1, 'line-through': -0.31 };
const THICK = 0.07;
/** So many waves there are in as much room as the letters are large. */
const WAVES = 1.5;

type Place = { readonly x: number; readonly base: number; readonly width: number };

function wave(pen: CanvasRenderingContext2D, { x, base, width }: Place, size: number): void {
  const half = size / WAVES / 2;
  pen.save();
  pen.beginPath();
  pen.rect(x, base - size, width, 2 * size);
  pen.clip();
  pen.beginPath();
  pen.moveTo(x, base);
  Array.from({ length: Math.ceil(width / half) }, (_, i) => i).forEach((i) => {
    const up = i % 2 === 0 ? -1 : 1;
    pen.quadraticCurveTo(
      x + (i + 0.5) * half,
      base + up * THICK * 2.5 * size,
      x + (i + 1) * half,
      base,
    );
  });
  pen.stroke();
  pen.restore();
}

/** `lines` is a `text-decoration`, like “underline line-through wavy”. The color is that of the letters. */
export function drawLines(
  pen: CanvasRenderingContext2D,
  lines: string,
  { x, base, width }: Place,
  size: number,
): void {
  const thick = THICK * size;
  const said = lines.split(' ');
  pen.strokeStyle = pen.fillStyle;
  pen.lineWidth = thick;
  Object.entries(PLACES).forEach(([name, at]) => {
    if (!said.includes(name)) return;
    const middle = base + at * size;
    if (said.includes('wavy')) {
      // Browsers put it a little lower, so that it stays clear of the letters
      wave(pen, { x, base: middle + thick, width }, size);
      return;
    }
    if (said.includes('dotted')) pen.setLineDash([thick, thick]);
    if (said.includes('dashed')) pen.setLineDash([3 * thick, 2 * thick]);
    const all = said.includes('double') ? [middle, middle + 2 * thick] : [middle];
    all.forEach((y) => {
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + width, y);
      pen.stroke();
    });
    pen.setLineDash([]);
  });
}
