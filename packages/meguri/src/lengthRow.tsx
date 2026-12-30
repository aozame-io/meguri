/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
/** A field for a number that can go by a length with a name. */
import type { Commands, Editor } from '@meguri-dev/core';
import { lengthsAt, lengthSeen, type LengthPart } from '@meguri-dev/core/internal';

import { HashIcon } from '#icons';
import { useState } from '#jsx';
import { Menu, MenuItem, MenuSeparator } from '#najimu-ui';

import { NumberRow, type NumberRowProps } from './fields';
import { NameField } from './nameField';
import type { DiagramWords } from './words';

import s from './panel.module.css';

const listed = ({ lengths = [] }: ReturnType<Commands['styles']>, kit = '') =>
  lengths.map(({ id, name, length }) => ({ id, name, title: `${name}${kit}`, length }));

type LengthRowProps = NumberRowProps & {
  editor: Editor;
  commands: Commands;
  words: DiagramWords;
  part: LengthPart;
};
/** Beside the number is a menu with the lengths that have a name. Typing another number lets go of the one that is chosen. */
export function LengthRow({ editor, commands, words, part, ...field }: LengthRowProps) {
  const [made, setMade] = useState<string | undefined>(undefined);
  const first = editor.chosen().find(({ kind }) => kind !== 'layer');
  if (first === undefined || first.kind === 'layer' || !lengthsAt(first).includes(part))
    return <NumberRow {...field} />;
  const now = first.styled?.[part];
  const own = commands.styles();
  const all = [
    ...listed(own),
    ...(editor.diagram().kits ?? []).flatMap(({ name, styles }) => listed(styles, ` (${name})`)),
  ];
  const chosen = all.find(({ id }) => id === now);
  const called = chosen === undefined ? words.lengthFor(field.label) : chosen.title;
  const make = (): void => {
    commands.makeStyle(part, words.lengthStyleName((own.lengths ?? []).length + 1));
    const one = editor.chosen().find(({ id }) => id === first.id);
    setMade(one?.styled?.[part]);
  };
  return (
    <>
      <div
        className={s['named-length']}
        data-named={chosen === undefined ? undefined : ''}
        data-offered={all.length === 0 ? undefined : ''}
      >
        <NumberRow {...field} />
        <Menu label={called} icon={<HashIcon />} align="end" size="s">
          {all.map(({ id, title, length }) => (
            <MenuItem
              key={id}
              title={title}
              keys={String(length)}
              checked={id === now}
              onClick={() => commands.applyStyle(part, id === now ? undefined : id)}
            />
          ))}
          {all.length === 0 || lengthSeen(first, part) === undefined ? null : <MenuSeparator />}
          {lengthSeen(first, part) === undefined ? null : (
            <MenuItem title={words.makeStyle} onClick={make} />
          )}
        </Menu>
      </div>
      {chosen !== undefined && chosen.id === made ? (
        <div className={s['length-name']}>
          <NameField
            begins
            label={words.styleName(chosen.name)}
            name={chosen.name}
            onChange={(name) => commands.renameStyle(chosen.id, name)}
          />
        </div>
      ) : null}
    </>
  );
}
