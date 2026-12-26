/** The drawing in an HTML file: one of ours, or one that diagrams.net exported. */
import { DiagramError } from './error';
import { parseXml } from './xml';

export const isHtml = (text: string): boolean =>
  /^\s*(?:<!--[\s\S]*?-->\s*)*<(?:!doctype\s+html|html|div)\b/iu.test(text);

/** What a value between quotes says, whose signs are written as in XML. */
const valueIn = (written: string): string => parseXml(`<a v="${written}"/>`).attrs['v'] ?? '';

const xmlIn = (json: string): string | undefined => {
  let told: unknown;
  try {
    told = JSON.parse(json);
  } catch {
    return undefined;
  }
  return typeof told === 'object' && told !== null && 'xml' in told && typeof told.xml === 'string'
    ? told.xml
    : undefined;
};

/** The text of its `.drawio` file. Nothing of the HTML is run or shown. */
export function drawingInHtml(text: string): string {
  const theirs = /\sdata-mxgraph="(?<value>[^"<]*)"/u.exec(text)?.groups?.['value'];
  if (theirs !== undefined) {
    const xml = xmlIn(valueIn(theirs));
    if (xml !== undefined) return xml;
  }
  const own = /<svg\b[^<>]*?\scontent="(?<value>[^"<]*)"/u.exec(text)?.groups?.['value'];
  if (own === undefined) throw new DiagramError('a page without a drawing in it');
  return valueIn(own);
}
