/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';
import type { ToolName } from '@meguri-dev/core/internal';

import { Menu, MenuItem } from '#najimu-ui';

import { HandIcon } from './handIcon';
import { keysOnceOn } from './keyNames';
import type { DiagramWords } from './words';

import s from './handTools.module.css';

type DrawProps = { stage: Stage | undefined; words: DiagramWords };
const TOOLS = ['eraser', 'bucket', 'lasso'] as const satisfies ToolName[];

/** The tools to draw with that are needed less often. */
export function HandItems({ stage, words }: DrawProps) {
  return (
    <>
      {TOOLS.map((tool) => (
        <MenuItem
          key={tool}
          title={words[tool]}
          {...keysOnceOn(stage, tool)}
          checked={tool === stage?.editor.state().tool}
          onClick={() => stage?.editor.set({ tool })}
        />
      ))}
    </>
  );
}

/** The menu with them, which shows the one that is taken now. */
export function HandTools({ stage, words }: DrawProps) {
  const now = TOOLS.find((tool) => tool === stage?.editor.state().tool);
  return (
    <span className={now === undefined ? undefined : s['on']}>
      <Menu
        label={now === undefined ? words.handTools : `${words.handTools}: ${words[now]}`}
        icon={<HandIcon of={now ?? 'eraser'} />}
      >
        <HandItems stage={stage} words={words} />
      </Menu>
    </span>
  );
}
