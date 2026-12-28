/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** Where something is put together: the drawing with as much room as there is, and beside it panes that can be closed. */
import { PlusIcon, CloseIcon } from '@najimu/icons/preact';
import { Button, Card, Muted, Stack, ToolButton } from '@najimu/ui/preact';
import type { Canvas, StepKind } from 'meguri/preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';

import { Bar } from './bar';
import { useNarrow } from './narrow';
import { Palette } from './palette';
import { usePanes } from './settings';
import { say } from './words';

type Props = {
  canvas: Canvas;
  kinds: readonly StepKind[];
  /** What a kind is for. */
  lookOf: (kind: string) => string | undefined;
  reset: string;
  onReset: () => void;
  settings: ComponentChildren;
  /** The drawing. */
  children: ComponentChildren;
};
export function Maker({ canvas, kinds, lookOf, reset, onReset, settings, children }: Props) {
  const isNarrow = useNarrow();
  const [{ parts, side }, setPanes] = usePanes();
  const [isOpened, setIsOpened] = useState(false);
  const [looked, setLooked] = useState<string>();
  const { chosen, add, stage } = canvas;
  const chosenId = chosen?.id;
  useEffect(() => {
    if (chosenId !== undefined) setLooked(undefined);
  }, [chosenId]);
  // On a phone the settings come with what they are for, and leave with it
  const hasSettings = isNarrow ? isOpened || chosen !== undefined : side;
  const kind = kinds.find(({ name }) => name === looked);
  const look = kind && lookOf(kind.name);
  return (
    <div
      className={['maker', ...(parts ? ['parted'] : []), ...(hasSettings ? ['sided'] : [])].join(
        ' ',
      )}
    >
      {parts ? (
        <Palette
          canvas={canvas}
          kinds={kinds}
          looked={looked}
          onLook={(name) => {
            canvas.choose();
            setLooked(name === looked ? undefined : name);
          }}
        />
      ) : null}
      <div className="stage">
        <Bar
          canvas={canvas}
          reset={reset}
          onReset={onReset}
          hasParts={parts}
          hasSettings={hasSettings}
          onParts={() => {
            setLooked(undefined);
            setPanes({ parts: !parts, side });
          }}
          onSettings={() => {
            if (!isNarrow) setPanes({ parts, side: !side });
            else if (hasSettings) {
              canvas.choose();
              setIsOpened(false);
            } else setIsOpened(true);
          }}
        />
        <div className="room">
          {children}
          {kind !== undefined && look !== undefined && (
            <div className="look">
              <Card
                level={2}
                title={kind.title}
                actions={
                  <ToolButton
                    icon={<CloseIcon />}
                    label={say('Close', '閉じる')}
                    onClick={() => setLooked(undefined)}
                  />
                }
              >
                <Stack gap="m">
                  <Muted>{look}</Muted>
                  <Button
                    tone="primary"
                    onClick={() => {
                      add(kind.name);
                      setLooked(undefined);
                      stage?.focus();
                    }}
                  >
                    <PlusIcon />
                    {say('Add it', '追加')}
                  </Button>
                </Stack>
              </Card>
            </div>
          )}
        </div>
      </div>
      {hasSettings ? <div className="settings">{settings}</div> : null}
    </div>
  );
}
