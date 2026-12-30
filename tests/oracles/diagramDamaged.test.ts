/**
 * A file from anybody, whatever is in it, is read or refused. It is refused with a `DiagramError`, which the editor shows as
 * words, and never with another error or after a long time. What is read can be drawn, and saved so that it opens again.
 *
 *   a `.drawio` file with a piece missing, a table with a formula sign in a name, `1e308` for a width → read, or refused
 *
 * The pieces that are put in are those that break programs: signs of XML, of JSON and of Mermaid, numbers that are too
 * large, names that every object has, and scripts.
 */
import { expect } from 'bun:test';

import { array, constantFrom, nat, record } from 'fast-check';

import { drawSvg } from '../../packages/core/src/draw/svg';
import { guessed } from '../../packages/core/src/draw/text';
import { loadDynamo } from '../../packages/core/src/dynamo/later';
import { DiagramError } from '../../packages/core/src/file/error';
import { readDiagram, writeDiagram } from '../../packages/core/src/file/open';
import { parseXml } from '../../packages/core/src/file/xml';
import type { Diagram, DiagramFormat } from '../../packages/core/src/model';
import { drawnAlone } from '../../packages/core/src/templates/drawnAlone';
import { TEMPLATES } from '../../packages/core/src/templates/templates';
import { diagramFromText } from '../../packages/core/src/written/fromText';
import { cells, fileOf, PAIR } from '../../packages/core/tests/samples';
import { BOX, shapeAt, text, visioOf } from '../../packages/core/tests/visioSamples';
import { oracle } from './oracle';

// One of the templates is a design for DynamoDB, which is drawn at once here
await loadDynamo();
const DRAWN = TEMPLATES.map((template) => drawnAlone(template, 'en', guessed));
/** The file of a drawing, with ids that are the same on every run. */
function fileFor(diagram: Diagram, form: DiagramFormat): string {
  const ids = diagram.pages.flatMap(({ id, things }) => [id, ...things.map((one) => one.id)]);
  return ids.reduce(
    (file, id, i) => file.replaceAll(id, `t${String(i)}`),
    writeDiagram(diagram, form),
  );
}
const TEXTS = [
  'graph TD\n  a[One] -->|goes| b{Two}\n  b -.-> c((Three)) & d\n  subgraph g [Group]\n    c\n  end\n  style a fill:#f9f,stroke:#333',
  'stateDiagram-v2\n  [*] --> Still\n  Still --> Moving : go\n  state Deep {\n    [*] --> In\n  }\n  note right of Still : here',
  'classDiagram\n  Animal <|-- Duck\n  class Duck {\n    +String beak\n    +swim() bool\n  }\n  Duck "1" --> "*" Pond : in',
  'erDiagram\n  A ||--o{ B : has\n  A {\n    int id PK\n    string name\n  }',
  'sequenceDiagram\n  participant A as One\n  A->>+B: hi\n  alt good\n    B-->>-A: yes\n  else bad\n    B-xA: no\n  end\n  Note over A,B: so',
  '@startuml\nstart\nif (well?) then (yes)\n  :one;\nelse (no)\n  :two;\nendif\nwhile (more?)\n  :three;\nendwhile\nstop\n@enduml',
  '@startuml\nactor A\nA -> B ++ : ask\nB --> A -- : say\ngroup Own\n  A ->x B\nend\nnote left of A : here\n@enduml',
  '@startuml\nclass A {\n  +name : String\n}\nA <|-- B\nA "1" *-- "many" C : has\npackage P {\n  class D\n}\n@enduml',
  '@startuml\n[*] --> One\nOne --> Two : go\nstate Two {\n  [*] --> In\n}\n@enduml',
  'CREATE TABLE a (id INT PRIMARY KEY, name TEXT);\nCREATE TABLE b (id INT, a_id INT REFERENCES a(id));',
  '# label: %name%\n# connect: {"from": "boss", "to": "name"}\nname,boss,room\nAnn,,1\nBob,Ann,2',
  'name;unit price;\nBolt;3;\nNut;1;x',
] as const;
type Kind = {
  files: readonly string[];
  read: (file: string) => Diagram | Promise<Diagram>;
};
const KINDS = {
  text: { files: TEXTS, read: (file) => diagramFromText(file) },
  own: { files: DRAWN.map((one) => fileFor(one, 'json')), read: readDiagram },
  drawio: {
    files: [...DRAWN.map((one) => fileFor(one, 'drawio')), fileOf(cells(PAIR))],
    read: readDiagram,
  },
  flow: { files: DRAWN.slice(0, 4).map((one) => fileFor(one, 'flow')), read: readDiagram },
  visio: {
    files: [
      shapeAt(1, [2, 3, 2, 1], BOX + text('One')) + shapeAt(2, [6, 3, 2, 1], BOX + text('Two')),
    ],
    read: (shapes) => readDiagram(visioOf({ shapes, masters: { 2: shapes } })),
  },
} as const satisfies Record<string, Kind>;

const PIECES = [
  // Signs that begin or end something, and those that no XML can hold
  '',
  '"',
  "'",
  '<',
  '>',
  '&',
  '\\',
  '\n',
  '\t',
  '\0',
  '\v',
  '\u{FFFF}',
  '\u{202E}',
  '😀',
  '\u{D83D}',
  '`',
  '$$',
  '%%',
  '%',
  '#',
  '-->',
  '==>',
  '{',
  '}',
  '[',
  ']',
  '(',
  ')',
  ':',
  '|',
  ';',
  ',',
  '~',
  // Numbers out of reach
  '1e308',
  '-1e308',
  '1e999',
  'NaN',
  'Infinity',
  '-1',
  '0',
  '99999999999',
  '0.0000001',
  'null',
  // Names that mean something to a program or to Mermaid
  'constructor',
  '__proto__',
  'toString',
  'end',
  'subgraph x',
  'class A',
  'A --> A',
  '[*]',
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  // oxlint-disable-next-line no-script-url -- what a file from anybody may try
  'javascript:alert(1)',
  ']]>',
  'url(https://a.example/x)',
  '&#x3c;script&#x3e;',
  '" onload="alert(1)',
  '</text>',
  '&#0;',
];
type Hit = { at: number; long: number; piece: string; does: 'put' | 'double' | 'number' | 'end' };
type Made = { file: number; hits: Hit[] };
const inputs = record({
  file: nat(99),
  hits: array(
    record({
      at: nat(1_000_000),
      long: constantFrom(0, 0, 1, 3, 12, 40),
      piece: constantFrom(...PIECES),
      does: constantFrom<Hit['does']>('put', 'put', 'put', 'double', 'number', 'end'),
    }),
    { minLength: 1, maxLength: 4 },
  ),
});

function damaged(file: string, { at, long, piece, does }: Hit): string {
  const from = at % (file.length + 1);
  const [before, taken, after] = [
    file.slice(0, from),
    file.slice(from, from + long),
    file.slice(from + long),
  ];
  if (does === 'put') return before + piece + after;
  if (does === 'double') return before + taken + taken + after;
  // What is cut off in the middle, as after a lost connection
  if (does === 'end') return long === 40 ? before : file;
  const numbers = [...file.matchAll(/-?\d+(?:\.\d+)?/gu)];
  const number = numbers[at % Math.max(1, numbers.length)];
  return number === undefined
    ? file
    : file.slice(0, number.index) + piece + file.slice(number.index + number[0].length);
}

/** So long none of these files may take. They take some thousandths of it. */
const PATIENCE = 4000;
/** What an SVG would run or fetch. A link in it is a link of the drawing, which is only ever http, https or mailto. */
const ACTIVE =
  /<(?:script|iframe|foreignObject)|\s(?:on\w+|href)="(?!#|data:image\/|https?:|mailto:)/iu;

(Object.keys(KINDS) as (keyof typeof KINDS)[]).forEach((name) => {
  const { files, read }: Kind = KINDS[name];
  oracle<Made>({
    law: `a damaged file is read or refused, and what is read can be drawn and saved (${name})`,
    authority: 'docs/editor.md "For anything else it throws a DiagramError"',
    inputs,
    edges: [],
    async check({ file, hits }) {
      const source = hits.reduce(damaged, files[file % files.length] ?? '');
      const start = performance.now();
      let diagram: Diagram;
      try {
        diagram = await read(source);
      } catch (error) {
        expect(error).toBeInstanceOf(DiagramError);
        return;
      }
      const svg = drawSvg(diagram);
      // No part of a text can stand for an attribute there: its signs are written otherwise
      expect(svg.replaceAll(/>[^<]*</gu, '><')).not.toMatch(ACTIVE);
      expect(() => parseXml(svg)).not.toThrow();
      expect(svg).not.toMatch(/[\0\v\u{FFFF}]/u);
      await Promise.all(
        (['json', 'drawio'] as const).map(async (form) => {
          const saved = writeDiagram(diagram, form);
          expect(saved).not.toMatch(/[\0\v]/u);
          const again = await readDiagram(saved);
          expect(again.pages).toHaveLength(diagram.pages.length);
        }),
      );
      expect(performance.now() - start).toBeLessThan(PATIENCE);
    },
  });
});
