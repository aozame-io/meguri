/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';
import type { ToolName } from '@meguri-dev/core/internal';

import { Menu, MenuItem } from '#najimu-ui';

import { HandIcon } from './handIcon';
import { keysOf } from './keyNames';
import type { DiagramWords } from './words';

import s from './drawTools.module.css';

type DrawProps = { stage: Stage | undefined; words: DiagramWords };
const TOOLS = ['eraser', 'lasso'] as const satisfies ToolName[];

/** The tools to draw with that are needed less often. */
export function DrawItems({ stage, words }: DrawProps) {
  return (
    <>
      {TOOLS.map((tool) => (
        <MenuItem
          key={tool}
          title={words[tool]}
          {...keysOf(tool)}
          checked={tool === stage?.editor.state().tool}
          onClick={() => stage?.editor.set({ tool })}
        />
      ))}
    </>
  );
}

/** The menu with them, which shows the one that is taken now. */
export function DrawTools({ stage, words }: DrawProps) {
  const now = TOOLS.find((tool) => tool === stage?.editor.state().tool);
  return (
    <span className={now === undefined ? undefined : s['on']}>
      <Menu
        label={now === undefined ? words.drawTools : `${words.drawTools}: ${words[now]}`}
        icon={<HandIcon of={now ?? 'eraser'} />}
      >
        <DrawItems stage={stage} words={words} />
      </Menu>
    </span>
  );
}
