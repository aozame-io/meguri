/** @jsxImportSource #jsx */
/** What can be put around the chosen shapes, in both menus. */
import type { Stage } from '@meguri-dev/core';
import { SECTION } from '@meguri-dev/core/internal';

import { MenuItem } from '#najimu-ui';

import { keysOf } from './keyNames';
import type { DiagramWords } from './words';

type AroundProps = { commands: Stage['commands'] | undefined; words: DiagramWords };

export function AroundItems({ commands, words }: AroundProps) {
  return (
    <>
      {commands?.canStack() === true ? (
        <MenuItem
          title={words.makeStack}
          {...keysOf('makeStack')}
          onClick={() => commands.stack()}
        />
      ) : null}
      {commands?.canSection() === true ? (
        <MenuItem
          title={words.makeSection}
          onClick={() => commands.section(words.shapeNames[SECTION] ?? '')}
        />
      ) : null}
    </>
  );
}
