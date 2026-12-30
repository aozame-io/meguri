/** Everything that can be done to the tables of a database, each by chance. */
import { by, isYes, roomy, type Doing } from './chances';

export const DATA_DOINGS: Readonly<Record<string, Doing>> = {
  nameTable: ({ commands }, { pick }) =>
    commands.nameTable(pick([{ name: 'a' }, { name: '' }, { note: 'b (c' }]) ?? {}),
  changeColumn: ({ commands }, { pick }) =>
    commands.changeColumn(
      pick([{ name: 'a' }, { name: '' }, { type: 'int' }, { standard: "'='" }, { note: '(' }]) ??
        {},
    ),
  keyColumn: ({ commands }, chance) =>
    commands.keyColumn(chance.pick(['PK', 'NN', 'UK', 'FK'] as const) ?? 'PK', isYes(chance)),
  addColumn: (told) => roomy(told) && told.commands.addColumn(),
  removeColumn: ({ commands }) => commands.removeColumn(),
  moveColumn: ({ commands }, chance) => commands.moveColumn(by(chance)),
  referTo: (told, chance) =>
    roomy(told) &&
    told.commands.referTo(
      chance.pick([undefined, ...(told.commands.dataTable()?.tables ?? [])])?.id,
    ),
  setOnDelete: ({ commands }, { pick }) => commands.setOnDelete(pick(['', 'CASCADE']) ?? ''),
  addReference: (told, { pick }) =>
    roomy(told) &&
    told.commands.addReference(pick(told.commands.dataTable()?.tables ?? [])?.id ?? ''),
  makeTables: (told) => roomy(told) && told.commands.makeTables(),
  free: ({ commands }) => commands.free(),
  turnRelation: ({ commands }) => commands.turnRelation(),
};
