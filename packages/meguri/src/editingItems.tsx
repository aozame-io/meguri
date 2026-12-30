/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Editor } from '@meguri-dev/core';

import { MenuItem, MenuSeparator } from '#najimu-ui';

import { AroundItems } from './aroundItems';
import { clipping } from './clipping';
import { copyPicture } from './downloads';
import type { ItemsProps } from './drawingMenu';
import { keysOf } from './keyNames';
import { MeaningItems } from './meaningPart';
import type { DiagramWords } from './words';

export function PictureItem({ stage, words, onFailed }: ItemsProps) {
  const copy = async (): Promise<void> => onFailed(await copyPicture(stage));
  return (
    <MenuItem
      title={words.copyPicture}
      onClick={() => {
        void copy();
      }}
    />
  );
}

export function LinkItem({ commands, only, words }: OnlyProps) {
  return only !== undefined && commands.hasLink(only) ? (
    <MenuItem title={words.openLink} onClick={() => void commands.follow(only)} />
  ) : null;
}
type OnlyProps = { commands: Commands; only: string | undefined; words: DiagramWords };

/** The places of the shape that lines are fixed to, where it was pressed. */
function PortItems({ stage: { commands }, words, asked }: ItemsProps) {
  const at = asked?.at;
  const isThere = at && commands.hasPort(at);
  return (
    <>
      {at === undefined || isThere === undefined ? null : isThere ? (
        <MenuItem title={words.removePort} onClick={() => commands.removePort(at)} />
      ) : (
        <MenuItem title={words.addPort} onClick={() => commands.addPort(at)} />
      )}
      {commands.hasOwnPorts() ? (
        <MenuItem title={words.resetPorts} onClick={() => commands.resetPorts()} />
      ) : null}
    </>
  );
}

/** The other ways to see the drawing. In one of them, its item leads back. */
function SeenItems({ editor, words }: { editor: Editor; words: DiagramWords }) {
  const now = editor.state().seenAs;
  return SEEN_AS.map((how) => (
    <MenuItem
      key={how}
      title={now === how ? words.seePlain : words.seeAs[how]}
      {...(how === 'outlines' && keysOf('outlines'))}
      onClick={() => editor.set({ seenAs: now === how ? undefined : how })}
    />
  ));
}
const SEEN_AS = ['outlines', 'dots'] as const;

/** The menu of the drawing where it can be edited. */
export function EditingItems(props: ItemsProps) {
  const { stage, words } = props;
  const { editor, commands } = stage;
  const [only, second] = editor.selection();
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
        <MenuItem title={words.selectShapes} onClick={() => commands.selectKind('shape')} />
        <MenuItem title={words.selectLines} onClick={() => commands.selectKind('line')} />
        {commands.hasLocked() ? (
          <MenuItem title={words.unlockAll} onClick={() => commands.unlockAll()} />
        ) : null}
        <MenuSeparator />
        {commands.hasStandard() ? (
          <MenuItem title={words.clearStandard} onClick={() => commands.clearStandard()} />
        ) : null}
        <MenuItem
          title={commands.hasRulers() ? words.hideRulers : words.showRulers}
          {...keysOf('rulers')}
          onClick={() => commands.showRulers(!commands.hasRulers())}
        />
        <SeenItems editor={editor} words={words} />
        <MenuItem
          title={words.hidePanels}
          {...keysOf('bare')}
          onClick={() => editor.set({ bare: true })}
        />
        <MenuItem title={words.pointOut} {...keysOf('pointOut')} onClick={props.onPoint} />
        {props.onComment === undefined ? null : (
          <MenuItem title={words.addComment} onClick={props.onComment} />
        )}
        <MenuItem title={words.fit} {...keysOf('fit')} onClick={() => commands.fit()} />
        <MenuItem title={words.findAction} {...keysOf('findAction')} onClick={props.actions.find} />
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
      <MenuItem title={words.pointOut} {...keysOf('pointOut')} onClick={props.onPoint} />
      {props.onComment === undefined ? null : (
        <MenuItem title={words.addComment} onClick={props.onComment} />
      )}
      <PictureItem {...props} />
      {pasteItem}
      <MenuItem
        title={words.duplicate}
        {...keysOf('duplicate')}
        onClick={() => commands.duplicate()}
      />
      <MenuItem title={words.remove} {...keysOf('remove')} onClick={() => commands.remove()} />
      <MenuSeparator />
      <MenuItem
        title={words.copyLook}
        {...keysOf('copyLook')}
        onClick={() => commands.copyLook()}
      />
      {commands.hasLook() ? (
        <MenuItem
          title={words.pasteLook}
          {...keysOf('pasteLook')}
          onClick={() => commands.pasteLook()}
        />
      ) : null}
      <MenuItem title={words.selectAlike.look} onClick={() => commands.selectAlike('look')} />
      {commands.hasMatching() ? (
        <MenuItem
          title={words.selectMatching}
          {...keysOf('selectMatching')}
          onClick={() => commands.selectMatching()}
        />
      ) : null}
      <MenuItem
        title={words.selectOthers}
        {...keysOf('selectOthers')}
        onClick={() => commands.selectOthers()}
      />
      <MenuItem title={words.styleAsText} opens={props.styleId} onClick={props.onStyle} />
      {commands.canSetStandard() ? (
        <MenuItem title={words.setStandard} onClick={() => commands.setStandard()} />
      ) : null}
      {commands.canFitText() ? (
        <MenuItem title={words.fitText} {...keysOf('fitText')} onClick={() => commands.fitText()} />
      ) : null}
      <PortItems {...props} />
      <MenuSeparator />
      {commands.hasHome() ? (
        <MenuItem
          title={words.selectHome}
          {...keysOf('selectHome')}
          onClick={() => commands.chooseHome()}
        />
      ) : null}
      {commands.hasTrunk() ? (
        <>
          <MenuItem
            title={words.addChild}
            {...keysOf('addChild')}
            onClick={() => commands.addChild()}
          />
          <MenuItem
            title={words.addSibling}
            {...keysOf('addSibling')}
            onClick={() => commands.addSibling()}
          />
        </>
      ) : null}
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
      {commands.canMask() ? <MenuItem title={words.mask} onClick={() => commands.mask()} /> : null}
      {commands.hasMask() ? (
        <MenuItem title={words.unmask} onClick={() => commands.unmask()} />
      ) : null}
      <AroundItems commands={commands} words={words} />
      {commands.canMakeComponent() ? (
        <MenuItem
          title={words.makeComponent}
          {...keysOf('makeComponent')}
          onClick={() => commands.makeComponent()}
        />
      ) : null}
      <MenuItem title={words.lock} {...keysOf('lock')} onClick={() => commands.lock()} />
    </>
  );
}
