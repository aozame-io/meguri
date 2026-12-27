/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What the three parts have in common: a list, and one of it that is open. */
import { Button, TabPanel, Tabs } from '@najimu/ui/preact';
import type { ComponentChildren } from 'preact';

import type { Library, Table } from './tables';
import type { Kept } from './useKept';
import { say } from './words';

export type PartProps = {
  kept: Kept;
  tables: readonly Table[];
  library: Library;
  /** The id of the one that is open. */
  open: string | undefined;
  /** Opens one, or with nothing the list again. */
  onOpen: (id?: string) => void;
  /** Opens one of any part, to be edited. */
  onEdit: (part: 'database' | 'board' | 'flow', id: string) => void;
  /** It was opened to be edited. */
  isEdited: boolean;
};

type OpenedProps = { name?: string; onClose: () => void; children?: ComponentChildren };
/** The name of the one that is open, where it does not say it itself, and the way back to all of them. */
export function Heading({ name, onClose, children }: OpenedProps) {
  return (
    <div className="row">
      <Button onClick={onClose}>{say('Back to the list', '一覧へ戻る')}</Button>
      {name !== undefined && <h2>{name}</h2>}
      {children}
    </div>
  );
}

type ViewsProps<T extends string> = {
  label: string;
  views: readonly { readonly id: T; readonly title: string }[];
  view: T;
  onView: (view: T) => void;
  children: ComponentChildren;
};
export function Views<T extends string>({ label, views, view, onView, children }: ViewsProps<T>) {
  return (
    <>
      <Tabs id="view" label={label} items={views} selected={view} onSelect={onView} />
      <TabPanel tabs="view" selected={view}>
        <div className="page">{children}</div>
      </TabPanel>
    </>
  );
}
