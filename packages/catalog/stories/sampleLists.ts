/** A card with a list of steps, points below one of them, and a text that becomes a list. */
import { readDrawio, type Diagram } from 'meguri/preact';

const WRAP = 'rounded=1;absoluteArcSize=1;arcSize=16;whiteSpace=wrap;html=1;align=left;';
const PLACE = 'verticalAlign=top;spacing=14;fontSize=14;lineHeight=1.5;';
const escaped = (html: string): string => html.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const card = (id: string, html: string, color: string, x: number): string =>
  `<mxCell id="${id}" value="${escaped(html)}" style="${WRAP}${PLACE}${color}" vertex="1" parent="1"><mxGeometry x="${String(x)}" y="40" width="250" height="260" as="geometry"/></mxCell>`;

export const steps: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Tea"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    card(
      'steps',
      '<b>Make tea</b><ol><li>Boil the water, and let it stand for a while</li><li>Take a pot<ul><li>warm</li><li>with a lid</li></ul></li><li>Wait three minutes</li></ol>',
      'fillColor=#dcefe0;strokeColor=none;',
      40,
    ),
    card('need', 'Green tea<br>Water<br>A pot', 'fillColor=#fbe3b5;strokeColor=none;', 320),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
