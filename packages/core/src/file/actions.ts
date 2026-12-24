/**
 * Links that do something in the drawing instead of leading away from it. They are written as diagrams.net has them:
 * `data:action/json,` and a list of actions. What is not known here stays in the link, and is passed over.
 */

/** The things an action is for: by their ids, where `*` is all, and by their tags, without some. */
export type Aim = {
  readonly cells: readonly string[];
  readonly tags: readonly string[];
  readonly excludeCells: readonly string[];
};
type Doing = 'toggle' | 'show' | 'hide' | 'select';
export type Action =
  | { readonly does: Doing; readonly aim: Aim }
  | { readonly does: 'open'; readonly link: string };

const ACTIONS = 'data:action/json,';
const DOINGS: readonly Doing[] = ['toggle', 'show', 'hide', 'select'];

/** The link that shows all that have the tag, or hides them again. */
export const toToggle = (tag: string): string =>
  `${ACTIONS}${JSON.stringify({ actions: [{ toggle: { tags: [tag] } }] })}`;

const isObject = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const texts = (value: unknown): readonly string[] =>
  Array.isArray(value) ? value.filter((one: unknown) => typeof one === 'string') : [];

function actionsIn(one: unknown): Action[] {
  if (!isObject(one)) return [];
  const found = DOINGS.flatMap((does): Action[] => {
    const aim = one[does];
    if (!isObject(aim)) return [];
    const { cells, tags, excludeCells } = aim;
    return [
      {
        does,
        aim: { cells: texts(cells), tags: texts(tags), excludeCells: texts(excludeCells) },
      },
    ];
  });
  const { open } = one;
  return typeof open === 'string' ? [...found, { does: 'open', link: open }] : found;
}

/** The actions of the link; nothing for any other link, and for one with none that is known. */
export function actionsOf(link: string): readonly Action[] | undefined {
  if (!link.startsWith(ACTIONS)) return undefined;
  let all: unknown;
  try {
    all = JSON.parse(link.slice(ACTIONS.length));
  } catch {
    return undefined;
  }
  if (!isObject(all) || !Array.isArray(all['actions'])) return undefined;
  const actions = all['actions'].flatMap((one: unknown) => actionsIn(one));
  return actions.length === 0 ? undefined : actions;
}
