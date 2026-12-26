/** The paper of a page and what lies behind the drawing, in a file. */
import type { Box } from '../canvas/geometry';
import type { Size } from '../canvas/view';
import type { Page } from '../model';
import { soundPaper, type Backdrop } from '../sheet';
import { numberOf } from './find';
import { number, partsOf, string, type Read } from './values';
import type { XmlElement } from './xml';

type Attrs = XmlElement['attrs'];
/** Where diagrams.net says that the picture is another page. */
const PAGE = 'data:page/id,';

export const readPaper: Read<Size> = (value, at) => {
  const { need } = partsOf(value, at);
  return soundPaper({ width: need('width', number), height: need('height', number) });
};
const readBox: Read<Box> = (value, at) => {
  const { need } = partsOf(value, at);
  return {
    x: need('x', number),
    y: need('y', number),
    width: need('width', number),
    height: need('height', number),
  };
};
export const readBackdrop =
  (image: Read<string | undefined>): Read<Backdrop | undefined> =>
  (value, at) => {
    const { get, need } = partsOf(value, at);
    const page = get('page', string, undefined);
    if (page !== undefined) return { page };
    const found = need('image', image);
    return found === undefined ? undefined : { image: found, box: need('box', readBox) };
  };

/** The paper that is shown. That of a slide is the slide. */
export function paperIn({ attrs }: XmlElement, isSlide: boolean): Size | undefined {
  if (isSlide || attrs['page'] !== '1') return undefined;
  const scale = numberOf(attrs['pageScale'], 1);
  return soundPaper({
    width: numberOf(attrs['pageWidth'], 827) * scale,
    height: numberOf(attrs['pageHeight'], 1169) * scale,
  });
}

function parsed(text: string | undefined): Readonly<Record<string, unknown>> | undefined {
  if (text === undefined) return undefined;
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null ? { ...value } : undefined;
  } catch {
    return undefined;
  }
}
/** Only what the file has in it: a picture from elsewhere would tell its server who opens the drawing. */
export function backdropIn({ attrs }: XmlElement): Backdrop | undefined {
  const found = parsed(attrs['backgroundImage']);
  const src = found?.['src'];
  if (found === undefined || typeof src !== 'string') return undefined;
  if (src.startsWith(PAGE)) return { page: src.slice(PAGE.length) };
  if (!/^data:image\/[\w.+-]+[;,]/u.test(src)) return undefined;
  const [x = 0, y = 0, width = 0, height = 0] = ['x', 'y', 'width', 'height'].map((name) => {
    const side = found[name];
    return typeof side === 'number' || typeof side === 'string' ? numberOf(String(side), 0) : 0;
  });
  return width > 0 && height > 0 ? { image: src, box: { x, y, width, height } } : undefined;
}

const isSame = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
/** What of that is another now than in the file. */
export function sheetsAs(
  model: XmlElement,
  { paper, backdrop, slide }: Pick<Page, 'paper' | 'backdrop' | 'slide'>,
): Attrs | Record<string, string | undefined> {
  const isSlide = slide !== undefined;
  return {
    ...(isSlide || isSame(paperIn(model, isSlide), paper)
      ? {}
      : paper === undefined
        ? { page: '0' }
        : {
            page: '1',
            pageScale: '1',
            pageWidth: String(paper.width),
            pageHeight: String(paper.height),
          }),
    ...(isSame(backdropIn(model), backdrop)
      ? {}
      : {
          backgroundImage:
            backdrop === undefined
              ? undefined
              : JSON.stringify(
                  'page' in backdrop
                    ? { src: `${PAGE}${backdrop.page}` }
                    : { src: backdrop.image, ...backdrop.box },
                ),
        }),
  };
}
