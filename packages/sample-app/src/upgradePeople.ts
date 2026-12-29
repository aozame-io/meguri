/** With version 8 the units and the people, which stood beside the database, are two of its tables. */
import { changeTables, databaseOf, type Diagram } from 'meguri/preact';

import { freeTitle, kindOf, withChange, withField, withTableFor } from './design';
import { NOBODY } from './organization';
import { noteOf } from './seedTables';
import type { Organization, People, Row, Rows, Values } from './store';
import { tablesOf } from './tables';

const UNIT = noteOf('COLUMN members.unit_id');
const text = (title: string) => ({ title, asks: 'text', refers: undefined }) as const;
/** A name for a DB, where it is still free. */
const withName = (database: Diagram, id: string, name: string): Diagram =>
  databaseOf(database).tables.some((table) => table.name === name)
    ? database
    : changeTables(database, (changes) => changes.changeTable(id, { name }));

const titleOf = (what: string, now: Diagram): string => freeTitle(noteOf(what), tablesOf(now));
/** The database with both tables. The one for the people of the first start is used on, if it is still there. */
export function withTables(database: Diagram): { database: Diagram; people: People } {
  const old = databaseOf(database).tables.find(
    ({ name, columns }) => name === 'members' && columns.some((column) => column.name === 'name'),
  );
  const columnOf = (name: string): string | undefined =>
    old?.columns.find((column) => column.name === name)?.id;
  const first = withTableFor(database, titleOf('TABLE units', database), [
    text(noteOf('COLUMN units.name')),
  ]);
  const units = first.id;
  const kind = kindOf({ asks: 'row', refers: { table: units, field: '' } });
  const parent = withField(withName(first.database, units, 'units'), {
    table: units,
    kind,
    title: noteOf('COLUMN units.parent_id'),
  });
  const made =
    old === undefined
      ? withTableFor(parent.database, titleOf('TABLE members', parent.database), [
          text(noteOf('COLUMN members.name')),
        ])
      : { database: parent.database, id: old.id };
  const members = made.id;
  const named = old === undefined ? withName(made.database, members, 'members') : made.database;
  // Where the unit was written as a text, it is chosen from now on
  const section = columnOf('section');
  const unit =
    section === undefined
      ? withField(named, { table: members, kind, title: UNIT })
      : { database: withChange(named, section, { kind }), id: section };
  const last = withField(unit.database, {
    table: members,
    kind: 'text',
    title: noteOf('COLUMN members.title_id'),
  });
  const nameIn = (table: string): string =>
    tablesOf(last.database).find(({ id }) => id === table)?.fields[1]?.id ?? '';
  return {
    database: last.database,
    people: {
      units: { table: units, name: nameIn(units), parent: parent.id },
      members: {
        table: members,
        name: columnOf('name') ?? nameIn(members),
        unit: unit.id,
        title: last.id,
      },
    },
  };
}

const said = (value = ''): string => value.trim();
/** The rows of both: those that are there go on, and who was only in the organization comes after them. */
export function withPeople(
  { units, members }: People,
  rows: Rows,
  {
    organization = NOBODY,
    database,
  }: { organization?: Organization | undefined; database: Diagram },
): Rows {
  const { [members.table]: old = [] } = rows;
  // Two of the same name are told apart by their order
  const pairs = new Map(
    [...Map.groupBy(organization.members, ({ name }) => said(name))].flatMap(([name, own]) =>
      old
        .filter(({ values }) => said(values[members.name]) === name)
        .slice(0, own.length)
        .flatMap(({ id }, i) => own.slice(i, i + 1).map((member) => [id, member] as const)),
    ),
  );
  const known = new Set(organization.units.map(({ name }) => said(name)));
  const sections = old
    .filter(({ id }) => pairs.get(id)?.unit === undefined)
    .map(({ values }) => said(values[members.unit]))
    .filter((name) => name !== '' && !known.has(name));
  const homes = [
    ...organization.units,
    ...[...new Set(sections)].map((name) => ({ id: `section ${name}`, name, parent: undefined })),
  ];
  const numberOf = (id: string | undefined): string => {
    const at = homes.findIndex((one) => one.id === id);
    return at === -1 ? '' : String(at + 1);
  };
  const numberFor = (name: string): string =>
    name === '' ? '' : numberOf(homes.find((one) => said(one.name) === name)?.id);
  // Somebody new must not get the number of one who left, and whom other rows still refer to
  const referred = tablesOf(database).flatMap(({ id, fields }) =>
    fields
      .filter(({ refers }) => refers?.table === members.table)
      .flatMap((field) => (rows[id] ?? []).map(({ values }) => Number(values[field.id] ?? 0))),
  );
  const highest = Math.max(
    0,
    ...old.map(({ id }) => Number(id)),
    ...referred.filter(Number.isFinite),
  );
  const paired = new Set(pairs.values());
  const others = organization.members.filter((member) => !paired.has(member));
  const valuesFor = (unit: string, title = ''): Values => ({
    [members.unit]: unit,
    [members.title]: title,
  });
  const rowOf = (row: Row): Row => {
    const member = pairs.get(row.id);
    const unit = numberOf(member?.unit) || numberFor(said(row.values[members.unit]));
    return { ...row, values: { ...row.values, ...valuesFor(unit, member?.title) } };
  };
  return {
    ...rows,
    [units.table]: homes.map(({ name, parent }, i): Row => ({
      id: String(i + 1),
      values: { [units.name]: name, [units.parent]: numberOf(parent) },
    })),
    [members.table]: [
      ...old.map(rowOf),
      ...others.map(({ name, unit, title }, i): Row => ({
        id: String(highest + i + 1),
        values: { [members.name]: name, ...valuesFor(numberOf(unit), title) },
      })),
    ],
  };
}
