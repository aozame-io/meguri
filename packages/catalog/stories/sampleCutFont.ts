/** A sign as it comes with a link: its font has only the letters that were on it then. */
import { readDiagram, type Diagram } from 'meguri/preact';

const FAMILY = 'Tea Script';

export const cutFont: Diagram = await readDiagram(
  JSON.stringify({
    type: 'meguri',
    version: 1,
    fonts: [
      {
        id: 'tea',
        family: FAMILY,
        file: 'data:font/ttf;base64,AAEAAA==',
        letters: 'OPTADYENoptadyen',
      },
    ],
    pages: [
      {
        id: 'sign',
        name: 'Sign',
        things: [
          {
            id: 'open',
            text: 'Open today: matcha',
            box: [60, 60, 300, 110],
            textLook: { family: FAMILY, size: 28 },
          },
        ],
      },
    ],
  }),
);
