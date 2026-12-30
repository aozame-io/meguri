/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Shape } from '@meguri-dev/core';
import { anchorHome, withAnchor } from '@meguri-dev/core/internal';

import { Heading } from '#najimu-ui';

import { ChooseRow } from './fields';
import type { SomeProps } from './formatParts';

import s from './panel.module.css';

const ANCHORS = ['end', 'both', 'center', 'scale'] as const;

/** Which sides of its container a shape is held to when that gets another size. */
export function AnchorPart({ editor, words, ids, shape }: SomeProps & { shape: Shape }) {
  if (anchorHome(editor.scene().family, shape) === undefined) return null;
  const rows = [
    { axis: 'x', label: words.anchorX, names: words.anchorsX },
    { axis: 'y', label: words.anchorY, names: words.anchorsY },
  ] as const;
  return (
    <section className={s['part']} aria-label={words.anchor}>
      <Heading level={3} className={s['title']}>
        {words.anchor}
      </Heading>
      {rows.map(({ axis, label, names }) => (
        <ChooseRow
          key={axis}
          label={label}
          value={shape.anchors?.[axis] ?? 'start'}
          options={(['start', ...ANCHORS] as const).map((to) => [to, names[to]] as const)}
          onChange={(to) => {
            const now = ANCHORS.find((one) => one === to);
            editor.edit((page) => withAnchor(page, ids, axis, now));
          }}
        />
      ))}
    </section>
  );
}
