/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Explorer, ThingId } from '@meguri-dev/core';
import { WAYS } from '@meguri-dev/core/internal';
import { createExplorer } from '@meguri-dev/core/later';

import { ArrowLeftIcon, MinusIcon, PlusIcon } from '#icons';
import { useEffect, useRef, useState } from '#jsx';
import { Button, DialogActions, Muted, Select, ToolButton, VisuallyHidden } from '#najimu-ui';

import { describe } from './describe';
import { valueOf, type FieldEvent } from './events';
import type { Began } from './exploreWindow';
import type { DiagramWords } from './words';

import s from './explore.module.css';

export type ExploredProps = {
  /** That of the window. */
  id: string;
  began: Began;
  words: DiagramWords;
  onShow: (id: ThingId) => void;
};

/** One shape with what the lines join it with. */
export function Explored({ id, began, words, onShow }: ExploredProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [explorer, setExplorer] = useState<Explorer | undefined>(undefined);
  const [, setTimes] = useState(0);
  // The words of the app may be others at each rendering
  const wordsRef = useRef(words);
  useEffect(() => {
    wordsRef.current = words;
  });
  useEffect(() => {
    const host = ref.current;
    if (host === null) return undefined;
    const made = createExplorer(host, {
      ...began,
      more: (count) => wordsRef.current.exploreLeft(count),
      onChange: () => setTimes((times: number) => times + 1),
    });
    setExplorer(made);
    return () => {
      made.destroy();
    };
  }, [began]);
  const now = explorer?.now();
  const levels = explorer?.levels() ?? 1;
  const counts = explorer?.counts() ?? { in: 0, out: 0 };
  const [chosen] = explorer?.stage.editor.selection() ?? [];
  return (
    <div className={s['explore']}>
      <div className={s['head']}>
        <ToolButton
          icon={<ArrowLeftIcon />}
          label={words.exploreBack}
          disabled={explorer?.canGoBack() !== true}
          onClick={() => explorer?.back()}
        />
        <span className={s['name']} role="status">
          <strong>{now?.name ?? ''}</strong>{' '}
          <Muted>{words.exploreCounts(counts.in, counts.out)}</Muted>
        </span>
        <span className={s['levels']}>
          <ToolButton
            icon={<MinusIcon />}
            label={words.exploreLess}
            disabled={levels < 2}
            onClick={() => explorer?.setLevels(levels - 1)}
          />
          <span role="status">{words.exploreLevels(levels)}</span>
          <ToolButton
            icon={<PlusIcon />}
            label={words.exploreMore}
            disabled={explorer?.canGrow() !== true}
            onClick={() => explorer?.setLevels(levels + 1)}
          />
        </span>
        <span className={s['way']}>
          <Select
            aria-label={words.exploreWay}
            value={explorer?.way() ?? 'both'}
            onChange={(event: FieldEvent) => {
              const way = WAYS.find((one) => one === valueOf(event));
              if (way !== undefined) explorer?.setWay(way);
            }}
          >
            {WAYS.map((way) => (
              <option key={way} value={way}>
                {words.exploreWays[way]}
              </option>
            ))}
          </Select>
        </span>
      </div>
      <div className={s['room']}>
        {/* The drawing is put in here by the explorer of @meguri-dev/core: nothing is drawn inside */}
        <div
          ref={ref}
          className="meguri-canvas"
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the drawing takes the keyboard: it goes through the shapes, and Enter follows one
          tabIndex={0}
          role="application"
          aria-label={words.canvas}
        />
      </div>
      <VisuallyHidden status>
        {explorer === undefined || chosen === undefined || chosen === now?.id
          ? ''
          : describe(explorer.stage, words)}
      </VisuallyHidden>
      <DialogActions>
        <Button
          disabled={now === undefined}
          onClick={() => {
            if (now !== undefined) onShow(now.id);
          }}
        >
          {words.exploreShow}
        </Button>
        <Button closes={id}>{words.exploreClose}</Button>
      </DialogActions>
    </div>
  );
}
