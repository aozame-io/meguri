/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Exported, Shape } from '@meguri-dev/core';
import { MOST_EXPORTS, patched, soundExports } from '@meguri-dev/core/internal';

import { PlusIcon, TrashIcon } from '#icons';
import { Button, Heading, ToolButton } from '#najimu-ui';

import { ChooseRow } from './fields';
import type { SomeProps } from './formatParts';
import { restIf } from './rest';

import s from './panel.module.css';

const CHOICES = ['png 1', 'png 2', 'png 3', 'png 4', 'svg 1'] as const;
const keyOf = ({ kind, scale }: Exported): string => `${kind} ${String(scale)}`;
const titleOf = ({ kind, scale }: Exported): string =>
  kind === 'svg' ? 'SVG' : `PNG ${String(scale)}×`;
const exportOf = (key: string): Exported => {
  const [kind, scale] = key.split(' ');
  return { kind: kind === 'svg' ? 'svg' : 'png', scale: Number(scale) };
};

type ExportPartProps = SomeProps & { shape: Shape; onDownload: () => void };

/** The pictures that the chosen shapes are exported as. */
export function ExportPart({ editor, words, ids, shape, onDownload }: ExportPartProps) {
  const { exports = [] } = shape;
  const set = (next: readonly Exported[]): void => {
    editor.edit((page) =>
      patched(page, ids, (thing) =>
        thing.kind === 'shape' ? { ...thing, exports: soundExports(next) } : thing,
      ),
    );
  };
  const known = new Set(exports.map(keyOf));
  const free = CHOICES.find((key) => !known.has(key));
  return (
    <section className={s['part']} aria-label={words.exports} {...restIf(exports.length === 0)}>
      <div className={s['head']}>
        <Heading level={3} className={s['title']}>
          {words.exports}
        </Heading>
        {free === undefined || exports.length >= MOST_EXPORTS ? null : (
          <ToolButton
            icon={<PlusIcon />}
            label={words.addExport}
            onClick={() => set([...exports, exportOf(free)])}
          />
        )}
      </div>
      {exports.map((one, i) => {
        const now = keyOf(one);
        // A file may ask for another size than those that are offered
        const all = new Set([...CHOICES.filter((key) => !known.has(key) || key === now), now]);
        return (
          <div key={now} className={s['layer']}>
            <ChooseRow
              label={words.exportAs(i + 1)}
              value={now}
              options={[...all].map((key) => [key, titleOf(exportOf(key))] as const)}
              onChange={(key) => set(exports.with(i, exportOf(key)))}
            />
            <ToolButton
              icon={<TrashIcon />}
              label={words.removeExport(i + 1)}
              onClick={() => set(exports.toSpliced(i, 1))}
            />
          </div>
        );
      })}
      {exports.length === 0 ? null : (
        <Button size="s" onClick={onDownload}>
          {words.downloadExports}
        </Button>
      )}
    </section>
  );
}
