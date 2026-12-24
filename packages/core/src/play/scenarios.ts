/**
 * Scenarios: the ways through the screens, such as “Buy coffee”. A shape or a line has the ids of those that pass it in
 * its data under `scenarios`, with commas between them.
 */
import { list, partsOf, string, type Read } from '../file/values';
import type { Diagram, Page, Thing } from '../model';

export type Scenario = { readonly id: string; readonly label: string };

const NAME = 'scenarios';
/** Those that pass a shape or a line; `undefined` when it says none. */
export function scenariosAt({ data }: Thing): readonly string[] | undefined {
  const names = data?.find((datum) => datum.name === NAME)?.value.split(',') ?? [];
  const found = names.map((name) => name.trim()).filter((name) => name !== '');
  return found.length === 0 ? undefined : found;
}

const scenario: Read<Scenario> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const id = need('id', string);
  return { id, label: get('label', string, id) || id };
};
/** Those in the list of a `*.flow.json` file. What is no such list stays in the file, and names nothing. */
function listed({ flow }: Diagram): readonly Scenario[] {
  try {
    return partsOf(flow ?? {}, '').get('scenarios', list(scenario), []);
  } catch {
    return [];
  }
}

/** Those that pass the page, in the order and with the names of the file where it has some. */
export function scenariosOf(diagram: Diagram, page: Page): readonly Scenario[] {
  const passing = new Set(page.things.flatMap((thing) => scenariosAt(thing) ?? []));
  const named = listed(diagram).filter(({ id }) => passing.delete(id));
  return [...named, ...[...passing].map((id): Scenario => ({ id, label: id }))];
}
