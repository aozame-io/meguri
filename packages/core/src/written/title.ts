/**
 * The title above a diagram of Mermaid: `title:` in what stands before it between two lines of `---`, for the kinds that
 * show it there, and the `title` of the kinds that have no other place for one. It is a text of its own, and none of the
 * readers and scribes has to know of it.
 */
import { boxAround } from '../canvas/geometry';
import { guessed } from '../draw/text';
import { newShape } from '../file/fresh';
import { plain, TEXT_LOOK, type Shape, type Thing } from '../model';
import { pointsOf, shifted } from '../shapes/shift';
import { bare } from './lines';
import { written } from './looked';
import { spelledOpen } from './saying';
import type { Home } from './things';
import { labelOf } from './words';

type Title = {
  readonly label: string;
  /** Where it is written, and all that goes with it when it is taken away. */
  readonly at: readonly [from: number, to: number];
  readonly whole: readonly [from: number, to: number];
  readonly spell: (label: string) => string;
};
/** Kinds whose readers pass over a title. */
const OWN = /^(?:sequenceDiagram|C4(?:Context|Container|Component|Dynamic|Deployment)|c4-beta)\b/u;
const SHOWS =
  /^(?:flowchart|graph|swimlane|agentflow|classDiagram|erDiagram|stateDiagram|sequenceDiagram|gantt|C4[A-Z]|pie|xychart|quadrantChart|timeline|journey|packet|radar|treemap|usecase|venn|requirementDiagram|gitGraph|cynefin|wardley)/iu;
const SAID =
  /^[^\S\n]*(?:(?:pie|gantt)\b[^\S\n]*(?:showData[^\S\n]+)?)?title(?:[^\S\n]*:|(?=\s))[^\S\n]*(?<said>\S[^\n]*?)[^\S\n]*$/dmu;
/** Not one that goes on over several lines, nor what is nested. */
const FRONT =
  /^title[^\S\n]*:[^\S\n]*(?<said>"(?:[^"\\\n]|\\.)*"|'(?:[^'\n]|'')*'|[^\s"'|>&*[{#][^\n]*?)(?:[^\S\n]+#[^\n]*)?[^\S\n]*\r?$/dmu;

function yamlOf(said: string): string {
  if (said.startsWith("'")) return said.slice(1, -1).replaceAll("''", "'");
  if (!said.startsWith('"')) return said;
  return said
    .slice(1, -1)
    .replaceAll(/\\(?<sign>.)/gu, (_, sign: string) => (sign === 'n' || sign === 't' ? ' ' : sign));
}
const PLAIN = /^(?!(?:true|false|null|yes|no|on|off)$)\p{L}[^:#\n]*$/iu;
const yamlFor = (label: string): string => (PLAIN.test(label) ? label : JSON.stringify(label));

function found(
  pattern: RegExp,
  text: string,
): (Pick<Title, 'at' | 'whole'> & { said: string }) | undefined {
  const match = pattern.exec(text);
  const at = match?.indices?.groups?.['said'];
  if (match === null || at === undefined) return undefined;
  const end = match.index + match[0].length;
  return { said: text.slice(...at), at, whole: [match.index, end + 1] };
}

/** What stands between two lines of `---` before the diagram. */
const BEFORE = /^\s*---[^\S\n]*\r?\n(?:[\s\S]*?\n)?---[^\S\n]*(?:\r?\n|$)/u;
function titleIn(text: string): Title | undefined {
  const clean = bare(text);
  const start = clean.trimStart();
  const said = found(SAID, clean);
  if (OWN.test(start) && said !== undefined)
    return { ...said, label: labelOf(said.said), spell: (label) => spelledOpen(label, /(?!)/gu) };
  if (said !== undefined || !SHOWS.test(start)) return undefined;
  const before = BEFORE.exec(text)?.[0];
  const front = before === undefined ? undefined : found(FRONT, before);
  return front && { ...front, label: yamlOf(front.said), spell: yamlFor };
}

const KEY = '---title';
const LOOK = { size: 18, bold: true, wraps: false, align: 'center', valign: 'middle' } as const;
/** How high it is, and how much further down all else begins. */
const [HIGH, ABOVE] = [28, 40];

/** The things that a text tells, with its title above them. */
export function withTitle(text: string, things: Thing[], home: Home): Thing[] {
  if (home.isUntitled === true) return things;
  const label = titleIn(text)?.label.trim() ?? '';
  const top = things.filter(({ parent }) => parent === home.layer);
  // It can be all that there is
  const around = boxAround(top.flatMap(pointsOf)) ?? { x: 0, y: 0, width: 0, height: 0 };
  if (label === '') return things;
  const { measure = guessed } = home;
  const width = Math.ceil(measure(label, { ...TEXT_LOOK, ...LOOK })) + 8;
  // Of a title that is wider than all else, the corner is where that began
  const over = Math.max(0, Math.round((width - around.width) / 2));
  const x = Math.round(around.x + (around.width - width) / 2) + over;
  const box = { x, y: around.y, width, height: HIGH };
  const shape = newShape('text', home.layer, box);
  const title = written(shape, label, LOOK);
  home.name?.(title.id, KEY);
  const by = { x: over, y: ABOVE };
  const inTop = new Set(top);
  return [...things.map((thing) => (inTop.has(thing) ? shifted(thing, by) : thing)), title];
}

type Told = { readonly text: string; readonly keys: ReadonlyMap<string, string> };
/**
 * What `tell` makes of a text and all that is on the page but for the title, with the title as it is now in it. Nothing for
 * a text that has none. Without a shape that shows it, the text loses it.
 */
export function besideTitle<T extends Told>(
  text: string,
  things: readonly Thing[],
  tell: (things: readonly Thing[]) => T | undefined,
): T | undefined {
  if (titleIn(text) === undefined) return tell(things);
  const shape = things.find((thing): thing is Shape => thing.told?.key === KEY);
  const label = shape === undefined ? '' : plain(shape.text).replaceAll(/\s+/gu, ' ').trim();
  const next = tell(things.filter((thing) => thing !== shape));
  if (next === undefined) return undefined;
  const keys =
    shape === undefined || label === '' ? next.keys : new Map([...next.keys, [shape.id, KEY]]);
  return {
    ...next,
    text: withLabel(label === '' ? next.text : withOld(next.text, text), label),
    keys,
  };
}
/** A text that was written anew gets the title of the old one. */
function withOld(text: string, old: string): string {
  const was = titleIn(old);
  if (was === undefined || titleIn(text) !== undefined) return text;
  const before = BEFORE.exec(old)?.[0] ?? '';
  if (was.at[0] < before.length) return `${before}${text}`;
  return text.replace(/^\s*[^\n]*/u, (head) => `${head}\n  ${old.slice(...was.whole).trim()}`);
}
/** The text with another title, or without one. */
function withLabel(text: string, label: string): string {
  const own = titleIn(text);
  if (own === undefined || own.label.trim() === label) return text;
  const [from, to] = label === '' ? own.whole : own.at;
  const said = label === '' ? '' : own.spell(label);
  const all = `${text.slice(0, from)}${said}${text.slice(to)}`;
  return all.replace(/^\s*---[^\S\n]*\r?\n---[^\S\n]*\r?\n/u, '');
}
