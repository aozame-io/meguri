/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';
import { COUNTS_UP, typeWord } from '@meguri-dev/core/internal';

import { TYPES } from './columnWords';
import { ChooseRow, NumberRow, TextRow } from './fields';
import type { DiagramWords } from './words';

type ColumnProps = { commands: Commands; words: DiagramWords; type: string; standard: string };
/** How a type is written when it is chosen. All else is written as it is called. */
const WRITTEN: Readonly<Record<string, string>> = {
  decimal: 'decimal(10, 2)',
  varchar: 'varchar(255)',
};
const WHOLE = new Set(['int', 'bigint', 'smallint', 'tinyint', 'mediumint']);
const lengthOf = (type: string): number | undefined => {
  const found = /\((?<length>\d+)\)/u.exec(type)?.groups?.['length'];
  return found === undefined ? undefined : Number(found);
};

/** What a column holds, and how long it may be. */
export function TypeRows({ commands, words, type, standard }: ColumnProps) {
  const word = typeWord(type);
  const known = TYPES.find((one) => one === word);
  return (
    <>
      <ChooseRow
        label={words.dataType}
        value={known ?? type}
        options={[
          ...TYPES.map((one) => [one, words.dataTypes[one]] as const),
          // Another one from a file or from SQL stays until it is changed
          ...(known === undefined ? [[type, type] as const] : []),
        ]}
        onChange={(to) => {
          // A value of the one type is mostly none of the other
          const stays = WHOLE.has(word) && WHOLE.has(to);
          commands.changeColumn({
            type: WRITTEN[to] ?? to,
            standard: stays ? standard : '',
          });
        }}
      />
      {known === 'varchar' ? (
        <NumberRow
          label={words.dataLength}
          value={lengthOf(type)}
          min={1}
          max={65_535}
          onChange={(length) =>
            commands.changeColumn({ type: `varchar(${String(Math.round(length))})` })
          }
        />
      ) : null}
    </>
  );
}

type Standard = keyof DiagramWords['dataStandards'];
/** What a column can hold by itself, where that is one of a few. */
function standardsFor(type: string, isKey: boolean): readonly Standard[] | undefined {
  const word = typeWord(type);
  if (word === 'boolean') return ['', 'true', 'false'];
  if (word === 'date') return ['', 'CURRENT_DATE'];
  if (/^(?:timestamp|datetime)/u.test(word)) return ['', 'CURRENT_TIMESTAMP'];
  return WHOLE.has(word) && isKey ? ['', COUNTS_UP] : undefined;
}
const QUOTED = /^'(?<text>(?:[^']|'')*)'$/u;
/** A text without the signs that SQL has around it. */
const bareOf = (standard: string): string =>
  QUOTED.exec(standard)?.groups?.['text']?.replaceAll("''", "'") ?? standard;
const isNumber = (type: string): boolean =>
  WHOLE.has(typeWord(type)) || /^(?:decimal|double|real|float)/u.test(typeWord(type));

/** What a column holds when nothing is given. */
export function StandardRow(props: ColumnProps & { isKey: boolean }) {
  const { commands, words, type, standard, isKey } = props;
  const set = (to: string): void => commands.changeColumn({ standard: to });
  const offered = standardsFor(type, isKey);
  if (offered === undefined)
    return (
      <TextRow
        label={words.dataStandard}
        value={bareOf(standard)}
        mayBeEmpty
        onChange={(to) => {
          if (isNumber(type)) {
            if (to === '' || Number.isFinite(Number(to))) set(to);
          } else set(to === '' || QUOTED.test(to) ? to : `'${to.replaceAll("'", "''")}'`);
        }}
      />
    );
  const found = offered.find((one) => one.toLowerCase() === standard.toLowerCase());
  return (
    <ChooseRow
      label={words.dataStandard}
      value={found ?? standard}
      options={[
        ...offered.map((one) => [one, words.dataStandards[one]] as const),
        ...(found === undefined ? [[standard, standard] as const] : []),
      ]}
      onChange={set}
    />
  );
}
