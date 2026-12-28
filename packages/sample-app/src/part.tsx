/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What all pages have in common. The name of each and what can be done there stand in the bar on top, so that the page has all the room. */
import { ArrowLeftIcon } from '@najimu/icons/preact';
import { ButtonLink, Heading, TabPanel, Tabs } from '@najimu/ui/preact';
import { createPortal, type ComponentChildren } from 'preact';
import { useContext } from 'preact/hooks';

import { BarContext } from './barContext';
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
  const { start, end } = useContext(BarContext);
  if (start === null || end === null) return null;
  const name = (
    <>
      {back !== undefined && (
        <ButtonLink quiet href={back} aria-label={BACK}>
          <ArrowLeftIcon />
        </ButtonLink>
      )}
      <Heading level={1}>{title}</Heading>
    </>
  );
  return (
    <>
      {createPortal(name, start)}
      {createPortal(children, end)}
    </>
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
