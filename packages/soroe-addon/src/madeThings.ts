/** The screens and moves of the stories as nodes and edges of the file, new or as somebody has left them. */
import { entriesIn, entryIn, textIn, textsIn, type Entry } from './json';
import type { MadeMove, MadeScreen } from './made';

/** Those that the stories give, and those that somebody has added. */
const scenariosFor = (
  data: Entry,
  before: readonly string[],
  now: readonly string[],
): string[] | undefined => {
  const added = textsIn(data, 'scenarios').filter((id) => ![...before, ...now].includes(id));
  const all = [...now, ...added];
  return all.length === 0 ? undefined : all;
};
/** Without the parts that are `undefined`. */
export const entryOf = (parts: Entry): Entry =>
  Object.fromEntries(Object.entries(parts).filter(([, value]) => value !== undefined));

export const newNode = ({ id, label, story, scenarios }: MadeScreen): Entry => ({
  id,
  data: entryOf({
    label,
    stories: [{ id: story }],
    scenarios: scenarios.length === 0 ? undefined : scenarios,
  }),
});

/** The screen as somebody has left it, with what the stories say now. */
export function nodeAgain(node: Entry, before: MadeScreen, now: MadeScreen): Entry {
  const data = entryIn(node, 'data');
  const [shown, ...others] = entriesIn(data, 'stories');
  const isOurs = before.isOut === true || textIn(shown, 'id') === before.story;
  return {
    ...node,
    data: entryOf({
      ...data,
      label: textIn(data, 'label') === before.label ? now.label : data['label'],
      stories: isOurs ? [{ ...shown, id: now.story }, ...others] : data['stories'],
      noStoryReason: before.isOut === true ? undefined : data['noStoryReason'],
      scenarios: scenariosFor(data, before.scenarios, now.scenarios),
    }),
  };
}
/** The screen without its story, which shows something else by now. */
export function nodeOut(node: Entry, { scenarios }: MadeScreen, noStoryReason: string): Entry {
  const { stories: _, ...data } = entryIn(node, 'data');
  return {
    ...node,
    data: entryOf({ ...data, noStoryReason, scenarios: scenariosFor(data, scenarios, []) }),
  };
}

export function edgeAgain(edge: Entry, before: MadeMove, now: MadeMove): Entry {
  const data = entryOf({
    ...entryIn(edge, 'data'),
    scenarios: scenariosFor(entryIn(edge, 'data'), before.scenarios, now.scenarios),
  });
  const end = (name: 'source' | 'target', was: string, is: string): string =>
    textIn(edge, name) === was ? is : textIn(edge, name);
  return entryOf({
    ...edge,
    source: end('source', before.from, now.from),
    target: end('target', before.to, now.to),
    label: textIn(edge, 'label') === before.label ? now.label : edge['label'],
    data: Object.keys(data).length === 0 ? undefined : data,
  });
}

export const newEdge = ({ id, from, to, label, scenarios }: MadeMove): Entry =>
  entryOf({
    id,
    source: from,
    target: to,
    label,
    data: scenarios.length === 0 ? undefined : { scenarios },
  });
