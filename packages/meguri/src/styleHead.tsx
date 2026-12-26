/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';

import { TrashIcon } from '#icons';
import type { ReactNode } from '#jsx';
import { ToolButton } from '#najimu-ui';

import { NameField } from './nameField';
import type { DiagramWords } from './words';

import s from './panel.module.css';

export type StyleProps = { commands: Commands; words: DiagramWords };

type HeadProps = StyleProps & { style: { id: string; name: string }; children?: ReactNode };
/** The name of a style, what belongs beside it, and the button that deletes it. */
export function StyleHead({ commands, words, style: { id, name }, children }: HeadProps) {
  return (
    <div className={s['layer']}>
      <NameField
        label={words.styleName(name)}
        name={name}
        onChange={(typed) => commands.renameStyle(id, typed)}
      />
      {children}
      <ToolButton
        icon={<TrashIcon />}
        label={words.removeStyle(name)}
        onClick={() => commands.removeStyle(id)}
      />
    </div>
  );
}
