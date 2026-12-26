/** Pictures of the window, as a person sees it. To take one does not paint anything again. */
export const pictureOf = (view: Bun.WebView): Promise<string> =>
  view.screenshot({ format: 'png', encoding: 'base64' });

/** In the page: the dots of a picture. */
const DOTS = `async (picture) => {
  const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + picture)).blob());
  const pen = new OffscreenCanvas(image.width, image.height).getContext('2d');
  pen.drawImage(image, 0, 0);
  return pen.getImageData(0, 0, image.width, image.height);
}`;

/** Red, green, blue and how much it covers, at a place in the window. */
export async function colorOn(view: Bun.WebView, x: number, y: number): Promise<string> {
  const picture = await pictureOf(view);
  return view.evaluate<string>(`(async () => {
    const { data, width } = await (${DOTS})('${picture}');
    const [left, top] = [${String(x)}, ${String(y)}].map((at) => Math.round(at * devicePixelRatio));
    return [...data.slice((top * width + left) * 4).slice(0, 4)].join(' ');
  })()`);
}
/** How far apart the colors of two pictures are where they are farthest apart, from 0 to 255. */
export const farthest = (view: Bun.WebView, one: string, other: string): Promise<number> =>
  view.evaluate<number>(`(async () => {
    const [a, b] = await Promise.all(${JSON.stringify([one, other])}.map(${DOTS}));
    return a.data.reduce((most, value, i) => Math.max(most, Math.abs(value - b.data[i])), 0);
  })()`);
