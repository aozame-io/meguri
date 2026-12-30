/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { MenuItem, MenuSeparator } from '#najimu-ui';

import { clipping } from './clipping';
import type { ItemsProps } from './drawingMenu';
import { keysOf } from './keyNames';

/** The menu of the drawing where only tables are drawn. */
export function TableItems(props: ItemsProps) {
  const { stage, words, asked } = props;
  const { editor, commands } = stage;
  const { copy, paste } = clipping(props);
  const isNone = editor.selection().length === 0;
  return (
    <>
      {isNone ? (
        <MenuItem title={words.addTable} onClick={() => commands.addTable(asked?.at)} />
      ) : (
        <>
          <MenuItem
            title={words.duplicate}
            {...keysOf('duplicate')}
            onClick={() => commands.duplicate()}
          />
          <MenuItem title={words.copy} {...keysOf('copy')} onClick={() => void copy()} />
        </>
      )}
      <MenuItem title={words.paste} {...keysOf('paste')} onClick={() => void paste()} />
      <MenuItem title={words.pointOut} {...keysOf('pointOut')} onClick={props.onPoint} />
      <MenuSeparator />
      {isNone ? (
        <MenuItem title={words.fit} {...keysOf('fit')} onClick={() => commands.fit()} />
      ) : (
        <MenuItem title={words.remove} {...keysOf('remove')} onClick={() => commands.remove()} />
      )}
    </>
  );
}
