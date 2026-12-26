/** The theme of a PowerPoint file: the colors and fonts that its slides, layouts and charts go by. */
import type { XmlElement } from '../file/xml';
import { THEMES, type SlideTheme } from '../theme';
import { colorOf, x } from './parts';

/** The fonts for letters that most fonts do not have, by the script. */
const SCRIPTS = {
  Jpan: 'Yu Gothic',
  Hans: 'Microsoft YaHei',
  Hant: 'Microsoft JhengHei',
  Hang: 'Malgun Gothic',
};
const fontsOf = (name: 'a:majorFont' | 'a:minorFont', font: string): XmlElement =>
  x(
    name,
    {},
    x('a:latin', { typeface: font }),
    x('a:ea', { typeface: '' }),
    x('a:cs', { typeface: '' }),
    ...Object.entries(SCRIPTS).map(([script, typeface]) => x('a:font', { script, typeface })),
  );
const three = (one: () => XmlElement): XmlElement[] => [one(), one(), one()];
const own = x('a:schemeClr', { val: 'phClr' });

const color = (name: string, value: string): XmlElement => x(name, {}, colorOf(value));

export function themeFile(theme: SlideTheme = THEMES.plain): XmlElement {
  const { colors, fonts } = theme;
  return x(
    'a:theme',
    { 'xmlns:a': 'http://schemas.openxmlformats.org/drawingml/2006/main', name: 'meguri' },
    x(
      'a:themeElements',
      {},
      x(
        'a:clrScheme',
        { name: 'meguri' },
        color('a:dk1', colors.ink),
        color('a:lt1', colors.paper),
        color('a:dk2', colors.title),
        color('a:lt2', colors.paper),
        color('a:accent1', colors.accent1),
        color('a:accent2', colors.accent2),
        color('a:accent3', colors.accent3),
        color('a:accent4', colors.accent4),
        // The format has six
        color('a:accent5', colors.title),
        color('a:accent6', colors.ink),
        color('a:hlink', colors.accent1),
        color('a:folHlink', colors.accent4),
      ),
      x(
        'a:fontScheme',
        { name: 'meguri' },
        fontsOf('a:majorFont', fonts.title),
        fontsOf('a:minorFont', fonts.body),
      ),
      x(
        'a:fmtScheme',
        { name: 'meguri' },
        x('a:fillStyleLst', {}, ...three(() => x('a:solidFill', {}, own))),
        x('a:lnStyleLst', {}, ...three(() => x('a:ln', { w: 9525 }, x('a:solidFill', {}, own)))),
        x('a:effectStyleLst', {}, ...three(() => x('a:effectStyle', {}, x('a:effectLst')))),
        x('a:bgFillStyleLst', {}, ...three(() => x('a:solidFill', {}, own))),
      ),
    ),
  );
}
