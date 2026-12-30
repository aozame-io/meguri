/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';
import { type LayoutName, layoutsHere, type LayoutSpace } from '@meguri-dev/core/internal';

import { useState } from '#jsx';
import { Choice, ToolButton } from '#najimu-ui';

import { NumberRow } from './fields';
import { Fold } from './fold';
import type { PanelProps } from './formatParts';
import { restIf } from './rest';

import s from './panel.module.css';

/** The middles of the small boxes in each drawing, and the lines between them. */
const DRAWINGS: Readonly<
  Record<LayoutName, { boxes: readonly [number, number][]; lines: string }>
> = {
  down: {
    boxes: [
      [8, 3],
      [3.5, 13],
      [12.5, 13],
    ],
    lines: 'M8 4v4M3.5 12V8h9v4',
  },
  right: {
    boxes: [
      [3, 8],
      [13, 3.5],
      [13, 12.5],
    ],
    lines: 'M4 8h4M12 3.5H8v9h4',
  },
  tree: {
    boxes: [
      [8, 2.5],
      [3.5, 8],
      [12.5, 8],
      [12.5, 13.5],
    ],
    lines: 'M8 2.5L3.5 8M8 2.5L12.5 8v5',
  },
  treeRight: {
    boxes: [
      [3, 8],
      [8, 3.5],
      [8, 12.5],
      [13, 12.5],
    ],
    lines: 'M3 8l5-4.5M3 8l5 4.5h5',
  },
  chart: {
    boxes: [
      [5, 2.5],
      [11, 7.5],
      [11, 13],
    ],
    lines: 'M4 3v10h6M4 7.5h6',
  },
  mind: {
    boxes: [
      [8, 8],
      [2.5, 3.5],
      [2.5, 12.5],
      [13.5, 3.5],
      [13.5, 12.5],
    ],
    lines: 'M2.5 3.5L13.5 12.5M2.5 12.5L13.5 3.5',
  },
  radial: {
    boxes: [
      [8, 8],
      [8, 2.5],
      [2.8, 12],
      [13.2, 12],
    ],
    lines: 'M8 8V3M8 8l-5 4M8 8l5 4',
  },
  circle: {
    boxes: [
      [8, 2.5],
      [13.5, 8],
      [8, 13.5],
      [2.5, 8],
    ],
    lines: 'M8 2.5A5.5 5.5 0 0 1 8 13.5A5.5 5.5 0 0 1 8 2.5',
  },
  organic: {
    boxes: [
      [3, 4],
      [6.5, 9],
      [13, 6],
      [10.5, 13],
    ],
    lines: 'M3 4l3.5 5L13 6M6.5 9l4 4',
  },
  neat: {
    boxes: [
      [3.5, 4],
      [12.5, 4],
      [3.5, 12],
      [12.5, 12],
    ],
    lines: 'M8 1v14M1 8h14',
  },
  apart: {
    boxes: [
      [5.5, 5.5],
      [10.5, 10.5],
    ],
    lines: 'M3 5.5V3h2.5M13 10.5V13h-2.5',
  },
  lines: {
    boxes: [
      [3, 3.5],
      [13, 12.5],
    ],
    lines: 'M4 3.5h8.5v8M4 5.5v7h7',
  },
};

function LayoutIcon({ name }: { name: LayoutName }) {
  const { boxes, lines } = DRAWINGS[name];
  return (
    <svg width="1em" height="1em" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d={lines} fill="none" stroke="currentColor" />
      {boxes.map(([x, y]) => (
        <rect
          key={`${String(x)} ${String(y)}`}
          x={x - 2}
          y={y - 1.5}
          width={4}
          height={3}
          rx={0.5}
        />
      ))}
    </svg>
  );
}

/** Finds places for the chosen shapes by the lines between them; with none chosen, for the whole layer. */
export function LayoutPart({ editor, commands, words }: PanelProps & { commands: Commands }) {
  const [space, setSpace] = useState(commands.layoutSpace());
  const change = (by: Partial<LayoutSpace>): void => {
    commands.setLayoutSpace(by);
    setSpace(commands.layoutSpace());
  };
  if (commands.inLayout() < 2) return null;
  // Few slides have a diagram on them, and it is offered for that once its shapes are chosen
  const isRest = editor.page().slide !== undefined && editor.selection().length === 0;
  return (
    <section className={s['part']} aria-label={words.layout} {...restIf(isRest)}>
      <Fold isNear editor={editor} title={words.layout} isSet={editor.selection().length === 0}>
        <div className={s['tools']}>
          {layoutsHere().map((name) => (
            <span
              key={name}
              onPointerEnter={() => commands.foresee(name)}
              onPointerLeave={() => commands.foresee(undefined)}
            >
              <ToolButton
                icon={<LayoutIcon name={name} />}
                label={words.layouts[name]}
                onClick={() => {
                  commands.foresee(undefined);
                  commands.layOut(name);
                }}
              />
            </span>
          ))}
        </div>
        <NumberRow
          label={words.layoutGap}
          value={space.gap}
          min={0}
          max={1000}
          step={10}
          onChange={(gap) => change({ gap })}
        />
        <Choice
          type="checkbox"
          checked={space.isTurned}
          onChange={(isTurned: boolean) => change({ isTurned })}
        >
          {words.layoutTurned}
        </Choice>
      </Fold>
    </section>
  );
}
