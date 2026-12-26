/** A drawing with a link that does something, for the tests of what the links do. */
import { expect } from 'bun:test';

import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { readDiagram } from '../src/file/open';
import type { Thing } from '../src/model';
import { cells, fileOf } from './samples';

export const linkOf = (...actions: readonly unknown[]): string =>
  `data:action/json,${JSON.stringify({ actions })}`;
const cell = (id: string, x: number, more = '', style = '', parent = '1'): string =>
  `<object id="${id}" label="${id}" ${more}><mxCell style="html=1;${style}" vertex="1" parent="${parent}"><mxGeometry x="${String(x)}" width="80" height="40" as="geometry"/></mxCell></object>`;

const ends: (() => void)[] = [];
/** Ends what the links of the last test still do. */
export const endAll = (): void => {
  ends.splice(0).forEach((end) => end());
};

type Look = { isCalm?: boolean; fixed?: boolean };
/** `a` and `b` have the tag `x`, `b` has `y` too; `c` is in a layer of its own. */
export async function open(link: string, { isCalm = false, fixed = true }: Look = {}) {
  const things = [
    cell('press', 0, `link="${link.replaceAll('"', '&quot;')}"`),
    cell('a', 200, 'tags="x"', 'opacity=50;fillColor=#ff0000;'),
    cell('b', 400, 'tags="x y"'),
    '<mxCell id="top" value="Top" parent="0"/>',
    cell('c', 5000, '', '', 'top'),
    '<mxCell id="l" style="html=1;" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell>',
  ].join('');
  const diagram = await readDiagram(fileOf(cells(things), cells(cell('z', 0)), cells('')));
  const editor = createEditor(diagram, {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  editor.set({ fixed });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
    isCalm: () => isCalm,
  });
  ends.push(commands.endActions);
  const thing = (id: string): Thing => {
    const found = editor.seen().things.find((one) => one.id === id);
    if (found === undefined) throw new Error(`no ${id}`);
    return found;
  };
  const opacity = (id: string): number => {
    const one = thing(id);
    return one.kind === 'layer' ? 1 : one.look.opacity;
  };
  const fill = (id: string): string | undefined => {
    const one = thing(id);
    return one.kind === 'layer' ? undefined : one.look.fill;
  };
  const hidden = (): string[] =>
    editor.seen().things.flatMap((one) => (one.hidden ? [one.id] : []));
  return { editor, commands, thing, opacity, fill, hidden };
}
type Opened = Awaited<ReturnType<typeof open>>;
export const follow = async (...actions: readonly unknown[]): Promise<Opened> => {
  const opened = await open(linkOf(...actions));
  expect(opened.commands.follow('press')).toBe(true);
  return opened;
};
/** Waits until it is so, which a slow machine may need longer for. */
export async function until(isSo: () => boolean): Promise<void> {
  const end = performance.now() + 3000;
  const look = async (): Promise<void> => {
    if (isSo()) return;
    if (performance.now() > end) throw new Error('it did not come');
    await Bun.sleep(5);
    await look();
  };
  await look();
}
