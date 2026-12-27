/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The organization: its units as a chart, and the people in them. It needs none of the other parts. */
import { PencilIcon, PlusIcon, UserPlusIcon, UsersIcon } from '@najimu/icons/preact';
import { MemberList, OrgChart } from '@najimu/organization/preact';
import {
  Badge,
  Button,
  Card,
  Empty,
  FormField,
  MenuItem,
  TextField,
  TreeSelect,
} from '@najimu/ui/preact';
import { useState } from 'preact/hooks';

import { More, type Removal } from './more';
import { NameField } from './named';
import {
  namesIn,
  treeOf,
  within,
  withMember,
  withoutMember,
  withoutUnit,
  withUnit,
  type Branch,
} from './organization';
import { Head, type PartProps } from './part';
import { linkTo, type Route } from './route';
import type { Member, Organization, Unit } from './store';
import { PLACE_NAMES, say } from './words';

/** No unit has these ids: they are random. */
const TOP = 'top';
const ALL = 'all-people';
type InUnitProps = {
  label: string;
  /** What stands for no unit. */
  none: string;
  tree: readonly Branch[];
  value: string | undefined;
  onChoose: (id: string | undefined) => void;
};
function InUnit({ label, none, tree, value = TOP, onChoose }: InUnitProps) {
  return (
    <FormField label={label}>
      {(control) => (
        <TreeSelect
          {...control}
          items={[{ id: TOP, title: none }, ...tree]}
          value={value}
          onChange={(id) => onChoose(id === TOP ? undefined : id)}
        />
      )}
    </FormField>
  );
}
/** Without a unit and those in it: it cannot go there. */
const besides = (tree: readonly Branch[], id: string): Branch[] =>
  tree.flatMap(({ children, ...one }) =>
    one.id === id ? [] : [Object.assign(one, { children: besides(children, id) })],
  );

type Props = { organization: Organization; onChange: (next: Organization) => void };
type UnitProps = Props & { unit: Unit; tree: readonly Branch[] };
function UnitFields({ organization, onChange, unit, tree }: UnitProps) {
  const { parent, ...own } = unit;
  return (
    <div className="fields">
      <FormField label={say('Name of the unit', '部署の名前')}>
        {(control) => (
          <NameField
            {...control}
            value={unit.name}
            onName={(name) => onChange(withUnit(organization, { ...unit, name }))}
          />
        )}
      </FormField>
      <InUnit
        label={say('It is in', '上の部署')}
        none={say('None: at the top', 'なし（いちばん上）')}
        tree={besides(tree, unit.id)}
        value={parent}
        onChoose={(id) =>
          onChange(withUnit(organization, id === undefined ? own : { ...own, parent: id }))
        }
      />
    </div>
  );
}

type MemberProps = Props & { member: Member; tree: readonly Branch[] };
function MemberFields({ organization, onChange, member, tree }: MemberProps) {
  const { unit, ...own } = member;
  const change = (next: Member): void => onChange(withMember(organization, next));
  const titles = `titles-${member.id}`;
  return (
    <div className="form box">
      <FormField label={say('Name', '名前')}>
        {(control) => (
          <NameField
            {...control}
            value={member.name}
            onName={(name) => change({ ...member, name })}
          />
        )}
      </FormField>
      <InUnit
        label={say('Unit', '部署')}
        none={say('None', 'なし')}
        tree={tree}
        value={unit}
        onChoose={(id) => change(id === undefined ? own : { ...own, unit: id })}
      />
      <datalist id={titles}>
        {namesIn(organization, 'title').map(({ value }) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </datalist>
      <FormField label={say('Title', '役職')}>
        {(control) => (
          <TextField
            {...control}
            list={titles}
            value={member.title ?? ''}
            onInput={(event) => change({ ...member, title: event.currentTarget.value })}
          />
        )}
      </FormField>
    </div>
  );
}

export function People({ kept, route, go }: PartProps) {
  const { organization, changeOrganization: onChange } = kept;
  const { units, members } = organization;
  /** The units whose own ones do not show. A new one is seen at once. */
  const [closed, setClosed] = useState<readonly string[]>([]);
  const tree = treeOf(organization);
  const unit = units.find(({ id }) => id === route.id);
  const member = members.find(({ id }) => id === route.more?.[0]);
  const given = { organization, onChange, tree };
  const here = { part: 'people', ...(unit !== undefined && { id: unit.id }) } as const;
  // The people of all units have no unit in their address
  const placeOf = (id: string): Route => ({
    part: 'people',
    id: unit?.id ?? ALL,
    view: 'person',
    more: [id],
  });
  const removalOf = (one: Member): Removal => ({
    says: say(
      'Flows and boards that have the name keep it.',
      'フローやボードに入っている名前は、そのまま残ります。',
    ),
    onRemove() {
      go(here);
      onChange(withoutMember(organization, one.id));
    },
  });
  if (member !== undefined)
    return (
      <>
        <Head back={linkTo(here)} title={member.name}>
          <More name={member.name} removal={removalOf(member)} />
        </Head>
        <MemberFields {...given} member={member} />
      </>
    );

  const seen = unit === undefined ? undefined : new Set(within(units, unit.id));
  const shown = members.filter((one) => seen === undefined || seen.has(one.unit ?? ''));
  const home = unit?.id;
  const addUnit = (): void => {
    const id = crypto.randomUUID();
    const name = say('New unit', '新しい部署');
    onChange(withUnit(organization, { id, name, ...(home !== undefined && { parent: home }) }));
    setClosed((before) => before.filter((one) => one !== home));
    go({ part: 'people', id });
  };
  const addMember = (): void => {
    const id = crypto.randomUUID();
    const name = say('New person', '新しい人');
    onChange(withMember(organization, { id, name, ...(home !== undefined && { unit: home }) }));
    go(placeOf(id));
  };
  const renderActions = ({ id, name }: { id: string; name: string }) => (
    <MenuItem
      title={say(`Edit ${name}`, `${name}を編集`)}
      icon={<PencilIcon />}
      href={linkTo(placeOf(id))}
    />
  );
  return (
    <>
      <Head title={PLACE_NAMES.people}>
        <Button onClick={addUnit}>
          <PlusIcon />
          {say('Unit', '部署')}
        </Button>
        <Button tone="primary" onClick={addMember}>
          <UserPlusIcon />
          {say('Add a person', '人を追加')}
        </Button>
      </Head>
      {tree.length === 0 ? (
        <Empty title={say('There is no unit yet.', 'まだ部署がありません。')} />
      ) : (
        <Card>
          <OrgChart
            label={say('Units', '部署')}
            units={tree}
            selected={unit?.id}
            onSelect={(id) => go(id === unit?.id ? { part: 'people' } : { part: 'people', id })}
            expanded={units.map(({ id }) => id).filter((id) => !closed.includes(id))}
            onExpand={(all) =>
              setClosed(units.map(({ id }) => id).filter((id) => !all.includes(id)))
            }
          />
        </Card>
      )}
      {unit !== undefined && (
        <Card
          key={unit.id}
          level={2}
          title={unit.name}
          actions={
            <More
              name={unit.name}
              items={[
                {
                  title: say('Add a unit in it', 'この下に部署を追加'),
                  icon: <PlusIcon />,
                  onClick: addUnit,
                },
                {
                  title: say('Show all', '全体を見る'),
                  icon: <UsersIcon />,
                  onClick: () => go({ part: 'people' }),
                },
              ]}
              removal={{
                says: say(
                  'The people and the units in it go to the one above.',
                  '中の人と部署は、1 つ上の部署に移ります。',
                ),
                onRemove() {
                  go({ part: 'people' });
                  onChange(withoutUnit(organization, unit.id));
                },
              }}
            />
          }
        >
          <UnitFields {...given} unit={unit} />
        </Card>
      )}
      <Card
        level={2}
        title={
          unit === undefined
            ? say('All people', '全員')
            : say(`People in ${unit.name}`, `「${unit.name}」の人`)
        }
        actions={<Badge>{shown.length}</Badge>}
      >
        {shown.length === 0 ? (
          <Empty title={say('There is nobody yet.', 'まだだれもいません。')} />
        ) : (
          <MemberList
            label={say('People', '人')}
            members={shown.map(({ id, name, unit: own, title = '' }) => ({
              id,
              name,
              role: title,
              detail: units.find((one) => one.id === own)?.name ?? '',
            }))}
            roles={[
              { id: '', title: '—' },
              ...namesIn(organization, 'title').map(({ value }) => ({ id: value, title: value })),
            ]}
            actions={renderActions}
          />
        )}
      </Card>
    </>
  );
}
