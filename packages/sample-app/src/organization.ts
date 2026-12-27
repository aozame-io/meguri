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
/** The ids of a unit and of all that are in it. */
export function within(units: readonly Unit[], id: string): string[] {
  const own = units.filter(({ parent }) => parent === id);
  return [id, ...own.flatMap((one) => within(units, one.id))];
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
