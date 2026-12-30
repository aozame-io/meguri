/** Charts and boards of Mermaid beside each other. Each keeps its own text. */
import { type Diagram, readDiagram } from 'meguri/preact';

const TEXTS = [
  `pie showData
  title What grows in it
  "Tomatoes" : 42
  "Herbs" : 27
  "Beans" : 18
  "Flowers" : 13`,
  `xychart
  title "Harvest"
  x-axis [Mar, Apr, May, Jun, Jul]
  y-axis "kg" 0 --> 60
  bar Harvest [5, 14, 30, 41, 52]
  line Plan [8, 18, 28, 38, 48]`,
  `quadrantChart
  title What to do first
  x-axis Little work --> Much work
  y-axis Small gain --> Large gain
  quadrant-1 Plan it
  quadrant-2 Do it now
  quadrant-3 Later
  quadrant-4 Leave it
  Fix the door: [0.2, 0.8]
  New heating: [0.8, 0.7]
  Paint: [0.4, 0.25]`,
  `timeline
  title The greenhouse
  section Built
    March : Ground cleared : Frame set up
    April : Glass put in
  section In use
    May : First seeds : Open day
    June : First harvest`,
  `journey
  title A visit
  section Come
    Find the way: 2: Visitor
    Ring the bell: 4: Visitor, Host
  section Look
    Walk around: 5: Visitor
    Buy a plant: 3: Visitor, Host`,
  `kanban
  todo[To do]
    [Order seeds]
    [Paint the door]@{ priority: 'High', assigned: 'Kim' }
  doing[Doing]
    [Water the beans]
  done[Done]
    [Clean the glass]`,
];

const read = await Promise.all(TEXTS.map((text) => readDiagram(text)));

/** All of them on one page, three beside each other. */
function side(
  diagrams: readonly Diagram[],
  [wide, high]: readonly [number, number],
  columns = 3,
): Diagram {
  const [first] = diagrams;
  const page = first?.pages[0];
  const layer = page?.things.find(({ kind }) => kind === 'layer');
  if (first === undefined || page === undefined || layer === undefined)
    throw new Error('nothing to show');
  const things = diagrams.flatMap((diagram, i) =>
    (diagram.pages[0]?.things ?? []).flatMap((thing) => {
      if (thing.kind === 'layer') return [];
      if (thing.told?.text === undefined || thing.kind !== 'shape') return [thing];
      const place = { x: 40 + (i % columns) * wide, y: 40 + Math.floor(i / columns) * high };
      return [{ ...thing, parent: layer.id, box: { ...thing.box, ...place } }];
    }),
  );
  return { ...first, pages: [{ ...page, things: [layer, ...things] }] };
}
export const boards = side(read, [640, 440]);
