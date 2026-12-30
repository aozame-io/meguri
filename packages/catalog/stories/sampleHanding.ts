/** A form that is ready, with a note and a distance for whoever builds it. */
import { readDrawio, type Diagram, ThingId, sure } from 'meguri/preact';

type Part = readonly [id: string, text: string, y: number, height: number, style: string];
const PARTS: readonly Part[] = [
  ['title', 'Sign in', 24, 32, 'text;fontSize=20;fontStyle=1;align=left;'],
  [
    'mail',
    'Mail address',
    80,
    40,
    'rounded=1;absoluteArcSize=1;arcSize=16;strokeColor=#9aa3b2;align=left;spacingLeft=12;',
  ],
  [
    'go',
    'Continue',
    144,
    40,
    `rounded=1;absoluteArcSize=1;arcSize=16;fillColor=#1f5fbf;strokeColor=none;fontColor=#ffffff;meguriHint=${encodeURIComponent('Wait here until the mail was checked.')};meguriHintShows=fill,corners;`,
  ],
];
const drawn = await readDrawio(
  `<mxfile><diagram id="p" name="Form"><mxGraphModel grid="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="form" value="" style="container=1;collapsible=0;rounded=1;absoluteArcSize=1;arcSize=24;strokeColor=#c4c9d1;html=1;meguriReady=1;" vertex="1" parent="1"><mxGeometry x="40" y="40" width="280" height="208" as="geometry"/></mxCell>${PARTS.map(
    ([id, text, y, height, style]) =>
      `<mxCell id="${id}" value="${text}" style="html=1;${style}" vertex="1" parent="form"><mxGeometry x="24" y="${String(y)}" width="232" height="${String(height)}" as="geometry"/></mxCell>`,
  ).join('')}</root></mxGraphModel></diagram></mxfile>`,
);
const [page] = drawn.pages;
if (page === undefined) throw new Error('no page');
export const handed: Diagram = {
  ...drawn,
  pages: [{ ...page, measures: [{ from: sure(ThingId, 'mail'), to: sure(ThingId, 'go') }] }],
};
