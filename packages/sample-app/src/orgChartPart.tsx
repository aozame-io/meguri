/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The organization as a chart on a board: which unit is in which, and who is in them. It is changed in the part beside it. */
import { OrgChart, type OrgUnit } from '@najimu/organization/preact';
import { Muted } from '@najimu/ui/preact';

import type { Member, Organization } from './store';
import { say } from './words';

/** In a box there is room for so many. */
const MOST = 8;
/** For those who are in no unit. */
const ALONE = '';

/** The units as a tree. One whose own unit is gone stands at the top. */
function treeOf({ units, members }: Organization): OrgUnit[] {
  const known = new Set(units.map(({ id }) => id));
  const below = (parent: string | undefined): OrgUnit[] =>
    units
      .filter((one) => (known.has(one.parent ?? '') ? one.parent : undefined) === parent)
      .map(({ id, name }) => ({ id, title: name, children: below(id) }));
  const isAlone = members.some(({ unit }) => !known.has(unit ?? ''));
  return [
    ...below(undefined),
    ...(isAlone ? [{ id: ALONE, title: say('In no unit', '部署なし') }] : []),
  ];
}

function People({ members }: { members: readonly Member[] }) {
  if (members.length === 0) return null;
  const left = members.length - MOST;
  return (
    <ul className="staff">
      {members.slice(0, MOST).map(({ id, name, title = '' }) => (
        <li key={id}>
          {name}
          {title !== '' && <Muted>{title}</Muted>}
        </li>
      ))}
      {left > 0 && (
        <li>
          <Muted>{say(`and ${left} more`, `ほか ${left} 人`)}</Muted>
        </li>
      )}
    </ul>
  );
}

type Props = {
  title: string;
  organization: Organization;
  /** Only to look at, while the board is put together. */
  isStill: boolean;
};
export function OrgChartPart({ title, organization, isStill }: Props) {
  const { units, members } = organization;
  const tree = treeOf(organization);
  if (tree.length === 0) return <Muted>{say('There is nobody yet.', 'まだ誰もいません。')}</Muted>;
  const known = new Set(units.map(({ id }) => id));
  const inside = Map.groupBy(members, ({ unit = '' }) => (known.has(unit) ? unit : ALONE));
  return (
    <div inert={isStill}>
      <OrgChart label={title} units={tree} defaultExpanded={[...known]}>
        {({ id }) => <People members={inside.get(id) ?? []} />}
      </OrgChart>
    </div>
  );
}
