/** The names that Gliffy has for its shapes, and our forms for them. */
import { styleOfNew } from '../file/names';

/** By the words of a name, from the more special ones on: `com.gliffy.stencil.rounded_rectangle.basic_v1`. */
const FORMS: readonly (readonly [RegExp, string])[] = [
  [/round(?:ed)?_?rect/u, 'rounded'],
  [/start_?end|terminat/u, 'terminator'],
  [/multi_?document|multiple_documents/u, 'multiDocument'],
  [/document/u, 'document'],
  [/predefined|subroutine|subprocess/u, 'process'],
  [/decision|diamond|rhombus/u, 'rhombus'],
  [/manual_?input/u, 'manualInput'],
  [/manual_?operation/u, 'manualOperation'],
  [/internal_?storage/u, 'internalStorage'],
  [/stored_?data|data_?storage/u, 'dataStorage'],
  [/input_?output|parallelogram/u, 'parallelogram'],
  [/database|cylinder|direct_?access/u, 'cylinder'],
  [/preparation|hexagon/u, 'hexagon'],
  [/off_?page/u, 'offPageConnector'],
  [/delay/u, 'delay'],
  [/display/u, 'display'],
  [/paper_?tape|tape/u, 'tape'],
  [/loop_?limit/u, 'loopLimit'],
  [/summing/u, 'sumEllipse'],
  [/sort|collate/u, 'sortShape'],
  [/use_?case|ellipse|oval|circle/u, 'ellipse'],
  [/connector/u, 'ellipse'],
  [/actor|person|user/u, 'person'],
  [/note/u, 'note'],
  [/package|folder/u, 'folder'],
  [/component/u, 'module'],
  [/node|cube|box_?3d/u, 'cube'],
  [/trapezoid/u, 'trapezoid'],
  [/chevron|step/u, 'step'],
  [/triangle/u, 'triangle'],
  [/cloud/u, 'cloud'],
  [/star(?!t)/u, 'star'],
  [/callout|speech|bubble/u, 'callout'],
  [/double_?arrow/u, 'doubleArrow'],
  [/arrow/u, 'singleArrow'],
];

/** The style of a shape of that name. What is not known is a rectangle, and keeps its place, its colors and its text. */
export function gliffyStyle(name: string): string {
  const [, form = 'rectangle'] = FORMS.find(([words]) => words.test(name.toLowerCase())) ?? [];
  if (form === 'rounded') return styleOfNew('rectangle').replace('rounded=0;', 'rounded=1;');
  // Its triangle stands on its side
  if (form === 'triangle') return `${styleOfNew(form)}direction=north;`;
  return styleOfNew(form);
}

/** The heads of lines, by their numbers. The ones that nobody has written down are told from files that were seen. */
const HEADS: Readonly<Record<number, string>> = {
  0: 'none',
  1: 'open',
  2: 'block',
  3: 'block;Fill=0',
  4: 'diamond',
  5: 'diamond;Fill=0',
};
export const headOf = (number: number, end: 'start' | 'end'): string => {
  const [name = 'classic', fill] = (HEADS[number] ?? 'classic').split(';Fill=');
  return `${end}Arrow=${name};${fill === undefined ? '' : `${end}Fill=${fill};`}`;
};
