/** The kinds of Mermaid that are charts and boards: what is changed in the drawing, as the text says it. */
import { describe, expect, test } from 'bun:test';

import { CHART, type Chart } from '../src/chart';
import { moved, patched, removed, withText } from '../src/editor/edits';
import { diagramFromText, readDiagram, writeDiagram } from '../src/index';
import { richOf, type Shape } from '../src/model';
import { moreEdits } from './moreEdits';
import { told, type Told } from './toldEditor';

const PIE = 'pie showData\n    title Pets\n    "Dogs" : 386\n    %% few\n    "Rats" : 15';
const XY =
  'xychart-beta\n  title "Sales"\n  x-axis "Month" [jan, feb, mar]\n  y-axis "Revenue (in $)" 0 --> 100\n  bar "All" [50, 60, 75]\n  line [5, 60 "low", 75]';
const QUADRANT =
  'quadrantChart\n  title Reach\n  x-axis Low --> High\n  y-axis Few --> Many\n  quadrant-1 Expand\n  Campaign A: [0.3, 0.6]\n  Campaign B:::hot: [0.45, 0.23]\n  "Campaign: C": [0.57, 0.69] radius: 12, color: #ff3300\n  classDef hot color: #109060';
const TIMELINE =
  'timeline\n  title Work\n  section Before\n    1700s : Steam, water : Loom\n    1900s : Internet : Robots\n          : Things\n  %% soon\n  section Next\n    2000s : AI';
const JOURNEY =
  'journey\n  title My day\n  section Go to work\n    Make tea: 5: Me\n    Go up: 3: Me\n    Work: 1: Me, Cat\n  section Go home\n    Sit down: 4: Me';
const KANBAN =
  "kanban\n  Todo\n    [Write docs]\n    docs[Write a blog]\n  id7[In progress]\n    id6[Draw]\n      :::big\n  id11[Done]\n    id2[Title]@{ ticket: MC-2036, priority: 'Very High'}";
const ALL = { PIE, XY, QUADRANT, TIMELINE, JOURNEY, KANBAN };
diagramFromText(PIE);

const after = (text: string, change: (all: Told) => void): string => {
  const all = told(text);
  change(all);
  return all.text();
};
const write = (from: string, to: string) => (all: Told) => {
  all.editor.edit((page) => withText(page, all.shape(from).id, richOf(to)));
};
const entitle = (title: string) => (all: Told) => {
  all.editor.edit((page) => withText(page, chartOf(all).id, richOf(title)));
};
const remove = (name: string) => (all: Told) => {
  all.editor.edit((page) => removed(page, [all.shape(name).id]));
};
const chartOf = (all: Told): Shape & { chart: Chart } => {
  const found = all.things().find((one) => one.kind === 'shape' && one.shape === CHART);
  if (found?.kind !== 'shape' || found.chart === undefined) throw new Error('no chart');
  return { ...found, chart: found.chart };
};
const change = (to: (chart: Chart) => Chart) => (all: Told) => {
  const { id } = chartOf(all);
  all.editor.edit((page) =>
    patched(page, [id], (one) =>
      one.kind === 'shape' && one.chart !== undefined ? { ...one, chart: to(one.chart) } : one,
    ),
  );
};

describe('each of them', () => {
  test.each(Object.entries(ALL))('%s stays as it is when nothing changes', (_, text) => {
    expect(after(text, () => undefined)).toBe(text);
  });
  test.each(Object.entries(ALL))(
    '%s opens from a file and comes back from one',
    async (_, text) => {
      const opened = await readDiagram(text);
      const again = await readDiagram(writeDiagram(opened));
      expect(writeDiagram(again)).toBe(writeDiagram(opened));
      const [group] = again.pages[0]?.things.filter((one) => one.told?.text !== undefined) ?? [];
      expect(group?.told?.text).toBe(text);
    },
  );
  test('opens inside Markdown, each on a page of its own', async () => {
    const note = `# Pets\n\n\`\`\`mermaid\n${PIE}\n\`\`\`\n\n## Work\n\n\`\`\`mermaid\n${KANBAN}\n\`\`\`\n`;
    const opened = await readDiagram(note, { name: 'note.md' });
    expect(opened.pages.map(({ name }) => name)).toEqual(['Pets', 'Work']);
    expect(writeDiagram(opened)).toBe(note);
  });
  test.each([
    ['pie', 'pie\n  "a" 3'],
    ['xychart', 'xychart\n  bar [1, x]'],
    ['quadrantChart', 'quadrantChart\n  A: [1'],
  ])('%s says which line it cannot read', (_, text) => {
    expect(() => diagramFromText(text)).toThrow('2');
  });
});

describe('a pie', () => {
  test('gets its numbers, names and title from the chart', () => {
    const values = (chart: Chart): Chart => ({
      ...chart,
      rows: [
        { label: 'Dogs', values: [400] },
        { label: 'Mice "x"', values: [15] },
        { label: 'Cats', values: [7.5] },
      ],
    });
    expect(after(PIE, change(values))).toBe(
      'pie showData\n    title Pets\n    "Dogs" : 400\n    %% few\n    "Mice #quot;x#quot;" : 15\n    "Cats" : 7.5',
    );
    expect(after(PIE, write('Pets', 'My pets'))).toBe(PIE.replace('Pets', 'My pets'));
    expect(after(PIE, write('Pets', ''))).toBe(PIE.replace('\n    title Pets', ''));
    expect(after('pie\n  "a" : 1', entitle('New'))).toBe('pie\n  "a" : 1\n  title New');
  });
});

describe('an xy chart', () => {
  test('is drawn with bars and lines between the ends of its axis', () => {
    const { chart } = chartOf(told(XY));
    expect(chart).toMatchObject({ as: 'column', lines: [1], range: [0, 100], series: ['All', ''] });
    expect(chart.rows.map(({ label }) => label)).toEqual(['jan', 'feb', 'mar']);
  });
  test('writes only the numbers and names that are new', () => {
    const to = (chart: Chart): Chart => ({
      ...chart,
      rows: chart.rows.map((row, i) => (i === 0 ? { label: 'Jan 1', values: [51, 5] } : row)),
    });
    expect(after(XY, change(to))).toBe(XY.replace('[jan', '[Jan 1').replace('[50', '[51'));
  });
  test('gets a title, and loses it', () => {
    expect(after(XY, write('Sales', ''))).toBe(XY.replace('\n  title "Sales"', ''));
    expect(after('xychart\n  bar [1, 2]', entitle('Big (x)'))).toBe(
      'xychart\n  bar [1, 2]\n  title "Big (x)"',
    );
  });
  test('gets another row and another series', () => {
    const to = (chart: Chart): Chart => ({
      ...chart,
      series: ['All', '', 'More'],
      rows: [...chart.rows, { label: 'apr', values: [80, 9, 1] }],
    });
    const now = after(XY, change(to));
    expect(now).toContain('[jan, feb, mar, apr]');
    expect(now).toContain('bar More [0, 0, 0, 1]');
    expect(now).toContain('60 "low", 75, 9]');
  });
});

describe('a quadrant chart', () => {
  test('gets the place of a point that is moved', () => {
    const now = after(QUADRANT, (all) => {
      const dot = all.things().find((one) => one.told?.key === 'point Campaign A');
      all.editor.edit((page) =>
        moved(page, [dot?.id ?? all.shape('Campaign A').id], { x: 48, y: 0 }),
      );
    });
    expect(now).not.toBe(QUADRANT);
    expect(now.replace(/A: \[[^\]]*\]/u, 'A: [0.3, 0.6]')).toBe(QUADRANT);
  });
  test('gets the names of the quadrants and of the axes', () => {
    expect(after(QUADRANT, write('Expand', 'Go on'))).toBe(QUADRANT.replace('Expand', 'Go on'));
    expect(after(QUADRANT, write('High', 'Highest'))).toBe(QUADRANT.replace('High', 'Highest'));
  });
});

describe('a timeline and a journey', () => {
  test('lose what is taken away', () => {
    expect(after(TIMELINE, remove('Robots'))).toBe(TIMELINE.replace(' : Robots', ''));
    expect(after(JOURNEY, remove('Go up'))).toBe(JOURNEY.replace('\n    Go up: 3: Me', ''));
  });
  test('get new words', () => {
    expect(after(TIMELINE, write('Before', 'Then'))).toBe(TIMELINE.replace('Before', 'Then'));
    expect(after(JOURNEY, write('Make tea', 'Pay'))).toBe(JOURNEY.replace('Make tea', 'Pay'));
    expect(after(JOURNEY, write('Me, Cat', 'Me, Dog'))).toBe(JOURNEY.replace('Cat', 'Dog'));
  });
  test('get the score that is written, or where it is dragged', () => {
    expect(after(JOURNEY, write('1', '4'))).toBe(JOURNEY.replace('Work: 1', 'Work: 4'));
    const dragged = after(JOURNEY, (all) => {
      all.editor.edit((page) => moved(page, [all.shape('1').id], { x: 0, y: -50 }));
    });
    expect(dragged).toBe(JOURNEY.replace('Work: 1', 'Work: 3'));
  });
});

describe('a board', () => {
  test('gets a card in another column', () => {
    const now = after(KANBAN, (all) => {
      const by = all.shape('Done').box.x - all.shape('Todo').box.x;
      all.editor.edit((page) => moved(page, [all.shape('Write a blog').id], { x: by, y: 0 }));
    });
    expect(now).toContain('    [Write docs]\n  id7[In progress]');
    expect(now.slice(now.indexOf('id11'))).toContain('    docs[Write a blog]');
  });
});

describe('after any edits the text says what is on the page', () => {
  const isPart = (key: string): boolean => /^(?:score|people|data of) /u.test(key);
  test('of a quadrant chart', () => moreEdits(QUADRANT));
  test('of a timeline', () => moreEdits(TIMELINE));
  test('of a timeline that goes down', () => moreEdits('timeline TD\n  2002 : A\n  2004 : B : C'));
  test('of a journey', () => moreEdits(JOURNEY, isPart));
  test('of a board', () => moreEdits(KANBAN, isPart));
});
