import { TEXT_LOOK, type Shape } from '../model';
/** Trees of files: `src/` with what lies in it further in below it. A folder is a frame, so it is dragged with all in it. */
import { quoted } from '../written/saying';
import { labelOf } from '../written/words';
import { orderBy } from './board';
import type { Kind, Statement } from './kind';
import { counted, foundIn, linesOf, type TextLine } from './lines';
import { NO_LOOK, sheetFor, titled } from './sheet';
import { labelIn } from './side';
import { shows, titleIn, titleSaid, type Title } from './titles';

const NODE =
  /^(?<art>[│┃├└┣┗─━\s]*)(?<label>"[^"]*"|'[^']*'|(?!:::|icon\(|##)[^\s"'].*?)(?<more>(?:\s+:::\s*[A-Za-z_][\w-]*|\s+icon\([\w-]*(?::[\w-]+)?\))*)(?<about>\s+##.*)?$/du;
const DRAWN = /[│┃├└┣┗]/u;
/** Lines of a drawn tree in which nothing stands. */
const EMPTY = /^[│┃\s]+$/u;
const PLAIN = /^(?!title|treeView|accTitle|accDescr|:::|icon\(|##)[^\s"'│┃├└┣┗%#&<][^\n%#&<]*$/u;
const [ROW, STEP] = [26, 22];

type Item = {
  readonly at: number;
  readonly key: string;
  readonly label: string;
  readonly about: string;
  readonly isMarked: boolean;
  readonly depth: number;
  readonly inner: Item[];
};
const isFolder = ({ label, inner }: Item): boolean => inner.length > 0 || label.endsWith('/');
const rowsIn = ({ inner }: Item): number => inner.reduce((sum, one) => sum + rowsIn(one) + 1, 0);
type Found = { readonly item: Item; readonly statement: Statement };

function nodeIn(line: TextLine, at: number, nameOf: (name: string) => string): Found | undefined {
  const node = foundIn(line, NODE);
  if (node === undefined) return undefined;
  const { words } = node;
  const [start, end] = node.at('label');
  const said = words['label'] ?? '';
  const label = labelOf(said.startsWith("'") ? `"${said.slice(1, -1)}"` : said);
  const more = words['more'] ?? '';
  const about = words['about'] ?? '';
  const close = words['about'] === undefined ? line.at[1] : node.at('more')[1];
  return {
    item: {
      at,
      key: nameOf(label),
      label,
      about: labelOf(about.replace(/^\s*##\s*/u, '')),
      isMarked: /:::\s*highlight\b/u.test(more),
      depth: (line.indent ?? 0) + start - line.at[0],
      inner: [],
    },
    statement: {
      at: [start, line.at[1]],
      isNode: true,
      words: { label: [start, end], about: [Math.max(end, close), line.at[1]] },
    },
  };
}

export const TREE_VIEW: Kind = {
  header: /^treeView(?:-beta)?\b/iu,
  tell(text, home) {
    const { head, lines, wrong } = linesOf(text, /^treeView(?:-beta)?(?!\S)/iu);
    const sheet = sheetFor(home);
    const { draw, rule, things, measure } = sheet;
    const says: Statement[] = [{ at: head.at }];
    const root: Item = {
      at: -1,
      key: '',
      label: '',
      about: '',
      isMarked: false,
      depth: -1,
      inner: [],
    };
    const above: Item[] = [root];
    const nameOf = counted();
    // Mermaid does not read a tree that is drawn in some lines and only further in in others
    const isDrawn = lines.some(({ said }) => DRAWN.test(said.slice(0, 1)));
    let title: Title | undefined;
    lines.forEach((line) => {
      const named = root.inner.length === 0 ? titleIn(line, says) : undefined;
      if (named !== undefined) {
        title = named;
        return;
      }
      if (EMPTY.test(line.said)) {
        says.push({ at: line.at });
        return;
      }
      const found = nodeIn(line, says.length, nameOf);
      const isMixed = isDrawn && (line.indent ?? 0) > 0 && !DRAWN.test(line.said.slice(0, 1));
      if (found === undefined || isMixed) throw wrong(line);
      const outer = above.findLast(({ depth }) => depth < found.item.depth) ?? root;
      above.splice(above.indexOf(outer) + 1);
      outer.inner.push(found.item);
      above.push(found.item);
      says.push(found.statement);
    });
    const wideOf = (item: Item): number =>
      Math.max(
        Math.ceil(measure(item.label, { ...TEXT_LOOK, bold: true })) + 16,
        ...item.inner.map((one) => wideOf(one) + STEP),
      );
    const wide = Math.max(120, wideOf(root));
    const { top, shape } = titled(sheet, title?.label, wide);
    if (shape !== undefined) shows(says, title?.at, shape.id);
    let y = top;
    const lay = ({ inner }: Item, x: number, parent: Shape | undefined): void => {
      inner.forEach((one) => {
        const isOuter = isFolder(one);
        const box = { x, y, width: wide - x, height: (rowsIn(one) + 1) * ROW + (isOuter ? 4 : 0) };
        const drawn = draw(one.key, isOuter ? 'swimlane' : 'rectangle', box, one.label, {
          look: { ...NO_LOOK, ...(one.isMarked ? { fill: '#fff3bf' } : {}) },
          parent,
          text: {
            align: 'left',
            bold: isOuter,
            wraps: false,
            inset: { top: 0, right: 4, bottom: 0, left: 4 },
          },
          ...(isOuter ? { change: { params: { startSize: ROW }, foldable: false } } : {}),
        });
        shows(says, one.at, drawn.id, parent?.id);
        const middle = y + ROW / 2;
        if (parent !== undefined)
          rule(
            `way to ${one.key}`,
            [
              { x: x - STEP + 9, y: middle },
              { x: x + 2, y: middle },
            ],
            { stroke: '#9aa7b8' },
          );
        if (one.about !== '') {
          const own = {
            x: wide + 16,
            y,
            width: Math.ceil(measure(one.about, TEXT_LOOK)) + 8,
            height: ROW,
          };
          draw(`about ${one.key}`, 'text', own, one.about, {
            look: { ...NO_LOOK, color: '#5b6776' },
            text: { align: 'left', valign: 'middle', wraps: false },
          });
        }
        y += ROW;
        const from = y;
        lay(one, x + STEP, drawn);
        const last = one.inner.at(-1);
        if (last === undefined) return;
        const end = y - rowsIn(last) * ROW - ROW / 2;
        rule(
          `stem of ${one.key}`,
          [
            { x: x + 9, y: from - 2 },
            { x: x + 9, y: end },
          ],
          { stroke: '#9aa7b8' },
        );
        if (isOuter) y += 4;
      });
    };
    lay(root, 0, undefined);
    return { things, says };
  },
  valuesOf(thing, side) {
    const about = side.named(`about ${thing.told?.key ?? ''}`);
    return {
      title: labelIn(thing),
      label: labelIn(thing),
      about: about === undefined ? '' : labelIn(about),
    };
  },
  write(field, value, old) {
    if (field === 'title') return titleSaid(value);
    if (field === 'about')
      return value === '' ? '' : ` ## ${titleSaid(value).replaceAll('\n', ' ')}`;
    return PLAIN.test(value) && !/^["']/u.test(old) && !/\s(?::::|icon\(|##)/u.test(value)
      ? value
      : quoted(value);
  },
  order: (thing, side) => (thing.kind === 'shape' ? orderBy('y')(thing, side) : 0),
  anew: ({ thing, label }) =>
    thing.kind !== 'shape' || label === '' || thing.told?.key?.startsWith('about ') === true
      ? undefined
      : PLAIN.test(label)
        ? label
        : quoted(label),
  /** The same tree without the lines that somebody drew in it. */
  plainer: (text) =>
    text.replaceAll(/^(?<art>[^\S\n]*(?:[│┃├└┣┗─━][│┃├└┣┗─━ \t\u00A0]*))/gmu, (art) =>
      ' '.repeat(art.length),
    ),
  isIndented: true,
  isPlotted: true,
};
