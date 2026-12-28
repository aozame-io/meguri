/** Who uses the app. */
import { within } from './organization';
import type { Member, Organization } from './store';

/**
 * Who it is now. Only this says so: with people who sign in, ask the server here. Until then it is one of the organization that is
 * chosen on top of the page, which keeps nobody out.
 */
export const userIn = ({ members }: Organization, id: string | undefined): Member | undefined =>
  members.find((one) => one.id === id) ?? members[0];

/** All that a name stands for: a person, all with a title, or all of a unit. Nobody where the organization does not know it. */
export function peopleOf({ units, members }: Organization, name: string): Member[] {
  const homes = new Set(
    units.filter((unit) => unit.name === name).flatMap(({ id }) => within(units, id)),
  );
  return members.filter(
    (one) => one.name === name || one.title === name || homes.has(one.unit ?? ''),
  );
}
/** Whether something for that name is for them. A name that nobody has, or an app without people, must not shut everybody out. */
export function isFor(
  organization: Organization,
  user: Member | undefined,
  name: string | undefined,
): boolean {
  const people = name === undefined || name === '' ? [] : peopleOf(organization, name);
  return people.length === 0 || user === undefined || people.some(({ id }) => id === user.id);
}
/** Whether a name in a row is theirs: their own, their title, or that of the unit that they are in. */
export const isOf = (organization: Organization, user: Member | undefined, name: string): boolean =>
  user !== undefined &&
  (name === user.name || peopleOf(organization, name).some(({ id }) => id === user.id));
/** Whom a part of a board lets change something: nobody, all, or those with a name. A name that nobody has lets nobody do it. */
export const ALL = '*';
export const mayEdit = (
  organization: Organization,
  user: Member | undefined,
  edits: string | undefined,
): boolean =>
  edits === ALL ||
  (edits !== undefined && peopleOf(organization, edits).some(({ id }) => id === user?.id));
/** The names of their unit, of those in it, and of all the people there. */
export function namesNear(
  { units, members }: Organization,
  user: Member | undefined,
): ReadonlySet<string> {
  if (user?.unit === undefined) return new Set(user === undefined ? [] : [user.name]);
  const homes = new Set(within(units, user.unit));
  return new Set([
    ...units.filter(({ id }) => homes.has(id)).map(({ name }) => name),
    ...members.filter(({ unit }) => homes.has(unit ?? '')).map(({ name }) => name),
  ]);
}
