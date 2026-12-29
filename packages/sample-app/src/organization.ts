/** Who there is: units within each other, and people with a title in them. Flows and boards take only names from it, so they do without it. */
import type { Member, Organization, People, Row, Rows, Unit } from './store';
import { parentsIn } from './tree';
import { say } from './words';

export const NOBODY: Organization = { units: [], members: [] };
export const GROUPS = [
  ['member', say('A person', '人')],
  ['unit', say('A unit', '部署')],
  ['title', say('A title', '役職')],
] as const;

/** A unit and a person can have the same number. */
const unitWith = (id: string): string => `unit-${id}`;
const asIs = (value: string): string => value;
/** Read out of the rows of the tables that it is in. `titled` says what a title is called that is in a table of its own. */
export function organizationOf(
  people: People | undefined,
  rows: Rows,
  titled: (value: string) => string = asIs,
): Organization {
  if (people === undefined) return NOBODY;
  const { units, members } = people;
  const { [units.table]: homes = [], [members.table]: all = [] } = rows;
  const parents = parentsIn(homes.map(({ id, values }) => [id, values[units.parent]] as const));
  const unitOf = ({ id, values }: Row): Unit => {
    const parent = parents.get(id);
    const name = values[units.name] ?? '';
    return { id: unitWith(id), name, ...(parent !== undefined && { parent: unitWith(parent) }) };
  };
  const memberOf = ({ id, values }: Row): Member => {
    const { [members.name]: name = '', [members.unit]: unit = '' } = values;
    const title = titled(values[members.title] ?? '');
    return {
      id,
      name,
      ...(unit !== '' && { unit: unitWith(unit) }),
      ...(title !== '' && { title }),
    };
  };
  return {
    units: homes.map(unitOf),
    members: all.map(memberOf),
  };
}

type Name = { readonly value: string; readonly title: string };
/** Each name once, with what tells the person from others. */
const named = (all: readonly Name[]): Name[] => {
  const known = all.filter(({ value }) => value.trim() !== '');
  return known.filter(({ value }, i) => known.findIndex((one) => one.value === value) === i);
};
/** What can be chosen of a group, by its name. */
export function namesIn({ units, members }: Organization, group: string | undefined): Name[] {
  if (group === 'unit') return named(units.map(({ name }) => ({ value: name, title: name })));
  if (group === 'title') return named(members.map(({ title = '' }) => ({ value: title, title })));
  return named(
    members.map(({ name, unit, title = '' }) => {
      const home = units.find(({ id }) => id === unit)?.name ?? '';
      const more = [home, title].filter((text) => text !== '').join(' ');
      return {
        value: name,
        title: more === '' ? name : say(`${name} (${more})`, `${name}（${more}）`),
      };
    }),
  );
}
/** The ids of a unit and of all that are in it. */
export function within(units: readonly Unit[], id: string): string[] {
  const own = units.filter(({ parent }) => parent === id);
  return [id, ...own.flatMap((one) => within(units, one.id))];
}
