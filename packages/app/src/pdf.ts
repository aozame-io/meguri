/**
 * Reads PDFs with PDF.js, which is loaded with the first one. It only draws them: what a PDF brings to be run is not run, as the
 * part of PDF.js that does so (`pdf.sandbox`) is not in the app.
 */
import {
  getDocument,
  GlobalWorkerOptions,
  TextLayer,
  type PDFDocumentProxy,
  type PDFPageProxy,
} from 'pdfjs-dist/legacy/build/pdf.mjs';
// oxlint-disable-next-line import/default -- Bun gives the place of the file
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs' with { type: 'file' };

export type Pdf = PDFDocumentProxy;

/** An iPhone draws nothing into a canvas that is larger. */
const DOTS = 16_000_000;

/** What build.ts puts beside the app: letters that a PDF names without bringing them, and what reads some pictures. */
const beside = (name: string): string => new URL(`pdf/${name}/`, document.baseURI).href;

export type OpenPdf = { readonly pdf: Promise<Pdf>; readonly close: () => void };
export function openPdf(file: File): OpenPdf {
  GlobalWorkerOptions.workerSrc = new URL(worker, document.baseURI).href;
  const read = async () =>
    getDocument({
      data: await file.arrayBuffer(),
      cMapUrl: beside('cmaps'),
      standardFontDataUrl: beside('standard_fonts'),
      wasmUrl: beside('wasm'),
      iccUrl: beside('iccs'),
    });
  const task = read();
  const opening = async (): Promise<Pdf> => {
    const { promise } = await task;
    return promise;
  };
  const close = async (): Promise<void> => {
    try {
      const one = await task;
      await one.destroy();
    } catch {
      // It was never open
    }
  };
  return { pdf: opening(), close: () => void close() };
}

export const isLocked = (error: unknown): boolean =>
  error instanceof Error && error.name === 'PasswordException';

/** The height of a page for each of its width. */
export function ratioOf(page: PDFPageProxy): number {
  const { width, height } = page.getViewport({ scale: 1 });
  return height / width;
}

/** Draws the page as wide as asked, and lays its text over it, so that it can be selected and read aloud. Gives back what stops that. */
export function drawPage(
  page: PDFPageProxy,
  width: number,
  canvas: HTMLCanvasElement,
  text: HTMLElement,
): () => void {
  const scale = width / page.getViewport({ scale: 1 }).width;
  const shown = page.getViewport({ scale });
  const sharp = Math.min(devicePixelRatio, Math.sqrt(DOTS / (shown.width * shown.height)));
  const viewport = page.getViewport({ scale: scale * sharp });
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const drawing = page.render({ canvas, viewport });
  text.replaceChildren();
  text.style.setProperty('--total-scale-factor', String(scale));
  const layer = new TextLayer({
    textContentSource: page.streamTextContent(),
    container: text,
    viewport: shown,
  });
  // Both fail when they are stopped, and a page that is damaged stays white
  void Promise.allSettled([drawing.promise, layer.render()]);
  return () => {
    drawing.cancel();
    layer.cancel();
  };
}
