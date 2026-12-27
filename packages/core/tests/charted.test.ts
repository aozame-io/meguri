import { expect, test } from 'bun:test';

import { diagramFromChart, drawSvg, readDiagram, writeDiagram } from '../src/index';

test('numbers of an app become a drawing of a chart, which a file keeps', async () => {
  const chart = {
    as: 'column',
    series: ['Sum'],
    rows: [
      { label: 'Travel', values: [440] },
      { label: 'Books', values: [undefined] },
    ],
  } as const;
  const diagram = diagramFromChart(chart, { width: 300, height: 200 });
  const svg = drawSvg(diagram);
  expect(svg).toContain('Travel');
  expect(svg).toContain('M0 0L300 0L300 200');
  const again = await readDiagram(writeDiagram(diagram));
  expect(again.pages[0]?.things.at(-1)).toMatchObject({ chart });
});
