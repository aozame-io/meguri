/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What there is of one kind, to open one of them or to make another. */
import { Button, ConfirmDialog, Table as Grid } from '@najimu/ui/preact';
import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';

import { DELETE, OPEN, say } from './words';

type Item = { readonly id: string; readonly name: string; readonly says: readonly string[] };
type ListingProps = {
  label: string;
  /** What is said of each, after its name. */
  heads: readonly string[];
  items: readonly Item[];
  /** Said when there is none. */
  none: string;
  onOpen: (id: string) => void;
  /** The buttons at the end of each. */
  renderActions?: (id: string) => ComponentChildren;
};
export function Listing({ label, heads, items, none, onOpen, renderActions }: ListingProps) {
  if (items.length === 0) return <p>{none}</p>;
  return (
    <Grid label={label}>
      <thead>
        <tr>
          {[say('Name', '名前'), ...heads].map((head) => (
            <th key={head} scope="col">
              {head}
            </th>
          ))}
          {renderActions ? <th scope="col">{say('Actions', '操作')}</th> : null}
        </tr>
      </thead>
      <tbody>
        {items.map(({ id, name, says }) => (
          <tr key={id}>
            <th scope="row">
              <Button size="s" aria-label={`${OPEN}: ${name}`} onClick={() => onOpen(id)}>
                {name}
              </Button>
            </th>
            {says.map((text, i) => (
              <td key={heads[i]}>{text}</td>
            ))}
            {renderActions ? (
              <td>
                <div className="row">{renderActions(id)}</div>
              </td>
            ) : null}
          </tr>
        ))}
      </tbody>
    </Grid>
  );
}

/** Makes a new one at once, and opens it. */
export function Making({ onMake }: { onMake: () => void }) {
  return (
    <div>
      <Button tone="primary" onClick={onMake}>
        {say('New', '新規作成')}
      </Button>
    </div>
  );
}

type RemovingProps = {
  name: string;
  /** In a list of several, the button says which one it takes away. */
  isInList?: boolean;
  /** What becomes of what belongs to it. */
  says: string;
  /** Why it cannot be done now. */
  isHeld?: boolean;
  onRemove: () => void;
};
export function Removing({
  name,
  isInList = false,
  says,
  isHeld = false,
  onRemove,
}: RemovingProps) {
  const dialog = useId();
  return (
    <>
      <Button
        disabled={isHeld}
        opens={dialog}
        {...(isInList && { size: 's', 'aria-label': `${DELETE}: ${name}` })}
      >
        {DELETE}
      </Button>
      <ConfirmDialog
        id={dialog}
        title={say(`Delete “${name}”?`, `「${name}」を削除しますか？`)}
        description={says}
        confirmLabel={DELETE}
        tone="danger"
        onConfirm={onRemove}
      />
    </>
  );
}
