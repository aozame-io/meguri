/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';
import type { ToolName } from '@meguri-dev/core/internal';

import { LineIcon, MoveIcon, PencilIcon, PointerIcon } from '#icons';
import { useLayoutEffect, useRef } from '#jsx';
import { ToolButton, ToolSeparator } from '#najimu-ui';

import { FreehandIcon } from './handIcon';
import { HandTools } from './handTools';
import { ShapeTools } from './shapeTools';
import type { DiagramWords } from './words';

import s from './drawTools.module.css';

export type DrawToolsProps = {
  stage: Stage | undefined;
  words: DiagramWords;
  readOnly: boolean;
  /** Whether there is more to draw than the steps of the app. */
  mayDraw: boolean;
  /** Without room for all: a finger is a hand already, and the shapes come from the list. */
  narrow: boolean;
};
/** What a press on the drawing does. */
export function DrawTools({ stage, words, readOnly, mayDraw, narrow }: DrawToolsProps) {
  const now = stage?.editor.state().tool ?? 'select';
  const tool = (name: ToolName, label: string, icon: typeof MoveIcon | typeof FreehandIcon) => {
    const Icon = icon;
    return (
      <ToolButton
        icon={<Icon />}
        label={label}
        pressed={now === name}
        onClick={() => stage?.editor.set({ tool: name })}
      />
    );
  };
  return (
    <>
      {tool('select', words.select, PointerIcon)}
      {narrow ? null : tool('hand', words.hand, MoveIcon)}
      {mayDraw && !narrow ? (
        <>
          <ToolSeparator />
          <ShapeTools stage={stage} words={words} />
          <ToolSeparator />
        </>
      ) : null}
      {readOnly ? null : tool('line', words.line, LineIcon)}
      {!mayDraw || (narrow && now !== 'pen') ? null : tool('pen', words.pen, PencilIcon)}
      {mayDraw && !(narrow && !readOnly && now !== 'freehand')
        ? tool('freehand', words.freehand, FreehandIcon)
        : null}
      {mayDraw && !narrow ? <HandTools stage={stage} words={words} /> : null}
    </>
  );
}

/** The same over the drawing, at the middle of its lower edge. */
export function ToolsOver({ stage, words, mayDraw }: Omit<DrawToolsProps, 'readOnly' | 'narrow'>) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const [own, host] = [ref.current, ref.current?.offsetParent];
    if (stage === undefined || own === null || !(host instanceof HTMLElement)) return undefined;
    stage.commands.cover(host.clientHeight - own.offsetTop);
    return () => stage.commands.cover(0);
  }, [stage]);
  return (
    <div ref={ref} className={s['over']} role="group" aria-label={words.drawTools}>
      <DrawTools stage={stage} words={words} readOnly={false} mayDraw={mayDraw} narrow={false} />
    </div>
  );
}
