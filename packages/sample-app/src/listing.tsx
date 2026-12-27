/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What there is of one kind, to open one of them or to make another. */
import { Button, ConfirmDialog, FormField, Table as Grid, TextField } from '@najimu/ui/preact';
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
};
export function Listing({ label, heads, items, none, onOpen }: ListingProps) {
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
          </tr>
        ))}
      </tbody>
    </Grid>
  );
}

type MakingProps = {
  /** What the button says. */
  action: string;
  /** More to choose. Their values come by their names. */
  children?: ComponentChildren;
  onMake: (name: string, data: FormData) => void;
};
/** The name of a new one, and what makes it. */
export function Making({ action, children, onMake }: MakingProps) {
  return (
    <form
      className="making"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const name = data.get('name');
        if (typeof name === 'string' && name.trim() !== '') onMake(name.trim(), data);
      }}
    >
      <FormField label={say('Name', '名前')}>
        {(control) => <TextField {...control} name="name" required />}
      </FormField>
      {children}
      <Button type="submit" tone="primary">
        {action}
      </Button>
    </form>
  );
}

type RemovingProps = {
  name: string;
  /** What becomes of what belongs to it. */
  says: string;
  /** Why it cannot be done now. */
  isHeld?: boolean;
  onRemove: () => void;
};
export function Removing({ name, says, isHeld = false, onRemove }: RemovingProps) {
  const dialog = useId();
  return (
    <>
      <Button disabled={isHeld} opens={dialog}>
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
