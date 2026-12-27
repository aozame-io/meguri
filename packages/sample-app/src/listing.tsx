/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What there is of one kind, to open one of them. */
import { Card, Empty, Link, Table as Grid } from '@najimu/ui/preact';
import type { ComponentChildren } from 'preact';

import { OPEN, say } from './words';

type Item = {
  readonly id: string;
  readonly name: string;
  readonly href: string;
  readonly says: readonly ComponentChildren[];
};
type Props = {
  label: string;
  /** What is said of each, after its name. */
  heads: readonly string[];
  items: readonly Item[];
  /** Said when there is none. */
  none: string;
  /** The menu at the end of each. */
  renderMore?: (id: string) => ComponentChildren;
};
export function Listing({ label, heads, items, none, renderMore }: Props) {
  if (items.length === 0) return <Empty title={none} />;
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
