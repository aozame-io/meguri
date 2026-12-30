/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';
import { ALIKE } from '@meguri-dev/core/internal';

import { LayersIcon } from '#icons';
import { Menu, MenuItem, MenuSeparator } from '#najimu-ui';

import { AroundItems } from './aroundItems';
import { keysOnceOn } from './keyNames';
import type { DiagramWords } from './words';

type ArrangeMenuProps = { stage: Stage | undefined; words: DiagramWords };
/** What is done with the chosen things among the others. */
export function ArrangeMenu({ stage, words }: ArrangeMenuProps) {
  const commands = stage?.commands;
  const count = stage?.editor.selection().length ?? 0;
  const nothing = count === 0;
  return (
    <Menu label={words.arrange} icon={<LayersIcon />}>
      <MenuItem
        title={words.toFront}
        {...keysOnceOn(stage, 'toFront')}
        disabled={nothing}
        onClick={() => commands?.arrange('front')}
      />
      <MenuItem
        title={words.forward}
        {...keysOnceOn(stage, 'forward')}
        disabled={nothing}
        onClick={() => commands?.arrange('forward')}
      />
      <MenuItem
        title={words.backward}
        {...keysOnceOn(stage, 'backward')}
        disabled={nothing}
        onClick={() => commands?.arrange('backward')}
      />
      <MenuItem
        title={words.toBack}
        {...keysOnceOn(stage, 'toBack')}
        disabled={nothing}
        onClick={() => commands?.arrange('back')}
      />
      {nothing && commands?.hasLocked() !== true ? null : <MenuSeparator />}
      {count < 2 ? null : (
        <MenuItem
          title={words.group}
          {...keysOnceOn(stage, 'group')}
          onClick={() => commands?.group()}
        />
      )}
      {commands?.canMask() === true ? (
        <MenuItem title={words.mask} onClick={() => commands.mask()} />
      ) : null}
      {commands?.hasMask() === true ? (
        <MenuItem title={words.unmask} onClick={() => commands.unmask()} />
      ) : null}
      <AroundItems commands={commands} words={words} />
      {commands?.canMakeComponent() === true ? (
        <MenuItem
          title={words.makeComponent}
          {...keysOnceOn(stage, 'makeComponent')}
          onClick={() => commands.makeComponent()}
        />
      ) : null}
      {commands?.hasGroup() === true ? (
        <MenuItem
          title={words.ungroup}
          {...keysOnceOn(stage, 'ungroup')}
          onClick={() => commands.ungroup()}
        />
      ) : null}
      {nothing ? null : (
        <>
          <MenuItem title={words.flipAcross} onClick={() => commands?.flip('x')} />
          <MenuItem title={words.flipDown} onClick={() => commands?.flip('y')} />
          <MenuItem title={words.scaleWith} onClick={() => commands?.scaleWith(true)} />
          <MenuItem
            title={words.copyLook}
            {...keysOnceOn(stage, 'copyLook')}
            onClick={() => commands?.copyLook()}
          />
        </>
      )}
      {!nothing && commands?.hasLook() === true ? (
        <MenuItem
          title={words.pasteLook}
          {...keysOnceOn(stage, 'pasteLook')}
          onClick={() => commands.pasteLook()}
        />
      ) : null}
      {nothing ? null : (
        <MenuItem
          title={words.lock}
          {...keysOnceOn(stage, 'lock')}
          onClick={() => commands?.lock()}
        />
      )}
      {commands?.hasLocked() === true ? (
        <MenuItem title={words.unlockAll} onClick={() => commands.unlockAll()} />
      ) : null}
      {nothing ? null : (
        <>
          <MenuSeparator />
          {ALIKE.map((by) => (
            <MenuItem
              key={by}
              title={words.selectAlike[by]}
              onClick={() => commands?.selectAlike(by)}
            />
          ))}
        </>
      )}
    </Menu>
  );
}
