/** Pictures in frames, for the diagram editor: one view of some hills, whole, filling its frame, cut, and in a circle. */
import { readDrawio, type Diagram } from 'meguri/preact';

const HILLS = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320"><rect width="480" height="320" fill="#cfe8f7"/><circle cx="350" cy="90" r="36" fill="#ffd166"/><path d="M0 220Q120 120 240 210T480 180V320H0Z" fill="#7fb685"/><path d="M0 270Q140 190 280 260T480 240V320H0Z" fill="#3f7d58"/><path d="M96 250V206L126 184L156 206V250Z" fill="#fff7ea"/><path d="M88 210L126 180L164 210Z" fill="#c8553d"/></svg>`;
// Without `;base64`, which would end the word in the style of a cell
export const PICTURE = `data:image/svg+xml,${btoa(HILLS)}`;
const CELLS = [
  ['whole', 'Whole', '', 'x="40" y="60" width="200" height="200"'],
  ['cover', 'Fills the frame', 'meguriFit=cover;', 'x="280" y="60" width="200" height="200"'],
  ['cut', 'Cut', 'clipPath=inset(45% 60% 15% 10%);', 'x="520" y="60" width="225" height="200"'],
  [
    'round',
    'Round',
    'meguriFit=cover;rounded=1;absoluteArcSize=1;arcSize=200;imageBorder=#ffffff;strokeWidth=6;shadow=1;shadowOffsetX=0;shadowOffsetY=4;shadowBlur=14;',
    'x="785" y="60" width="200" height="200"',
  ],
] as const;

export const hills: Diagram = await readDrawio(
  `<mxfile><diagram id="h" name="Hills"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${CELLS.map(
    ([id, text, style, place]) =>
      `<mxCell id="${id}" value="${text}" style="shape=image;html=1;verticalLabelPosition=bottom;verticalAlign=top;${style}image=${PICTURE};" vertex="1" parent="1"><mxGeometry ${place} as="geometry"/></mxCell>`,
  ).join('')}</root></mxGraphModel></diagram></mxfile>`,
);
