/** A server whose parts come up with a press on it, for the diagram editor. */
import { readDrawio } from 'meguri/preact';

const LINK = 'data:action/json,{"actions":[{"toggle":{"tags":["parts"]}}]}'.replaceAll(
  '"',
  '&quot;',
);
const box = (id: string, about: string, look: string, x: number, y: number): string =>
  `<object id="${id}" label="${id}" ${about}><mxCell style="rounded=1;whiteSpace=wrap;html=1;${look}" vertex="1" parent="1"${about.startsWith('tags') ? ' visible="0"' : ''}><mxGeometry x="${String(x)}" y="${String(y)}" width="140" height="60" as="geometry"/></mxCell></object>`;
const wire = (from: string, to: string): string =>
  `<mxCell id="${from}-${to}" style="edgeStyle=orthogonalEdgeStyle;html=1;exitX=1;exitY=0.5;entryX=0;entryY=0.5;" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;

const PARTS = ['Sign-in', 'Prices', 'Search'];
export const unfolding = await readDrawio(
  `<mxfile><diagram id="u" name="Shop"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    box('Browser', '', '', 40, 140),
    box('Server', `link="${LINK}" tooltip="Shows its parts"`, 'fillColor=#E7DDFF;', 260, 140),
    wire('Browser', 'Server'),
    ...PARTS.flatMap((part, i) => [
      box(part, 'tags="parts"', 'fillColor=#D9F0DD;', 480, 40 + i * 100),
      wire('Server', part),
    ]),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);

const STEPS = JSON.stringify({
  actions: [
    { opacity: { cells: ['*'], excludeCells: ['Start'], value: 0.3 } },
    ...['Pay', 'Pack', 'Send'].flatMap((id) => [
      { opacity: { cells: [id], value: 1, delay: 400 } },
      { highlight: { cells: [id], color: '#7a5af5', duration: 700 }, immediate: true },
      { wait: 500 },
    ]),
    { opacity: { cells: ['*'], value: 1 } },
  ],
}).replaceAll('"', '&quot;');
/** What goes on with an order, which a press on the first shape goes through. */
export const guided = await readDrawio(
  `<mxfile><diagram id="g" name="Order"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    box(
      'Start',
      `link="data:action/json,${STEPS}" tooltip="Press to go through it"`,
      'fillColor=#E7DDFF;',
      40,
      140,
    ),
    box('Pay', '', '', 240, 140),
    box('Pack', '', '', 440, 140),
    box('Send', '', '', 640, 140),
    wire('Start', 'Pay'),
    wire('Pay', 'Pack'),
    wire('Pack', 'Send'),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
