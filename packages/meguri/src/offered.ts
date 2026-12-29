/** The shapes of the list, by the kind of diagram they belong to, and how one is found by its name. */
import type { SetPart } from '@meguri-dev/core';
import {
  BPMN_SHAPES,
  DATA_TABLE,
  FRAME,
  SECTION,
  ITEM_LIST,
  LANE_ON_SIDE,
  LANE_TABLE,
  TABLE,
  TITLED_TABLE,
  UML_CLASS,
} from '@meguri-dev/core/internal';

import { CLOUD_SHAPES, CLUSTER_SHAPES } from './cloudWords';
import { SHAPE_NAMES, SHAPE_USES } from './shapeWordsEn';
import type { DiagramWords } from './words';

export type Kind = keyof DiagramWords['shapeKinds'];

/** In each kind the most used first. No shape stands in two of them. */
export const OFFERED: readonly (readonly [Kind, readonly string[]])[] = [
  [
    'general',
    [
      'rectangle',
      'roundedRectangle',
      'ellipse',
      'rhombus',
      'text',
      'line',
      TABLE,
      'chart',
      'triangle',
      'hexagon',
      'parallelogram',
      'trapezoid',
      'cylinder',
      'cloud',
      'person',
      'note',
      'callout',
      'cube',
      'doubleEllipse',
      'star',
      'cross',
      'corner',
      'tee',
      'curlyBracket',
      'message',
    ],
  ],
  [
    'screens',
    ['phoneScreen', 'tabletScreen', 'desktopScreen', 'paperFrame', 'dialogScreen', FRAME, SECTION],
  ],
  ['containers', ['swimlane', LANE_ON_SIDE, ITEM_LIST, TITLED_TABLE, LANE_TABLE]],
  [
    'flowchart',
    [
      'terminator',
      'process',
      'document',
      'multiDocument',
      'manualInput',
      'manualOperation',
      'display',
      'delay',
      'loopLimit',
      'offPageConnector',
      'internalStorage',
      'dataStorage',
      'card',
      'tape',
      'orEllipse',
      'sumEllipse',
      'collate',
      'sortShape',
      'annotation',
      'annotationWithLine',
      'directData',
      'sequentialData',
      'extract',
      'merge',
      'parallelMode',
      'transfer',
    ],
  ],
  [
    'uml',
    [
      UML_CLASS,
      'umlLifeline',
      'module',
      'folder',
      'umlFrame',
      'umlBoundary',
      'umlControl',
      'umlEntity',
      'umlDestroy',
      'umlObject',
      'umlState',
      'umlStart',
      'umlEnd',
      'umlFork',
      'umlActivation',
      'umlProvided',
      'umlRequired',
      'umlAssembly',
    ],
  ],
  [
    'entities',
    [
      DATA_TABLE,
      'erEntity',
      'erWeakEntity',
      'erAssociation',
      'erRelation',
      'erWeakRelation',
      'erAttribute',
      'erKeyAttribute',
      'erDerivedAttribute',
      'erManyAttribute',
    ],
  ],
  ['bpmn', Object.keys(BPMN_SHAPES)],
  [
    'network',
    [
      'netPc',
      'netLaptop',
      'netTablet',
      'netMobile',
      'netPhone',
      'netMonitor',
      'netTerminal',
      'netServer',
      'netWebServer',
      'netMailServer',
      'netDatabaseServer',
      'netProxyServer',
      'netRack',
      'netMainframe',
      'netStorage',
      'netNas',
      'netRouter',
      'netSwitch',
      'netHub',
      'netModem',
      'netWireless',
      'netLoadBalancer',
      'netFirewall',
      'netPatchPanel',
      'netBus',
      'netTower',
      'netDish',
      'netSatellite',
      'netUser',
      'netUsers',
      'netOffice',
      'netPrinter',
      'netScanner',
      'netProjector',
      'netCamera',
      'netFingerprint',
      'netLock',
      'netUnlocked',
      'netVirus',
      'netUps',
      'netUsb',
      'netGamepad',
    ],
  ],
  ['cloud', Object.keys(CLOUD_SHAPES)],
  ['cluster', Object.keys(CLUSTER_SHAPES)],
  [
    'arrows',
    [
      'singleArrow',
      'doubleArrow',
      'step',
      'slimArrow',
      'notchedArrow',
      'bendArrow',
      'uTurnArrow',
      'arrowOfThree',
      'arrowOfFour',
    ],
  ],
  [
    'signs',
    [
      'polygon',
      'pentagon',
      'octagon',
      'starOfFour',
      'starOfSix',
      'starOfEight',
      'heart',
      'sun',
      'moon',
      'smiley',
      'flash',
      'drop',
      'cone',
      'tick',
      'crossedOut',
      'forbidden',
      'donut',
      'pie',
      'arc',
      'partOfRing',
      'wave',
      'isoCube',
      'isoSquare',
      'lineEllipse',
      'orGate',
      'xorGate',
      'pinched',
      'crossbar',
    ],
  ],
];

const folded = (text: string): string => text.normalize('NFKC').toLowerCase();
const askedIn = (wanted: string): string[] => folded(wanted).split(/\s+/u).filter(Boolean);
/** Two letters are in many words: there they are meant as the beginning of one, as in ER diagram. */
const isKnown = (known: string, words: readonly string[], asked: readonly string[]): boolean =>
  asked.every((part) =>
    /^[a-z]{1,2}$/u.test(part) ? words.some((word) => word.startsWith(part)) : known.includes(part),
  );
const wordsIn = (known: string): string[] => known.split(/[\s/（(:]+/u);

/** Whether something with these words goes by what was typed. */
export function goesBy(wanted: string, names: string): boolean {
  const known = folded(names);
  return isKnown(known, wordsIn(known), askedIn(wanted));
}

/** The shapes that go by what was typed: by their name, by what they are used for, or by their English name. */
export function shapesFor(wanted: string, words: DiagramWords): string[] {
  const asked = askedIn(wanted);
  return OFFERED.flatMap(([, shapes]) => shapes).filter((shape) => {
    const known = folded(
      [words, { shapeNames: SHAPE_NAMES, shapeUses: SHAPE_USES }]
        .flatMap(({ shapeNames, shapeUses }) => [shapeNames[shape], shapeUses[shape]])
        .join(' '),
    );
    return isKnown(known, wordsIn(known), asked);
  });
}

/** Behind every name of a few words. */
const [BY_USE, PLAN, PART_OF_WORD] = [100, 101, 102];
/**
 * The parts of a set that go by what was typed. First the shortest names that have it as a whole word: “ec2” is Amazon
 * EC2 before all that belongs to it. Then what is used for it, drawings made of several, and what has it within a word.
 */
export function partsFor(wanted: string, parts: readonly SetPart[]): SetPart[] {
  const asked = askedIn(wanted);
  const rankOf = ({ kind, name, uses = '' }: SetPart): number | undefined => {
    const known = folded(`${name} ${uses}`);
    const words = wordsIn(known);
    if (!isKnown(known, words, asked)) return undefined;
    if (!asked.every((one) => words.includes(one))) return PART_OF_WORD;
    if (kind === 'plan') return PLAN;
    const named = wordsIn(folded(name));
    return asked.every((one) => named.includes(one)) ? named.length : BY_USE;
  };
  return parts
    .flatMap((part) => {
      const rank = rankOf(part);
      return rank === undefined ? [] : [{ part, rank }];
    })
    .toSorted((a, b) => a.rank - b.rank)
    .map(({ part }) => part);
}

/**
 * Whether what was found in the sets stands above our own shapes: when it is called so, and ours are only used for it.
 * “s3” is a logo before it is any storage, while “user” is a shape of ours before it is one of many pictures.
 */
export function areSetsFirst(
  wanted: string,
  { found, parts }: { found: readonly string[]; parts: readonly SetPart[] },
  words: DiagramWords,
): boolean {
  const asked = askedIn(wanted);
  const isCalled = (...names: readonly (string | undefined)[]): boolean => {
    const known = folded(names.join(' '));
    return isKnown(known, wordsIn(known), asked);
  };
  return (
    parts.some(({ name }) => isCalled(name)) &&
    !found.some((shape) => isCalled(words.shapeNames[shape], SHAPE_NAMES[shape]))
  );
}
