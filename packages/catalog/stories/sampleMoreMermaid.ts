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

const GRAPHS = [
  `gitGraph
  commit id: "Plan"
  commit id: "Frame" tag: "v1"
  branch glass
  commit id: "Panes"
  checkout main
  branch heating order: 3
  commit id: "Pipes" type: HIGHLIGHT
  commit id: "Boiler"
  checkout glass
  commit id: "Doors"
  checkout main
  merge glass id: "Closed" tag: "v2"
  merge heating id: "Warm"`,
  `architecture-beta
  group house(cloud)[Greenhouse]
  service sensor(internet)[Sensors] in house
  service hub(server)[Hub] in house
  service log(database)[Readings] in house
  service phone[Phone]
  sensor:R --> L:hub
  hub:B --> T:log
  hub:R -[warns]-> L:phone`,
  `block
  columns 3
  roof["Roof"]:3
  block:inside["Inside"]:2
    columns 2
    beds["Beds"] path["Path"]
    tank[("Water")]:2
  end
  shed("Shed")
  flow<["Water"]>(right) pump{{"Pump"}} door(("Door"))
  tank --> pump
  style roof fill:#d6eaff,stroke:#1f5fbf`,
  `requirementDiagram
  requirement warm {
    id: 1
    text: Never below 5 degrees
    risk: high
    verifymethod: test
  }
  performanceRequirement fast {
    id: 1.1
    text: Warm within an hour
  }
  element boiler {
    type: heating
  }
  boiler - satisfies -> warm
  warm - contains -> fast`,
  `sankey

Rain,Tank,60
Tap,Tank,25
Tank,Beds,55
Tank,Pots,20
Tank,Lost,10`,
];

const [read, graphsRead] = await Promise.all(
  [TEXTS, GRAPHS].map((texts) => Promise.all(texts.map((text) => readDiagram(text)))),
);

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
export const boards = side(read ?? [], [640, 440]);
export const graphs = side(graphsRead ?? [], [720, 480]);
