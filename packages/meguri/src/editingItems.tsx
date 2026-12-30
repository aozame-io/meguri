/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';

import { MenuItem, MenuSeparator } from '#najimu-ui';

import { clipping } from './clipping';
import type { ItemsProps } from './drawingMenu';
import { keysOf } from './keyNames';
import { MeaningItems } from './meaningPart';
import { MoreItem, MoreOfPage, MoreOfThings } from './moreItems';
import type { DiagramWords } from './words';

export function LinkItem({ commands, only, words }: OnlyProps) {
  return only !== undefined && commands.hasLink(only) ? (
    <MenuItem title={words.openLink} onClick={() => void commands.follow(only)} />
  ) : null;
}
type OnlyProps = { commands: Commands; only: string | undefined; words: DiagramWords };

/** The menu of the drawing where it can be edited. */
export function EditingItems(props: ItemsProps) {
  const { stage, words, which } = props;
  const { editor, commands } = stage;
  const [only, second] = editor.selection();
  const More = only === undefined ? MoreOfPage : MoreOfThings;
  if (which === 'rest') return <More {...props} />;
  const more = which === 'all' ? <More {...props} /> : <MoreItem {...props} />;
  const { copy, paste } = clipping(props);
  const pasteItem = (
    <MenuItem
      title={words.paste}
      {...keysOf('paste')}
      onClick={() => {
        void paste();
      }}
    />
  );
  if (only === undefined)
    return (
      <>
        {pasteItem}
        <MenuSeparator />
        <MenuItem
          title={words.selectAll}
          {...keysOf('selectAll')}
          onClick={() => commands.selectAll()}
        />
        {commands.hasLocked() ? (
          <MenuItem title={words.unlockAll} onClick={() => commands.unlockAll()} />
        ) : null}
        <MenuSeparator />
        <MenuItem title={words.pointOut} {...keysOf('pointOut')} onClick={props.onPoint} />
        {props.onComment === undefined ? null : (
          <MenuItem title={words.addComment} onClick={props.onComment} />
        )}
        <MenuItem title={words.fit} {...keysOf('fit')} onClick={() => commands.fit()} />
        <MenuItem title={words.findAction} {...keysOf('findAction')} onClick={props.actions.find} />
        <MenuSeparator />
        {more}
      </>
    );
  const chosen = editor.chosen();
  const isGroup = chosen.some((thing) => thing.kind === 'shape' && thing.shape === 'group');
  return (
    <>
      {second === undefined && !isGroup ? (
        <MenuItem
          title={words.editTextOf}
          {...keysOf('editText')}
          onClick={() => commands.type(only)}
        />
      ) : null}
      {second === undefined ? <LinkItem commands={commands} only={only} words={words} /> : null}
      {second === undefined && chosen[0]?.kind === 'line' ? (
        <MenuItem title={words.turnAround} onClick={() => commands.turnAround()} />
      ) : null}
      {props.onForms !== undefined && commands.canReform() ? (
        <MenuItem title={words.changeForm} onClick={props.onForms} />
      ) : null}
      <MeaningItems commands={commands} words={words} />
      <MenuItem
        title={words.cut}
        {...keysOf('cut')}
        onClick={() => {
          void copy(() => commands.remove());
        }}
      />
      <MenuItem title={words.copy} {...keysOf('copy')} onClick={() => void copy()} />
      {pasteItem}
      <MenuItem
        title={words.duplicate}
        {...keysOf('duplicate')}
        onClick={() => commands.duplicate()}
      />
      <MenuItem title={words.remove} {...keysOf('remove')} onClick={() => commands.remove()} />
      <MenuSeparator />
      <MenuItem
        title={words.toFront}
        {...keysOf('toFront')}
        onClick={() => commands.arrange('front')}
      />
      <MenuItem
        title={words.toBack}
        {...keysOf('toBack')}
        onClick={() => commands.arrange('back')}
      />
      {second === undefined ? null : (
        <MenuItem title={words.group} {...keysOf('group')} onClick={() => commands.group()} />
      )}
      {commands.hasGroup() ? (
        <MenuItem title={words.ungroup} {...keysOf('ungroup')} onClick={() => commands.ungroup()} />
      ) : null}
      <MenuItem title={words.lock} {...keysOf('lock')} onClick={() => commands.lock()} />
      <MenuSeparator />
      <MenuItem title={words.pointOut} {...keysOf('pointOut')} onClick={props.onPoint} />
      {props.onComment === undefined ? null : (
        <MenuItem title={words.addComment} onClick={props.onComment} />
      )}
      {more}
    </>
  );
}
