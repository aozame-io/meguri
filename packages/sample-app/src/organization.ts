/** Who there is: units within each other, and people with a title in them. Flows and boards take only names from it, so they do without it. */
import type { Member, Organization, Unit } from './store';
import { say } from './words';

export const NOBODY: Organization = { units: [], members: [] };
export const GROUPS = [
  ['member', say('A person', '人')],
  ['unit', say('A unit', '部署')],
  ['title', say('A title', '役職')],
] as const;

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
/** All of them, for who approves. */
export const allNames = (organization: Organization): Name[] =>
  named(GROUPS.flatMap(([group]) => namesIn(organization, group)));

/** A unit as a tree has it: with those in it. */
export type Branch = {
  readonly id: string;
  readonly title: string;
  readonly count: number;
  readonly children: readonly Branch[];
};
/** The ids of a unit and of all that are in it. */
export function within(units: readonly Unit[], id: string): string[] {
  const own = units.filter(({ parent }) => parent === id);
  return [id, ...own.flatMap((one) => within(units, one.id))];
}
/** The units in each other, with how many people are in each and below it. */
export function treeOf({ units, members }: Organization): Branch[] {
  const branch = ({ id, name }: Unit): Branch => {
    const all = new Set(within(units, id));
    return {
      id,
      title: name,
      count: members.filter(({ unit }) => unit !== undefined && all.has(unit)).length,
      children: units.filter(({ parent }) => parent === id).map(branch),
    };
  };
  return units.filter(({ parent }) => parent === undefined).map(branch);
}

/** With the unit as it is now, or as a new one. It cannot go into itself: then it stays where it was. */
export function withUnit(organization: Organization, unit: Unit): Organization {
  const { units } = organization;
  const isInside = unit.parent !== undefined && within(units, unit.id).includes(unit.parent);
  if (isInside) return organization;
  return {
    ...organization,
    units: units.some(({ id }) => id === unit.id)
      ? units.map((one) => (one.id === unit.id ? unit : one))
      : [...units, unit],
  };
}
/** Without the unit. What was in it goes to the one above. */
export function withoutUnit({ units, members }: Organization, gone: string): Organization {
  const above = units.find(({ id }) => id === gone)?.parent;
  return {
    units: units
      .filter(({ id }) => id !== gone)

      .map((unit) => {
        if (unit.parent !== gone) return unit;
        const { id, name } = unit;
        return above === undefined ? { id, name } : { id, name, parent: above };
      }),
    members: members.map((member) => {
      if (member.unit !== gone) return member;
      const { unit: _gone, ...own } = member;
      return above === undefined ? own : Object.assign(own, { unit: above });
    }),
  };
}
export const withMember = (organization: Organization, member: Member): Organization => ({
  ...organization,
  members: organization.members.some(({ id }) => id === member.id)
    ? organization.members.map((one) => (one.id === member.id ? member : one))
    : [...organization.members, member],
});
export const withoutMember = (organization: Organization, id: string): Organization => ({
  ...organization,
  members: organization.members.filter((one) => one.id !== id),
});
