/** Signs of value stream maps, and single ones of other kinds, that files ask for by name. Drawn by us. */
import { box, corners, inks, lengthOf, type Form, type Params } from './form';
import { closed, ellipse, jump, line, open } from './path';
import { around, spot } from './turns';
import { writtenForms } from './written';

const place = (params: Params, name: string, standard: number, most: number): number =>
  Math.max(0, Math.min(params[name] ?? standard, most));

const FORMS: Readonly<Record<string, Form>> = {
  push_arrow: {
    outline: corners(
      [0, 0.17],
      [0.75, 0.17],
      [0.75, 0],
      [1, 0.5],
      [0.75, 1],
      [0.75, 0.83],
      [0, 0.83],
    ),
    on: (w, h) => [
      ...[0, 0.24, 0.48].map((x) => ({
        path: closed(
          [x * w, h * 0.17],
          [(x + 0.12) * w, h * 0.17],
          [(x + 0.12) * w, h * 0.83],
          [x * w, h * 0.83],
        ),
        as: 'solid' as const,
      })),
      { path: closed([w * 0.75, 0], [w, h / 2], [w * 0.75, h]), as: 'solid' },
    ],
  },
  manufacturing_process: {
    outline: box,
    on: (w, h) => inks(open([0, Math.min(18, h)], [w, Math.min(18, h)])),
  },
  data_box: {
    isBare: true,
    outline: box,
    on: (w, h) => [
      { path: box(w, h), as: 'plain' },
      ...inks(
        open([0, h], [0, 0], [w, 0], [w, h]),
        ...[0.2, 0.4, 0.6, 0.8].map((y) => open([0, y * h], [w, y * h])),
      ),
    ],
  },
  physical_pull: {
    isBare: true,
    outline: box,
    on(w, h) {
      const ring = [w / 2, h / 2, w / 2, h / 2] as const;
      const [x, y] = spot(ring, 0.27);
      const by = Math.min(w, h) * 0.07;
      return [
        ...inks([jump(...spot(ring, 0.29)), ...around(ring, 0.29, 1.08)]),
        {
          path: closed([x - by, y + by], [x + by / 2, y - by], [x + by * 0.8, y + by * 1.3]),
          as: 'paper',
        },
      ];
    },
  },
  fifo_lane: {
    isBare: true,
    outline: box,
    on(w, h) {
      // Above the lane is room for a line of text
      const top = Math.min(18, h / 2);
      const [from, high] = [top + 4, Math.max(0, h - top - 8)];
      return [
        ...inks(open([0, top], [w, top]), open([0, h], [w, h])),
        ...[
          closed(
            [w * 0.02, from],
            [w * 0.28, from],
            [w * 0.28, from + high],
            [w * 0.02, from + high],
          ),
          ellipse(w * 0.35, from, w * 0.26, high),
          closed([w * 0.69, from], [w * 0.98, from], [w * 0.835, from + high]),
        ].map((path) => ({ path, as: 'paper' as const })),
      ];
    },
  },
  timeline2: {
    isBare: true,
    outline: box,
    on(w, h, params) {
      const [a, b, c, d] = [
        place(params, 'dx1', 0, w),
        place(params, 'dx2', w * 0.25, w),
        place(params, 'dx3', w * 0.5, w),
        place(params, 'dx4', w * 0.75, w),
      ];
      const [first, second, third, fourth, last] = [1, 2, 3, 4, 6].map(
        (i) => h * place(params, `dy${i}`, 0, 1),
      );
      return inks([
        jump(0, first ?? 0),
        line(a, first ?? 0),
        line(b, first ?? 0),
        line(b, second ?? 0),
        line(c, second ?? 0),
        line(c, third ?? 0),
        line(d, third ?? 0),
        line(d, fourth ?? 0),
        line(w, fourth ?? 0),
        line(w, last ?? 0),
      ]);
    },
  },
  timeline: {
    isBare: true,
    outline: box,
    on(w, h) {
      // Above the higher steps is room for a line of text
      const top = Math.min(18, h / 2);
      const steps = [0, 20, 70, 100, 140, 170, 220, 240].map((x) => (x / 240) * w);
      return inks(
        open(
          ...steps.flatMap((x, i) => {
            const [before, after] = i % 2 === 0 ? [top, h] : [h, top];
            return i === 0 ? [[x, h] as const] : [[x, before] as const, [x, after] as const];
          }),
        ),
      );
    },
  },
};
const OTHERS: Readonly<Record<string, Form>> = {
  'pid2misc.column': {
    outline(w, h) {
      const by = Math.min(15, h / 4);
      return [
        jump(0, by),
        ...around([w / 2, by, w / 2, by], 0.75, 1.25),
        line(w, h - by),
        ...around([w / 2, h - by, w / 2, by], 0.25, 0.75),
        { by: 'close' },
      ];
    },
  },
  'archimate3.tech': {
    outline(w, h) {
      const by = Math.min(10, w / 2, h / 2);
      return closed([0, by], [by, 0], [w, 0], [w, h - by], [w - by, h], [0, h]);
    },
    on(w, h) {
      const by = Math.min(10, w / 2, h / 2);
      return inks(open([0, by], [w - by, by], [w, 0]), open([w - by, by], [w - by, h]));
    },
    inside(w, h) {
      const by = Math.min(10, w / 2, h / 2);
      return { x: 0, y: by, width: w - by, height: h - by };
    },
  },
  'arrows.bent_right_arrow': {
    outline(w, h, params) {
      const by = lengthOf(params, 'dy', h / 4, h / 2);
      return closed(
        [0, h],
        [0, by],
        [w * 0.6, by],
        [w * 0.6, 0],
        [w, h * 0.375],
        [w * 0.6, h * 0.75],
        [w * 0.6, h / 2],
        [w * 0.25, h / 2],
        [w * 0.25, h],
      );
    },
  },
};

export const LEAN_FORMS: readonly (readonly [string, Form])[] = [
  ...Object.entries(FORMS).map(([name, form]) => [`mxgraph.lean_mapping.${name}`, form] as const),
  ...Object.entries(OTHERS).map(([name, form]) => [`mxgraph.${name}`, form] as const),
  ...writtenForms(
    'lean_mapping',
    `
outside_sources:M 0 30L 33 2 33 30 67 2 67 30 100 2 100 100 0 100Z
inventory_box:M 50 0L 100 100 0 100Z|M 40 45L 60 45M 50 45L 50 85M 40 85L 60 85
operator:|+M 0 100C 0 60 100 60 100 100Z|+O 50 35 30 35
truck_shipment:|+R 0 0 60 80|+R 60 35 40 45|*O 25 90 10 10|*O 75 90 10 10
supermarket:|M 0 0L 100 0 100 100 0 100M 0 33L 100 33M 0 67L 100 67
kaizen_lightening_burst:M 50 0L 60 22 80 6 78 28 100 26 84 44 100 56 80 64 86 90 64 78 52 100 42 78 18 92 24 66 0 62 18 46 2 26 24 28 22 6 40 22Z
go_see_production_scheduling:|+O 22 65 22 35|+O 78 65 22 35|M 44 60C 48 50 52 50 56 60M 4 50L 20 0M 96 50L 80 0
`,
  ),
  ...writtenForms(
    'arrows',
    `
signal-in_arrow:M 0 25L 70 25 70 0 100 50 70 100 70 75 0 75 25 50Z
two_way_arrow_horizontal:M 0 50L 25 0 25 25 75 25 75 0 100 50 75 100 75 75 25 75 25 100Z
two_way_arrow_vertical:M 50 0L 100 25 75 25 75 75 100 75 50 100 0 75 25 75 25 25 0 25Z
arrow_right:M 0 25L 70 25 70 0 100 50 70 100 70 75 0 75Z
arrow_left:M 100 25L 30 25 30 0 0 50 30 100 30 75 100 75Z
arrow_up:M 25 100L 25 30 0 30 50 0 100 30 75 30 75 100Z
arrow_down:M 25 0L 25 70 0 70 50 100 100 70 75 70 75 0Z
`,
  ),
  ...writtenForms('pid2valves', 'valve:M 0 0L 100 100 100 0 0 100Z'),
  ...writtenForms(
    'eip',
    `
messageChannel:M 4 0L 96 0C 101 0 101 100 96 100L 4 100C -1 100 -1 0 4 0Z|O 95 50 4 50
message_translator:.|M 15 80L 85 20M 85 80L 15 20
recipient_list:.|M 10 50L 40 50M 40 50L 90 20M 40 50L 90 50M 40 50L 90 80|*O 40 50 4 6
message_store:.|+R 25 45 50 40|M 50 10L 50 40M 42 30L 50 40 58 30
envelope_wrapper:.|+R 15 25 70 50|M 15 25L 50 55 85 25
`,
  ),
];
