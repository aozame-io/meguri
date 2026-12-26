/** Charts on a slide of a PowerPoint file. */
import type { XmlElement } from '../file/xml';
import { plain } from '../model';
import { asRuled, type Placed } from '../shapes/place';
import { chartFile } from './chartXml';
import { placeAt } from './forms';
import { named } from './leaves';
import { textBody } from './letters';
import { fillOf, lineOf, shadowOf } from './looks';
import { x } from './parts';
import { shotPicture } from './pictures';
import { hasFormulas, letteringOf } from './shapes';
import { linkOf, type Sheet } from './sheet';
import { workbookOf } from './workbook';

const URI = 'http://schemas.openxmlformats.org/drawingml/2006/chart';

/** The chart as one of PowerPoint, or a picture of one that is turned or drawn as if by hand, which it does not know. */
export async function chartParts(sheet: Sheet, known: Placed): Promise<XmlElement[]> {
  const { shape, box, rotation, said } = asRuled(known);
  const { chart, look, styled, textLook } = shape;
  if (chart === undefined) return [];
  const text = textLook.unseen === true ? [] : (said?.text ?? shape.text);
  const first = plain(text).split('\n', 1)[0]?.trim() ?? '';
  const called = {
    id: sheet.idOf(shape.id),
    name: shape.name ?? (first === '' ? 'Chart' : first),
    tells: said?.tooltip ?? shape.tooltip,
    link: linkOf(sheet, shape.link),
  };
  sheet.ties.set(shape.id, 'four');
  const isPlain = rotation === 0 && look.sketch === undefined && shape.image === undefined;
  // One without numbers is a chart that PowerPoint does not open
  const hasNumbers = chart.series.length > 0 && chart.rows.length > 0;
  if (!isPlain || !hasNumbers || look.opacity < 1 || hasFormulas(sheet, text)) {
    const shot = await sheet.shoot(shape);
    return shot === undefined ? [] : [shotPicture(sheet, shot, called)];
  }
  const { theme, scale } = sheet;
  const large = { ...textLook, size: textLook.size * scale };
  const sized = text.map((run) =>
    run.size === undefined ? run : { ...run, size: run.size * scale },
  );
  const title =
    plain(text).trim() === ''
      ? undefined
      : textBody(
          'a:txBody',
          { text: sized, look: large, inset: textLook.inset },
          letteringOf(sheet, shape),
        );
  const painted = { theme, styled };
  const edge = { ...look, strokeWidth: look.strokeWidth * scale };
  const file = chartFile(chart, {
    theme,
    letters: textLook,
    style: styled?.color,
    scale,
    title,
    paper: [fillOf(look, painted), lineOf(edge, painted), shadowOf(look)],
  });
  const name = sheet.charts.add(file, workbookOf(chart));
  const link = { 'xmlns:c': URI, 'r:id': sheet.relations.add('chart', `../charts/${name}`) };
  return [
    x(
      'p:graphicFrame',
      {},
      named('p:nvGraphicFramePr', called, x('p:cNvGraphicFramePr')),
      placeAt('p:xfrm', box),
      x('a:graphic', {}, x('a:graphicData', { uri: URI }, x('c:chart', link))),
    ),
  ];
}
