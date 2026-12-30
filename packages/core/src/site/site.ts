/**
 * The screens of a page as a page of the web: HTML, CSS and JavaScript as somebody would write them, to go on from there.
 * Stacks are flexible boxes and grids, the named colors are variables, and what leads on is a button.
 */
import type { ThingId } from '../brands';
import { svgText } from '../canvas/marks';
import type { Formulas } from '../draw/formulas';
import { sceneOf, type Scene } from '../draw/scene';
import { withStandIns, type ScreenPictures } from '../draw/standIns';
import { lettersHere, measureOn, withFormulas, type Measure } from '../draw/text';
import { fontFace, fontsIn } from '../fontFile';
import type { Diagram, Page, Shape } from '../model';
import { nameOf } from '../play/moves';
import { hasTurns } from '../play/turning';
import { createViews } from '../play/views';
import { NO_STYLES } from '../style';
import { builder } from './building';
import { writeElement, type Element } from './elements';
import { happeningsOf, isChoice } from './events';
import { gathered, inButtons } from './gathering';
import { looks, withFallback } from './look';
import { memoryOf } from './memory';
import { pictures, type SitePicture } from './pictures';
import { scriptOf } from './script';
import { livingOn, withVariants, type Variants } from './variants';
import { pressedIn, wiringOf } from './wiring';
import { hasWords } from './words';

export type SiteOptions = {
  /** Which page, from 0. Left out, the first. */
  readonly page?: number | undefined;
  /** What the tab of the browser says. Left out, the name of the page. */
  readonly title?: string | undefined;
  /** The language of the texts, such as `ja`. */
  readonly lang?: string | undefined;
  /** How wide a text is, as with `drawSvg`. */
  readonly measure?: Measure | undefined;
  /** What draws the formulas in the texts, as with `drawSvg`. */
  readonly formulas?: Formulas | undefined;
  /** Pictures of the real screens, as with `drawSvg`. */
  readonly screens?: ScreenPictures | undefined;
};
export type Site = {
  /** `index.html`, which asks for the others. */
  readonly html: string;
  /** `style.css`. */
  readonly css: string;
  /** `script.js`. */
  readonly js: string;
  readonly pictures: readonly SitePicture[];
  readonly fonts: readonly SiteFont[];
};
/** A font of the drawing, by the name of its file. */
type SiteFont = { readonly name: string; readonly file: string };

const commonFont = (shapes: readonly Shape[]): string => {
  const counts = new Map<string, number>();
  shapes.filter(hasWords).forEach(({ textLook: { family } }) => {
    counts.set(family, (counts.get(family) ?? 0) + 1);
  });
  return [...counts].toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? 'Helvetica';
};
const NO_VARIANTS: Variants = new Map();
/** Nothing for a page that has no screens. */
export function buildSite(diagram: Diagram, options: SiteOptions = {}): Site | undefined {
  const asked = diagram.pages[options.page ?? 0];
  if (asked === undefined) throw new RangeError('the drawing has no such page');
  const { styles = NO_STYLES } = diagram;
  const plain = memoryOf(withStandIns(asked, options.screens), styles).page;
  const letters = options.measure ?? lettersHere();
  const measure = measureOn(plain, withFormulas(letters, options.formulas ?? letters.formulas));
  const screensOn = (at: Page, living: readonly ThingId[]) => {
    const { prototype } = createViews(measure, undefined).viewOf({ page: at, styles, living });
    const scene: Scene = sceneOf(at, { measure, live: false });
    return { page: at, scene, prototype, all: gathered(scene, prototype) };
  };
  const living = livingOn(diagram, plain);
  const seen = screensOn(plain, living);
  if (seen.all === undefined) return undefined;
  const { screens: known } = seen.all;
  const varied =
    living.length === 0 && !hasTurns(diagram, plain)
      ? { page: plain, variants: NO_VARIANTS }
      : withVariants(plain, { diagram, prototype: seen.prototype, screens: known, measure });
  const { variants } = varied;
  const { page, scene, prototype, all } =
    variants.size === 0 ? seen : screensOn(varied.page, [...variants.keys()]);
  if (all === undefined) return undefined;
  const memory = memoryOf(page, styles);
  const happenings = happeningsOf({ scene, prototype, styles, memory, variants });
  const found = inButtons(all, pressedIn(happenings, all.screens), variants);
  const { screens, first, family } = found;
  const shapes = [...family.byId.values()].flatMap((thing) =>
    thing.kind === 'shape' ? thing : [],
  );
  const font = withFallback(commonFont(shapes));
  const look = looks({ family, styles, font, nameOf: memory.nameOf });
  const files = pictures(page, measure);

  const wiring = wiringOf({ scene, prototype, happenings, found });
  const { names } = wiring;
  const build = builder({ scene, measure, found, look, files, wiring, memory, variants });
  const sections = screens.flatMap((id): Element[] => {
    const shape = family.byId.get(id);
    if (shape?.kind !== 'shape') return [];
    const title = nameOf(scene, id) || (names.get(id) ?? '');
    look.title(title);
    const [made] = build(shape);
    const own = names.get(id);
    if (made === undefined || own === undefined) return [];
    return [
      {
        ...made,
        tag: 'section',
        attrs: {
          id: own,
          class: 'screen',
          'aria-label': title,
          tabindex: '-1',
          hidden: id === first ? undefined : true,
        },
      },
    ];
  });
  const title = options.title ?? page.name;
  const lang = options.lang?.replaceAll(/[^\w-]/gu, '');
  const head = [
    '<!doctype html>',
    lang === undefined ? '<html>' : `<html lang="${lang}">`,
    '  <head>',
    '    <meta charset="utf-8">',
    '    <meta name="viewport" content="width=device-width">',
    `    ${writeElement({ tag: 'title', attrs: {}, words: svgText(title) }, 0)}`,
    '    <link rel="stylesheet" href="style.css">',
    '    <script src="script.js" defer></script>',
    '  </head>',
    '  <body>',
  ];
  const main = writeElement({ tag: 'main', attrs: { id: 'app' }, children: sections }, 2);
  if (wiring.wired.some(({ doing }) => isChoice(doing))) look.use('ways');
  const sheet = look.text();
  const fonts = fontsIn(`${main}${sheet}`, diagram.fonts).map((one, i) => ({
    name: `fonts/${String(i + 1)}.${/^data:font\/(?<kind>\w+)/u.exec(one.file)?.groups?.['kind'] ?? 'ttf'}`,
    file: one.file,
    of: one,
  }));
  return {
    html: [...head, main, '  </body>', '</html>', ''].join('\n'),
    css: [...fonts.map(({ of, name }) => fontFace(of, name)), sheet].join('\n'),
    js: scriptOf({
      first: names.get(first) ?? '',
      screens: screens.map((id) => ({ name: names.get(id) ?? '', title: nameOf(scene, id) })),
      wired: wiring.wired,
      memory,
      nameOf: (id) => names.get(id),
    }),
    pictures: files.files(),
    fonts: fonts.map(({ name, file }) => ({ name, file })),
  };
}
