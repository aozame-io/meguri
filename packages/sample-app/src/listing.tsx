/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What there is of one kind, to open one of them. */
import { Card, Empty, Link, SegmentedControl, Table as Grid } from '@najimu/ui/preact';
import type { Diagram } from 'meguri/preact';
import type { ComponentChildren } from 'preact';

import { Cards } from './cards';
import type { Look } from './settings';
import { OPEN, say } from './words';

type Item = {
  readonly id: string;
  readonly name: string;
  readonly href: string;
  readonly says: readonly ComponentChildren[];
  /** What it looks like, for its card. */
  readonly picture?: Diagram;
};
type Props = {
  label: string;
  /** What is said of each, after its name. */
  heads: readonly string[];
  /** Left out, they are always below each other. */
  look?: Look;
  items: readonly Item[];
  /** Said when there is none. */
  none: string;
  /** The menu at the end of each. */
  renderMore?: (id: string) => ComponentChildren;
};
const LOOKS = [
  { id: 'list', title: say('List', 'リスト') },
  { id: 'cards', title: say('Cards', 'カード') },
] as const;
/** Stands at the same place on each page with a list. */
export function LookSwitch({ look, onLook }: { look: Look; onLook: (next: Look) => void }) {
  return (
    <div className="does">
      <SegmentedControl
        label={say('Shown as', '表示')}
        items={LOOKS}
        value={look}
        onChange={onLook}
      />
    </div>
  );
}
export function Listing({ label, heads, look = 'list', items, none, renderMore }: Props) {
  if (items.length === 0) return <Empty title={none} />;
  if (look === 'cards')
    return (
      <Cards
        label={label}
        items={items.map(({ id, name, href, says, picture }) => ({
          id,
          title: name,
          href,
          picture,
          facts: heads.map((head, i) => ({ name: head, value: says[i] ?? '' })),
          actions: renderMore?.(id),
        }))}
      />
    );
  return (
    <Card className="listed">
      <Grid label={label}>
        <thead>
          <tr>
            {[say('Name', '名前'), ...heads].map((head) => (
              <th key={head} scope="col">
                {head}
              </th>
            ))}
            {renderMore !== undefined && <th scope="col" aria-label={say('Actions', '操作')} />}
          </tr>
        </thead>
        <tbody>
          {items.map(({ id, name, href, says }) => (
            <tr key={id}>
              <th scope="row">
                <Link href={href} aria-label={`${OPEN}: ${name}`}>
                  {name}
                </Link>
              </th>
              {says.map((text, i) => (
                <td key={heads[i]}>{text}</td>
              ))}
              {renderMore !== undefined && <td className="last">{renderMore(id)}</td>}
            </tr>
          ))}
        </tbody>
      </Grid>
    </Card>
  );
}
