/** Charts, ways through a site, texts and other small parts of a sketched screen. Drawn by us. */
import { box, ink, inks, type Form } from './form';
import { pill, lines, spread, solid, paper, bars, bare } from './mockTools';
import { closed, ellipse, jump, open } from './path';
import { around, disc } from './turns';

export const MOCK_PARTS: Readonly<Record<string, Form>> = {
  'graphics.simpleIcon': {
    outline: box,
    on: (w, h) => inks(open([0, 0], [w, h]), open([w, 0], [0, h])),
  },
  'graphics.barChart': { outline: box, on: (w, h) => solid(...bars(w, h)) },
  'graphics.columnChart': { outline: box, on: (w, h) => solid(...bars(w, h)) },
  'graphics.lineChart': {
    outline: box,
    on: (w, h) =>
      inks(
        open([w * 0.05, h * 0.8], [w * 0.3, h * 0.4], [w * 0.55, h * 0.6], [w * 0.95, h * 0.15]),
      ),
  },
  'graphics.pieChart': {
    outline: disc,
    on: (w, h) =>
      inks(
        open([w / 2, 0], [w / 2, h / 2], [w, h / 2]),
        open([w / 2, h / 2], [w * 0.15, h * 0.85]),
      ),
  },
  'graphics.iconGrid': bare((w, h) =>
    paper(
      ...spread(3, w).flatMap((x) =>
        spread(3, h).map((y) => pill(x - w / 8, y - h / 8, w / 4, h / 4)),
      ),
    ),
  ),
  'navigation.breadcrumb': bare((w, h) =>
    paper(
      ...[0, 1, 2].map((i) => {
        const [x, wide, tip] = [(w * i) / 3, w / 3, Math.min(h / 3, w / 12)];
        return closed(
          [x, 0],
          [x + wide - tip, 0],
          [x + wide, h / 2],
          [x + wide - tip, h],
          [x, h],
          [x + (i === 0 ? 0 : tip), h / 2],
        );
      }),
    ),
  ),
  'navigation.stepBar': bare((w, h) => {
    const r = Math.min(h / 3, w / 10);
    return [
      ...inks(open([w / 8, h / 2], [(w * 7) / 8, h / 2])),
      ...paper(...spread(4, w).map((x) => ellipse(x - r, h / 2 - r, 2 * r, 2 * r))),
    ];
  }),
  'navigation.pagination': bare((w, h) =>
    paper(...spread(5, w).map((x) => pill(x - w / 12, h * 0.15, w / 6, h * 0.7))),
  ),
  'navigation.scrollBar': {
    outline: box,
    on: (w, h) => paper(pill(w * 0.35, h * 0.1, w * 0.25, h * 0.8)),
  },
  'navigation.coverFlow': bare((w, h) =>
    paper(
      closed([0, h * 0.2], [w * 0.28, h * 0.1], [w * 0.28, h * 0.9], [0, h * 0.8]),
      closed([w, h * 0.2], [w * 0.72, h * 0.1], [w * 0.72, h * 0.9], [w, h * 0.8]),
      closed([w * 0.25, 0], [w * 0.75, 0], [w * 0.75, h], [w * 0.25, h]),
    ),
  ),
  'misc.progressBar': {
    outline: (w, h) => pill(0, 0, w, h, h / 2),
    on: (w, h) => solid(pill(0, 0, w * 0.6, h, h / 2)),
  },
  'misc.rating': bare((w, h) => {
    const r = Math.min(h / 2, w / 11);
    return paper(
      ...spread(5, w).map((x) =>
        closed(
          ...Array.from({ length: 10 }, (_, i) => {
            const [turn, far] = [(i * Math.PI) / 5, i % 2 === 0 ? r : r * 0.45];
            return [x + far * Math.sin(turn), h / 2 - far * Math.cos(turn)] as const;
          }),
        ),
      ),
    );
  }),
  'misc.loading_circle': bare((w, h) =>
    inks(
      ...Array.from({ length: 12 }, (_, i) => {
        const [x, y] = [Math.sin((i * Math.PI) / 6), -Math.cos((i * Math.PI) / 6)];
        return open(
          [w / 2 + x * w * 0.28, h / 2 + y * h * 0.28],
          [w / 2 + (x * w) / 2, h / 2 + (y * h) / 2],
        );
      }),
    ),
  ),
  'misc.help_icon': {
    outline: disc,
    on: (w, h) => [
      ink([
        jump(w * 0.36, h * 0.38),
        ...around([w / 2, h * 0.37, w * 0.14, h * 0.14], 0.75, 1.5),
        { by: 'line', to: { x: w / 2, y: h * 0.62 } },
      ]),
      ...solid(ellipse(w * 0.46, h * 0.7, w * 0.08, h * 0.08)),
    ],
  },
  'misc.map': {
    outline: box,
    on: (w, h) =>
      inks(
        open([0, h * 0.6], [w * 0.4, h * 0.45], [w, h * 0.7]),
        open([w * 0.3, 0], [w * 0.4, h * 0.45], [w * 0.35, h]),
        open([w * 0.75, 0], [w * 0.7, h * 0.57]),
      ),
  },
  'misc.playbackControls': bare((w, h) => {
    const [y, by] = [h / 2, Math.min(h / 2, w / 8)];
    return solid(
      closed([w / 2 - by / 2, y - by], [w / 2 + by, y], [w / 2 - by / 2, y + by]),
      closed([w * 0.2, y - by / 2], [w * 0.2 - by, y], [w * 0.2, y + by / 2]),
      closed([w * 0.8, y - by / 2], [w * 0.8 + by, y], [w * 0.8, y + by / 2]),
    );
  }),
  'misc.volume': bare((w, h) => [
    ...solid(
      closed(
        [0, h * 0.35],
        [w * 0.12, h * 0.35],
        [w * 0.25, h * 0.1],
        [w * 0.25, h * 0.9],
        [w * 0.12, h * 0.65],
        [0, h * 0.65],
      ),
    ),
    ...inks(open([w * 0.35, h / 2], [w, h / 2])),
  ]),
  'misc.ruler2': {
    outline: box,
    on: (w, h) =>
      inks(...spread(20, w).map((x, i) => open([x, 0], [x, h * (i % 5 === 0 ? 0.6 : 0.35)]))),
  },
  'text.textBox': {
    outline: box,
    on: (w, h) => inks(...lines(w * 0.95, h, Math.max(1, Math.round(h / 20)), w * 0.05)),
  },
  'text.bulletedList': {
    outline: box,
    on(w, h) {
      const count = Math.max(1, Math.round(h / 24));
      return [
        ...inks(...lines(w * 0.92, h, count, 22)),
        ...solid(...spread(count, h).map((y) => ellipse(9, y - 2.5, 5, 5))),
      ];
    },
  },
  'text.stickyNote2': {
    outline: (w, h) => closed([0, 0], [w, 0], [w, h * 0.85], [w * 0.85, h], [0, h]),
    on: (w, h) => [
      { path: closed([w, h * 0.85], [w * 0.85, h], [w * 0.85, h * 0.85]), as: 'shade' },
    ],
  },
  'text.callout': {
    outline: (w, h) =>
      closed(
        [0, 0],
        [w, 0],
        [w, h * 0.75],
        [w * 0.4, h * 0.75],
        [w * 0.25, h],
        [w * 0.25, h * 0.75],
        [0, h * 0.75],
      ),
    inside: (w, h) => ({ x: 0, y: 0, width: w, height: h * 0.75 }),
  },
  'text.rrect': { outline: (w, h) => pill(0, 0, w, h, 5) },
};
