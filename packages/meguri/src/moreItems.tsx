/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
/** What few look for in the menu of the drawing: its last item leads there, and the window that finds actions knows it too. */
import type { Editor } from '@meguri-dev/core';

import { MenuItem, MenuSeparator } from '#najimu-ui';

import { AroundItems } from './aroundItems';
import { copyPicture } from './downloads';
import type { ItemsProps } from './drawingMenu';
import { keysOf } from './keyNames';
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

/** Leads to the others. */
export function MoreItem({ words, onMore }: ItemsProps) {
  return <MenuItem title={words.moreDeeds} onClick={onMore} />;
}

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

/** With nothing chosen. */
export function MoreOfPage({ stage: { editor, commands }, words }: ItemsProps) {
  return (
    <>
      <MenuItem title={words.selectShapes} onClick={() => commands.selectKind('shape')} />
      <MenuItem title={words.selectLines} onClick={() => commands.selectKind('line')} />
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
    </>
  );
}

/** For what is chosen. */
export function MoreOfThings(props: ItemsProps) {
  const { commands } = props.stage;
  const { words } = props;
  return (
    <>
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
      <PictureItem {...props} />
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
    </>
  );
}
