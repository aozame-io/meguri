/** An SVG file as the dots of a canvas, which only a browser has. */

/** The largest canvas that this browser draws on, at the scale or below it. A larger one stays empty, without an error. */
function canvasFor(
  page: Document,
  width: number,
  height: number,
  scale: number,
): CanvasRenderingContext2D {
  const canvas = page.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width * scale));
  canvas.height = Math.max(1, Math.ceil(height * scale));
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('this browser draws no pictures');
  context.fillRect(0, 0, 1, 1);
  const isDrawn = context.getImageData(0, 0, 1, 1).data[3] === 255;
  context.clearRect(0, 0, 1, 1);
  if (isDrawn || scale < 0.01) return context;
  canvas.width = 0;
  return canvasFor(page, width, height, scale / 1.5);
}

/**
 * Firefox draws an SVG file before the SVG pictures in it are there, and says nothing of them. Those that the page has
 * read already it has at once.
 */
function picturesIn(svg: string): Promise<readonly HTMLImageElement[]> {
  if (!svg.includes('data:image/svg')) return Promise.resolve([]);
  const { documentElement } = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const all = [...documentElement.querySelectorAll('image')].map((one) => one.getAttribute('href'));
  const inside = [...new Set(all)].filter((href) => href?.startsWith('data:image/svg') === true);
  const read = inside.map(async (href) => {
    const image = document.createElement('img');
    image.src = href ?? '';
    // One that cannot be read is not drawn, and the others are
    await image.decode().catch(() => undefined);
    return image;
  });
  return Promise.all(read);
}

/** Draws it with so many dots for each of its own, or fewer where it is too large. `on`: a canvas of one that was as large. */
export async function drawnOn(
  svg: string,
  scale: number,
  on?: CanvasRenderingContext2D,
): Promise<CanvasRenderingContext2D> {
  if (typeof document === 'undefined')
    throw new Error('this takes a browser; drawPng also takes a painter, see meguri/resvg');
  const image = document.createElement('img');
  const inside = await picturesIn(svg);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    image.src = url;
    await image.decode();
    const context = on ?? canvasFor(document, image.naturalWidth, image.naturalHeight, scale);
    const { canvas } = context;
    if (on !== undefined) context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return context;
  } finally {
    URL.revokeObjectURL(url);
    // Held until here, so that the browser forgets none of them
    inside.forEach((one) => {
      one.removeAttribute('src');
    });
  }
}

export type RasterType = 'image/png' | 'image/jpeg' | 'image/webp';
/** The canvas as a file. Where the browser does not know the kind, it would give a PNG instead: that is an error here. */
export const fileOf = (
  canvas: HTMLCanvasElement,
  type: RasterType,
  quality?: number,
): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob === null) reject(new Error('the picture could not be made'));
        else if (type === 'image/png' || blob.type === type) resolve(blob);
        else reject(new Error(`this browser cannot make a picture of ${type}`));
      },
      type,
      quality,
    );
  });
