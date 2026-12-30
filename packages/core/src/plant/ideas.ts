/** Mind maps (`@startmindmap`) and work breakdowns (`@startwbs`) of PlantUML: the signs before a text say how far down it is. */
import { NO_COLOR } from '../brands';
import { DiagramError } from '../file/error';
import { cannotRead } from '../written/lines';
import type { IdeaShape } from '../written/mindThings';
import { lookIn, PASSED, saidIn } from './text';

const KIND = /^[^\S\n]*@start(?<kind>mindmap|wbs)\b/mu;
/** Which of the two a text is, if it is one. */
export const ideasKind = (text: string): 'mind' | 'chart' | undefined => {
  const kind = KIND.exec(text)?.groups?.['kind'];
  if (kind === undefined) return undefined;
  return kind === 'wbs' ? 'chart' : 'mind';
};

const HEAD = String.raw`[^\S\n]*(?:\*+|\++|-+|#+)(?:\[#?[^\]\n]+\])?`;
/** `**:one line`, more lines, and one that ends with `;` */
const LONG = new RegExp(String.raw`^(?<head>${HEAD}):(?<inner>[\s\S]*?);[^\S\n]*$`, 'gmu');
const ENTRY =
  /^(?<indent>\s*)(?<signs>\*+|\++|-+|#+)(?:\[(?<color>#?[^\]]+)\])?(?<bare>_)?(?:[<>](?=\s))?\s*(?<text>\S.*)$/u;
/** Which side something stands on is found here. */
const SIDES = /^(?:(?:left|right) side|(?:top to bottom|left to right|right to left) direction)$/iu;
const STEREOTYPE = /\s*<<[^<>]+>>$/u;

export function readPlantIdeas(text: string): IdeaShape[] {
  const lines = text
    .replaceAll(LONG, (_, head: string, inner: string) => {
      const parts = inner.split('\n').map((line) => line.trim());
      return `${head} ${parts.join(String.raw`\n`)}${inner.replaceAll(/[^\n]/gu, '')}`;
    })
    .split('\n');
  const entries = lines.flatMap((line, i) => {
    const own = line.trim();
    if (own === '' || own.startsWith('@start') || SIDES.test(own)) return [];
    const { indent = '', signs, color, bare, text: said = '' } = ENTRY.exec(line)?.groups ?? {};
    if (signs !== undefined)
      return [{ indent: indent.replaceAll('\t', '    ').length, signs, color, bare, said }];
    if (PASSED.test(own)) return [];
    throw cannotRead(i + 1, line);
  });
  if (entries.length === 0) throw new DiagramError('the text has nothing to draw in it');
  // With one sign in each line, the spaces before it count
  const isIndented = entries.every(({ signs }) => signs.length === 1);
  const depths = entries.map(({ indent, signs }) => (isIndented ? indent : signs.length));
  const counts = new Map<string, number>();
  return entries.map(({ color, bare, said }, i): IdeaShape => {
    const label = saidIn(said.trimEnd().replace(STEREOTYPE, ''));
    const count = (counts.get(label) ?? 0) + 1;
    counts.set(label, count);
    const parent = depths.findLastIndex((depth, at) => at < i && depth < (depths[i] ?? 0));
    return {
      key: count === 1 ? label : `${label}\n${String(count)}`,
      label,
      shape: 'roundedRectangle',
      parent: parent === -1 ? undefined : parent,
      look: {
        ...(color === undefined ? {} : lookIn(color)),
        ...(bare === undefined ? {} : { fill: NO_COLOR, stroke: NO_COLOR }),
      },
    };
  });
}
