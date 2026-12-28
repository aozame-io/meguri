/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** All that can be done with one thing besides the main one, behind one button. To take it away comes last, and is asked for. */
import { EllipsisIcon, TrashIcon } from '@najimu/icons/preact';
import { ConfirmDialog, IconButton, Menu, MenuItem, MenuSeparator } from '@najimu/ui/preact';
import type { ComponentProps } from 'preact';
import { useId } from 'preact/hooks';

import { DELETE, say } from './words';

export type Removal = {
  /** What becomes of what belongs to it. */
  says: string;
  /** Why it cannot be done now. */
  isHeld?: boolean;
  onRemove: () => void;
};
type AskProps = Omit<Removal, 'isHeld'> & { id: string; name: string };
function Ask({ id, name, says, onRemove }: AskProps) {
  return (
    <ConfirmDialog
      id={id}
      title={say(`Delete “${name}”?`, `「${name}」を削除しますか？`)}
      description={says}
      confirmLabel={DELETE}
      tone="danger"
      onConfirm={onRemove}
    />
  );
}

type Items = readonly Pick<
  ComponentProps<typeof MenuItem>,
  'title' | 'icon' | 'onClick' | 'href'
>[];
const NONE: Items = [];
export type MoreProps = {
  /** What it is about. */
  name: string;
  items?: Items;
  removal?: Removal;
};
export function More({ name, items = NONE, removal }: MoreProps) {
  const dialog = useId();
  return (
    <>
      <Menu
        label={say(`More: ${name}`, `その他の操作: ${name}`)}
        icon={<EllipsisIcon />}
        align="end"
      >
        {items.map((item) => (
          <MenuItem key={item.title} {...item} />
        ))}
        {items.length > 0 && removal !== undefined && <MenuSeparator />}
        {removal !== undefined && (
          <MenuItem
            title={DELETE}
            icon={<TrashIcon />}
            tone="danger"
            opens={dialog}
            disabled={removal.isHeld}
          />
        )}
      </Menu>
      {removal !== undefined && (
        <Ask id={dialog} name={name} says={removal.says} onRemove={removal.onRemove} />
      )}
    </>
  );
}

/** The same at the end of a row, where there is nothing else to do. */
export function Removing({ name, isHeld = false, ...rest }: Removal & { name: string }) {
  const dialog = useId();
  return (
    <>
      <IconButton
        icon={<TrashIcon />}
        label={`${DELETE}: ${name}`}
        disabled={isHeld}
        opens={dialog}
      />
      <Ask id={dialog} name={name} {...rest} />
    </>
  );
}
