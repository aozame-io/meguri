/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What all pages have in common. */
import { ArrowLeftIcon } from '@najimu/icons/preact';
import { ButtonLink, Heading, TabPanel, Tabs } from '@najimu/ui/preact';
import type { ComponentChildren } from 'preact';

import type { Route } from './route';
import type { Member } from './store';
import type { Library, Table } from './tables';
import type { Kept } from './useKept';
import { BACK } from './words';

export type PartProps = {
  /** Who uses it now. Nobody where there are no people. */
  user: Member | undefined;
  kept: Kept;
  tables: readonly Table[];
  library: Library;
  route: Route;
  go: (next: Route) => void;
};

type HeadProps = {
  /** The name of the page, or a field for it. */
  title: ComponentChildren;
  /** Where the way back leads. Left out where there is nothing above. */
  back?: string;
  /** At the other end: the one thing to do here, and a menu with the others. */
  children?: ComponentChildren;
};
export function Head({ title, back, children }: HeadProps) {
  return (
    <div className="head">
      {back !== undefined && (
        <ButtonLink quiet href={back} aria-label={BACK}>
          <ArrowLeftIcon />
        </ButtonLink>
      )}
      <Heading level={1}>{title}</Heading>
      <div className="does">{children}</div>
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
