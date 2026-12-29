/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** Things of one kind, each on a card: its name on top, and below it what else is known. */
import { Card, DataList, Link } from '@najimu/ui/preact';
import { DiagramView, type Diagram } from 'meguri/preact';
import type { ComponentChildren } from 'preact';

import { OPEN } from './words';

type Item = {
  readonly id: string;
  readonly title: string;
  /** Where a press on the card leads. */
  readonly href?: string | undefined;
  /** What it looks like, small. */
  readonly picture?: Diagram | undefined;
  readonly facts: readonly { readonly name: string; readonly value: ComponentChildren }[];
  readonly actions?: ComponentChildren;
};
export function Cards({ label, items }: { label: string; items: readonly Item[] }) {
  return (
    <ul className="cards" aria-label={label}>
      {items.map(({ id, title, href, picture, facts, actions }) => (
        <li key={id}>
          <Card
            title={
              href === undefined ? (
                title
              ) : (
                <Link href={href} aria-label={`${OPEN}: ${title}`}>
                  {title}
                </Link>
              )
            }
            actions={actions}
          >
            {picture !== undefined && (
              <div className="small" aria-hidden="true">
                <DiagramView label={title} diagram={picture} />
              </div>
            )}
            {facts.length > 0 && <DataList items={facts} />}
          </Card>
        </li>
      ))}
    </ul>
  );
}
