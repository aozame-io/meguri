/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';

import { TypeIcon } from '#icons';
import { ToolButton } from '#najimu-ui';

import { HandIcon } from './handIcon';
import { ShapeIcon } from './shapeIcon';
import type { DiagramWords } from './words';

const TOOLS = [
  ['frame', 'F'],
  ['rectangle', 'R'],
  ['ellipse', 'O'],
  ['text', 'T'],
] as const;

/** The shapes that are drawn from corner to corner. The key beside the name tells them from those of the list. */
export const ShapeTools = ({ stage, words }: { stage: Stage | undefined; words: DiagramWords }) =>
  TOOLS.map(([shape, key]) => (
    <ToolButton
      key={shape}
      icon={
        shape === 'text' ? (
          <TypeIcon />
        ) : shape === 'frame' ? (
          <HandIcon of="frame" />
        ) : (
          <ShapeIcon shape={shape} />
        )
      }
      label={`${words.shapeNames[shape] ?? shape} (${key})`}
      pressed={stage?.editor.state().tool === shape}
      onClick={() => stage?.editor.set({ tool: shape })}
    />
  ));
