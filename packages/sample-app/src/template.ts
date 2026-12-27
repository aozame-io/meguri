/** The code that somebody begins with: what goes by itself is done already, and it says where the rest belongs. */
import type { Diagram } from 'meguri/preact';

import { namedIn, type Named } from './codeRows';
import { kindOf } from './design';
import { UP, type Way } from './trial';
import { say } from './words';

const keyed = (name: string): string =>
  /^[\p{ID_Start}_$][\p{ID_Continue}$]*$/u.test(name) ? name : JSON.stringify(name);
const partOf = (base: string, name: string): string =>
  keyed(name) === name ? `${base}.${name}` : `${base}[${keyed(name)}]`;
const listed = (all: Named['fields']): string =>
  all
    .map(({ field, name }) => (field.title === name ? name : `${name}（${field.title}）`))
    .join(', ');

/** One table with columns that are new or of another kind. */
function tableCode({ table, name, fields }: Named, old: Named): string[] {
  const was = new Map(old.fields.map(({ field }) => [field.id, field]));
  const changed = fields.filter(({ field }) => {
    const before = was.get(field.id);
    return (
      before === undefined ||
      kindOf(before) !== kindOf(field) ||
      (field.isRequired && !before.isRequired)
    );
  });
  const left = new Set(fields.map(({ field }) => field.id));
  const gone = old.fields.filter(({ field }) => !left.has(field.id));
  if (changed.length + gone.length === 0) return [];
  const key = fields.find(({ field }) => field.isNumbered)?.name ?? '_row';
  const lines = changed.map(({ field, name: column }) => {
    const note = was.has(field.id) ? say('changed', '変えた列') : say('new', '増えた列');
    return `    ${partOf('row', column)} = ${partOf('row', column)}; // ${field.title}（${note}）`;
  });
  return [
    `  // ${table.title}${gone.length === 0 ? '' : say(`. Gone, and still in was: ${listed(gone)}`, `。消える列は was にあります：${listed(gone)}`)}`,
    `  ${partOf('db', name)}.forEach((row) => {`,
    `    const was = ${partOf('old', old.name)}.find((one) => ${partOf('one', key)} === ${partOf('row', key)});`,
    ...lines,
    '  });',
  ];
}
/** For the way from one form of the tables to another. */
export function templateFor(name: Way, before: Diagram, after: Diagram): string {
  const [olds, nows] = [namedIn(before), namedIn(after)];
  const tables = nows.flatMap((now) => {
    const old = olds.find(({ table }) => table.id === now.table.id);
    return old === undefined
      ? [
          `  // ${now.table.title}${say(' is new', '（増えたテーブル）')}: ${listed(now.fields)}`,
          `  ${partOf('db', now.name)} = [];`,
        ]
      : tableCode(now, old);
  });
  const gone = olds
    .filter((old) => !nows.some(({ table }) => table.id === old.table.id))
    .map(
      (old) =>
        `  // ${say('Gone', '消えるテーブル')}: ${partOf('old', old.name)}（${old.table.title}）`,
    );
  return [
    ...(name === UP
      ? [
          say(
            '// db: the data in its new form, with all that goes by itself',
            '// db：新しい形のデータ（自動で移せる値は入っています）',
          ),
          say('// old: the data as it was before', '// old：変える前のデータ'),
          say(
            '// An empty value is null. A new row gets its number by itself',
            '// 空の値は null。行を足すと、番号は自動で付きます',
          ),
        ]
      : [
          say(
            '// The way back. db: the data in the form of before. old: as it is now',
            '// 戻すとき。db：前の形のデータ、old：いまのデータ',
          ),
        ]),
    `function ${name}(db, old) {`,
    ...tables,
    ...gone,
    '  return db;',
    '}',
    '',
  ].join('\n');
}
