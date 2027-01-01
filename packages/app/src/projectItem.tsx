/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Item } from '@meguri-dev/project';
import { Link } from '@najimu/ui/preact';

import type { PartProps } from './projectProgress';

export type OpeningProps = PartProps & {
  /** Opens the file of it, at its row where that is a table. Nothing when the file is gone. */
  onOpen: (item: Item) => (() => void) | undefined;
};
type ItemLinkProps = { item: Item; text: string; onOpen: OpeningProps['onOpen'] };
/** A name that leads to where the thing is written. */
export function ItemLink({ item, text, onOpen }: ItemLinkProps) {
  const open = onOpen(item);
  if (open === undefined) return <>{text}</>;
  return (
    <Link
      href="#"
      onClick={(event: { preventDefault: () => void }) => {
        event.preventDefault();
        open();
      }}
    >
      {text}
    </Link>
  );
}
