/**
 * HTML from anywhere, made ready to be drawn once: without what runs, moves away from the page or loads something. It is
 * the first of three walls. The frame it is laid out in runs no scripts and loads nothing (`htmlPicture.ts`), and what
 * stays in the drawing is a picture made of dots.
 */

/** What was in the HTML and is not in the picture. */
export type LeftOut = 'scripts' | 'pictures' | 'styles' | 'frames' | 'rest';
export type CleanHtml = {
  /** The whole page, to be laid out. */
  readonly page: string;
  /** What the picture was made of, as it is kept. */
  readonly source: string;
  /** Whether it was a page with a `<body>`, and not a part of one. */
  readonly isPage: boolean;
  readonly left: readonly LeftOut[];
};

const GONE =
  'script,noscript,template,meta,base,link,title,iframe,frame,frameset,object,embed,applet,portal,audio,video,param';
/** Only these addresses are used, and only those of pictures in the HTML itself. */
const isOwnPicture = (address: string): boolean => /^\s*data:image\//iu.test(address);
const PLACES: ReadonlySet<string> = new Set([
  'src',
  'srcset',
  'href',
  'xlink:href',
  'action',
  'formaction',
  'background',
  'poster',
  'ping',
  'srcdoc',
]);
/** In the place of a picture that is not loaded, so that the others stay where they were. */
const MISSING =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="160" height="90"%3E%3Crect width="100%25" height="100%25" fill="%23ddd"/%3E%3C/svg%3E';
/** An address in a style that leads out of the HTML. */
const OUTSIDE = /@import|url\(\s*["']?(?!["']?\s*(?:data:|#))/iu;
/** XML knows fewer names than HTML, and the picture is made of XML. */
const XML_NAME = /^[a-z_][\w.-]*$/iu;
// oxlint-disable-next-line no-control-regex -- XML has no place for these
const NO_XML = /[\0-\u{8}\u{B}\u{C}\u{E}-\u{1F}\u{FFFE}\u{FFFF}]/gu;

/** The height of the window that a part of it is as high as, which would else grow with the picture. */
export const WINDOW_HEIGHT = 768;
const settled = (css: string): string =>
  css.replaceAll(
    /(?<![\w#.-])(?<much>-?(?:\d+\.?\d*|\.\d+))[dls]?vh\b/giu,
    (_, much: string) => `${String((Number(much) * WINDOW_HEIGHT) / 100)}px`,
  );

function isKept({ namespaceURI, value }: Attr, name: string): boolean {
  if (PLACES.has(name))
    // In an SVG, `#name` is something of its own. Elsewhere a link shows nothing of where it leads
    return isOwnPicture(value) || (name.endsWith('href') && value.startsWith('#'));
  return (
    !name.startsWith('on') &&
    !['autofocus', 'nonce', 'xmlns'].includes(name) &&
    // Those with a namespace, such as `xml:space` in an SVG, are written with it
    (namespaceURI !== null || XML_NAME.test(name))
  );
}

/** A page of its own for the HTML. `width`: how wide it was asked to be, or as wide as it needs. */
export function cleanHtml(html: string, width: number | undefined): CleanHtml {
  const isPage = /<(?:!doctype|html|body|head)\b/iu.test(html);
  const page = new DOMParser().parseFromString(html.replaceAll(NO_XML, ''), 'text/html');
  const left = new Set<LeftOut>();
  const told = (what: LeftOut): void => {
    left.add(what);
  };
  page.querySelectorAll(GONE).forEach((element) => {
    if (element.matches('script')) told('scripts');
    else if (element.matches('link[rel~="stylesheet" i]')) told('styles');
    else if (element.matches('iframe,frame,object,embed,applet,portal')) told('frames');
    else if (element.matches('audio,video')) told('rest');
    element.remove();
  });
  page.querySelectorAll('*').forEach((element) => {
    if (element.matches('img,input[type="image" i],image')) {
      const at = ['src', 'href', 'xlink:href'].find((name) => element.hasAttribute(name));
      const isOwn = isOwnPicture(element.getAttribute(at ?? '') ?? '');
      if (!isOwn && (at !== undefined || element.hasAttribute('srcset'))) {
        told('pictures');
        if (element.localName === 'img') element.setAttribute('src', MISSING);
      }
    }
    if (OUTSIDE.test(element.getAttribute('style') ?? '')) told('pictures');
    if (element.localName === 'style' && OUTSIDE.test(element.textContent)) told('styles');
    [...element.attributes].forEach((attribute) => {
      const { name } = attribute;
      const plain = name.toLowerCase();
      if (plain.startsWith('on')) told('scripts');
      if (!isKept(attribute, plain)) element.removeAttribute(name);
    });
  });
  // Such as `<o:p>`, which Word writes
  [...page.querySelectorAll('*')]
    .filter(({ localName }) => !XML_NAME.test(localName))
    .forEach((element) => {
      const plain = page.createElement('span');
      plain.append(...element.childNodes);
      element.replaceWith(plain);
    });
  const source = isPage
    ? page.documentElement.outerHTML
    : page.head.innerHTML + page.body.innerHTML;

  page.querySelectorAll('style').forEach((style) => {
    style.textContent = settled(style.textContent);
  });
  page.querySelectorAll('[style]').forEach((element) => {
    element.setAttribute('style', settled(element.getAttribute('style') ?? ''));
  });
  const first = page.createElement('meta');
  first.httpEquiv = 'Content-Security-Policy';
  first.content = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:";
  const own = page.createElement('style');
  // A part of a page has no room around it, and is as wide as it needs
  if (!isPage)
    own.textContent = `body{margin:0;${width === undefined ? 'width:fit-content;' : ''}display:flow-root}`;
  page.head.prepend(first, own);
  return {
    page: `<!doctype html>${page.documentElement.outerHTML}`,
    source,
    isPage,
    left: [...left],
  };
}
