/** Parts of a screen as a sketch, that files ask for by name: `mxgraph.mockup.…`. Drawn by us, with what they usually show. */
import { box, inks, type Form, type Part } from './form';
import { MOCK_PARTS } from './mockParts';
import { pill, down, solid, paper, magnifier, person, bare } from './mockTools';
import { closed, ellipse, open } from './path';
import { disc } from './turns';

const head = (h: number): number => Math.min(30, h * 0.25);
const windowed = (w: number, h: number): Part[] => {
  const top = head(h);
  const r = Math.min(4, top / 5);
  return [
    ...inks(open([0, top], [w, top])),
    ...inks(...[1, 2, 3].map((i) => ellipse(w - i * 3.4 * r - r, top / 2 - r, 2 * r, 2 * r))),
  ];
};
const below = (w: number, h: number) => ({ x: 0, y: head(h), width: w, height: h - head(h) });

export const MOCK: Readonly<Record<string, Form>> = {
  'containers.marginRect': {
    outline: box,
    on: (w, h) => inks(closed([6, 6], [w - 6, 6], [w - 6, h - 6], [6, h - 6])),
  },
  'containers.window': { outline: box, on: windowed, inside: below },
  'containers.browserWindow': {
    outline: box,
    on(w, h) {
      const top = head(h);
      return [...windowed(w, h), ...paper(pill(w * 0.06, top * 0.25, w * 0.62, top * 0.5, 9))];
    },
    inside: below,
  },
  'containers.userMale': { outline: box, on: (w, h) => inks(...person(w, h)) },
  'containers.userFemale': { outline: box, on: (w, h) => inks(...person(w, h)) },
  'containers.videoPlayer': {
    outline: box,
    on(w, h) {
      const by = Math.min(w, h) / 7;
      const y = h - Math.min(24, h * 0.15);
      return [
        ...solid(closed([w / 2 - by, y / 2 - by], [w / 2 + by, y / 2], [w / 2 - by, y / 2 + by])),
        ...inks(open([0, y], [w, y]), open([w * 0.12, (y + h) / 2], [w * 0.88, (y + h) / 2])),
      ];
    },
  },
  'buttons.button': { outline: (w, h) => pill(0, 0, w, h, 8) },
  'buttons.multiButton': { outline: (w, h) => pill(0, 0, w, h, 8) },
  'buttons.onOffButton': {
    outline: (w, h) => pill(0, 0, w, h, h / 2),
    on: (w, h) => paper(ellipse(w - h, 0, h, h)),
  },
  'buttons.horButtonBar': {
    outline: (w, h) => pill(0, 0, w, h, 8),
    on: (w, h) => inks(...[1, 2].map((i) => open([(w * i) / 3, 0], [(w * i) / 3, h]))),
  },
  'buttons.verButtonBar': {
    outline: (w, h) => pill(0, 0, w, h, 8),
    on: (w, h) => inks(...[1, 2].map((i) => open([0, (h * i) / 3], [w, (h * i) / 3]))),
  },
  'forms.checkbox': {
    outline: (w, h) => pill(0, 0, w, h, 3),
    on: (w, h) => [
      {
        path: open([w * 0.2, h * 0.5], [w * 0.42, h * 0.75], [w * 0.8, h * 0.25]),
        as: 'ink',
        pen: { wide: 2 },
      },
    ],
  },
  'forms.rrect': { outline: (w, h) => pill(0, 0, w, h, 5) },
  'forms.radioButton': {
    outline: disc,
    on: (w, h) => solid(ellipse(w / 4, h / 4, w / 2, h / 2)),
  },
  'forms.comboBox': {
    outline: (w, h) => pill(0, 0, w, h, 4),
    on: (w, h) => [...inks(open([w - h, 0], [w - h, h])), ...solid(down(w - h / 2, h / 2, h / 5))],
    inside: (w, h) => ({ x: 0, y: 0, width: Math.max(0, w - h), height: h }),
  },
  'forms.spinner': {
    outline: (w, h) => pill(0, 0, w, h, 4),
    on(w, h) {
      const [x, by] = [w - h * 0.7, h / 7];
      return [
        ...inks(open([x, 0], [x, h]), open([x, h / 2], [w, h / 2])),
        ...solid(
          down((x + w) / 2, h * 0.75, by),
          closed(
            [(x + w) / 2 - by, h * 0.25 + by / 2],
            [(x + w) / 2 + by, h * 0.25 + by / 2],
            [(x + w) / 2, h * 0.25 - by / 2],
          ),
        ),
      ];
    },
  },
  'forms.searchBox': {
    outline: (w, h) => pill(0, 0, w, h, h / 2),
    on: (w, h) => inks(...magnifier(w - h * 0.65, h * 0.42, h * 0.18)),
  },
  'forms.horSlider': bare((w, h) => [
    ...inks(open([0, h / 2], [w, h / 2])),
    ...paper(ellipse(w * 0.6 - h / 4, h / 4, h / 2, h / 2)),
  ]),
  'forms.colorPicker': {
    outline: box,
    on: (w, h) => solid(down(w * 0.75, h * 0.8, Math.min(w, h) / 8)),
  },
  'forms.pwField': {
    outline: box,
    on: (w, h) =>
      solid(
        ...[0, 1, 2, 3, 4]
          .filter((i) => h * (0.6 + i * 0.35) < w)
          .map((i) => ellipse(h * (0.3 + i * 0.35), h * 0.4, h / 5, h / 5)),
      ),
  },
  ...MOCK_PARTS,
};
