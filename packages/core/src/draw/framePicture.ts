/**
 * A picture of what a frame shows. A browser has no way to take one, but it draws a page that is written into an SVG file:
 * the elements as they are now, with the styles of the frame. Fonts and pictures from other files are not in it.
 */

const SHARP = 2;
/** An SVG file loads nothing and runs nothing. What has come in by moving would be where it began. */
const STILL = '*,*::before,*::after{animation:none!important;transition:none!important}';
const LEFT_OUT = 'script,noscript,style,link,iframe,object,embed';

/** A picture that the page has, as it can be written into a file. `undefined` when it is from a site that does not allow it. */
function written(picture: HTMLImageElement | HTMLCanvasElement): string | undefined {
  if (picture.localName === 'canvas' && 'toDataURL' in picture) return picture.toDataURL();
  const canvas = picture.ownerDocument.createElement('canvas');
  const size = 'naturalWidth' in picture ? [picture.naturalWidth, picture.naturalHeight] : [0, 0];
  [canvas.width = 0, canvas.height = 0] = size;
  if (canvas.width === 0 || canvas.height === 0) return undefined;
  canvas.getContext('2d')?.drawImage(picture, 0, 0);
  return canvas.toDataURL();
}
const orNothing = <T>(make: () => T): T | undefined => {
  try {
    return make();
  } catch {
    return undefined;
  }
};

/** What is typed and chosen is in no attribute, so a copy does not have it. */
function keepState(from: Element, to: Element): void {
  if (from.localName === 'input' && 'value' in from && 'checked' in from) {
    to.setAttribute('value', String(from.value));
    to.toggleAttribute('checked', from.checked === true);
  } else if (from.localName === 'textarea' && 'value' in from) to.textContent = String(from.value);
  else if (from.localName === 'option' && 'selected' in from)
    to.toggleAttribute('selected', from.selected === true);
  else if (from.localName === 'img' || from.localName === 'canvas') {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it is of another window, so `instanceof` does not know it
    const src = orNothing(() => written(from as HTMLImageElement | HTMLCanvasElement));
    const image = to.ownerDocument.createElement('img');
    [...to.attributes].forEach(({ name, value }) => {
      if (!['src', 'srcset', 'sizes', 'loading'].includes(name)) image.setAttribute(name, value);
    });
    const { width, height } = from.getBoundingClientRect();
    image.setAttribute('width', String(width));
    image.setAttribute('height', String(height));
    image.src = src ?? 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>';
    to.replaceWith(image);
  }
}

function pageText(page: Document): string {
  const live = page.documentElement;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a copy is of the same kind
  const copy = live.cloneNode(true) as HTMLElement;
  const copies = [...copy.querySelectorAll('*')];
  [...live.querySelectorAll('*')].forEach((from, i) => {
    const to = copies[i];
    if (to !== undefined) keepState(from, to);
  });
  copy.querySelectorAll(LEFT_OUT).forEach((element) => {
    element.remove();
  });
  const style = page.createElement('style');
  const rules = [...page.styleSheets, ...page.adoptedStyleSheets].flatMap(
    (sheet) => orNothing(() => Array.from(sheet.cssRules, (rule) => rule.cssText)) ?? [],
  );
  style.textContent = [...rules, STILL].join('\n');
  // A page may say that everything is shown
  style.style.setProperty('display', 'none', 'important');
  copy.append(style);
  return new XMLSerializer().serializeToString(copy);
}

/** One that is still loading, too: the name of the part says more than a white box. */
const isEmpty = ({ body }: Document): boolean =>
  // oxlint-disable-next-line unicorn/prefer-dom-node-text-content -- the text of a script or a style is none that is seen
  body.innerText.trim() === '' && body.querySelector('img,svg,canvas,input,video') === null;

/**
 * As the `data:` address of a PNG file. `undefined` for a frame of another site or in a sandbox, whose page is out of
 * reach, and in a browser that gives no such picture away.
 */
export async function framePicture(frame: HTMLIFrameElement): Promise<string | undefined> {
  const { contentDocument: page, clientWidth: width, clientHeight: height } = frame;
  if (page === null || width === 0 || height === 0 || isEmpty(page)) return undefined;
  try {
    const size = `width="${String(width)}" height="${String(height)}"`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" ${size}><foreignObject ${size}>${pageText(page)}</foreignObject></svg>`;
    const image = frame.ownerDocument.createElement('img');
    // Not a `blob:` address: Chromium does not give a picture away that had one
    image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    await image.decode();
    const canvas = frame.ownerDocument.createElement('canvas');
    [canvas.width, canvas.height] = [width * SHARP, height * SHARP];
    const context = canvas.getContext('2d');
    if (context === null) return undefined;
    // What a frame has behind its page
    context.fillStyle = getComputedStyle(frame).backgroundColor;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL();
  } catch {
    return undefined;
  }
}
