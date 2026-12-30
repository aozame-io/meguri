/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  isOnLine,
  layersOf,
  movedToLayer,
  ordered,
  removed,
  withLayer,
} from '@meguri-dev/core/internal';

import { EllipsisIcon } from '#icons';
import { Menu, MenuItem, MenuSeparator } from '#najimu-ui';

import { ChooseRow } from './fields';
import type { PanelProps, SomeProps } from './formatParts';
import { layerNameOf } from './layerName';

import s from './panel.module.css';

/** What is done with the layers of the page, above the list of what is on it. The marked one takes what is drawn next. */
export function LayerMenu({ editor, words }: PanelProps) {
  const layers = layersOf(editor.page());
  const now = editor.layer();
  const at = layers.findIndex(({ id }) => id === now);
  return (
    <Menu label={words.layerMenu} icon={<EllipsisIcon />} align="end">
      <MenuItem
        title={words.addLayer}
        onClick={() => {
          const made = withLayer(editor.page(), words.layerName(layers.length + 1));
          editor.edit(() => made.page);
          editor.set({ layer: made.id });
        }}
      />
      {layers.length < 2 ? null : (
        <>
          <MenuSeparator />
          <MenuItem
            title={words.layerUp}
            disabled={at === layers.length - 1}
            onClick={() => editor.edit((page) => ordered(page, [now], 'forward'))}
          />
          <MenuItem
            title={words.layerDown}
            disabled={at < 1}
            onClick={() => editor.edit((page) => ordered(page, [now], 'backward'))}
          />
          <MenuItem
            title={words.removeLayer}
            tone="danger"
            onClick={() => editor.edit((page) => removed(page, [now]))}
          />
        </>
      )}
    </Menu>
  );
}

/** Which layer the chosen things are on, where there is more than one. */
export function LayerRow({ editor, words, ids }: SomeProps) {
  const layers = layersOf(editor.page());
  const { family } = editor.scene();
  // A text on a line is where its line is
  let on = ids.flatMap((id) => family.byId.get(id) ?? []).find((thing) => !isOnLine(family, thing));
  // oxlint-disable-next-line no-restricted-syntax -- goes up from parent to parent
  while (on !== undefined && on.kind !== 'layer')
    on = on.parent === undefined ? undefined : family.byId.get(on.parent);
  if (layers.length < 2 || on === undefined) return null;
  return (
    <section className={s['part']}>
      <ChooseRow
        label={words.layer}
        value={on.id}
        options={layers.map((layer, i) => [layer.id, layerNameOf(layer, i, words)] as const)}
        onChange={(to) => editor.edit((page) => movedToLayer(page, ids, to))}
      />
    </section>
  );
}
