/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The organization: its units as a chart, and the people in them. It needs none of the other parts. */
import { MemberList, OrgChart } from '@najimu/organization/preact';
import { Button, FormField, MenuItem, TextField, TreeSelect } from '@najimu/ui/preact';
import { useState } from 'preact/hooks';

import { Removing } from './listing';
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
import type { Member, Organization, Unit } from './store';
import { BACK, EDIT, say } from './words';

/** No unit has this id: they are random. */
const TOP = 'top';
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
type UnitProps = Props & { unit: Unit; tree: readonly Branch[]; onRemove: () => void };
function UnitFields({ organization, onChange, unit, tree, onRemove }: UnitProps) {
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
      <Removing
        name={unit.name}
        says={say(
          'The people and the units in it go to the one above.',
          '中の人と部署は、1 つ上の部署に移ります。',
        )}
        onRemove={onRemove}
      />
    </div>
  );
}

type MemberProps = Props & { member: Member; tree: readonly Branch[]; onClose: () => void };
function MemberFields({ organization, onChange, member, tree, onClose }: MemberProps) {
  const { unit, ...own } = member;
  const change = (next: Member): void => onChange(withMember(organization, next));
  const titles = `titles-${member.id}`;
  return (
    <div className="form">
      <div className="row">
        <Button onClick={onClose}>{BACK}</Button>
        <h2>{member.name}</h2>
      </div>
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
      <div>
        <Removing
          name={member.name}
          says={say(
            'Flows and boards that have the name keep it.',
            'フローやボードに入っている名前は、そのまま残ります。',
          )}
          onRemove={() => {
            onClose();
            onChange(withoutMember(organization, member.id));
          }}
        />
      </div>
    </div>
  );
}

export function People({ organization, onChange }: Props) {
  const { units, members } = organization;
  const [chosen, setChosen] = useState<string>();
  const [open, setOpen] = useState<string>();
  /** The units whose own ones do not show. A new one is seen at once. */
  const [closed, setClosed] = useState<readonly string[]>([]);
  const tree = treeOf(organization);
  const unit = units.find(({ id }) => id === chosen);
  const member = members.find(({ id }) => id === open);
  const given = { organization, onChange, tree };
  const renderActions = ({ id }: { id: string }) => (
    <MenuItem title={EDIT} onClick={() => setOpen(id)} />
  );
  if (member !== undefined)
    return <MemberFields {...given} member={member} onClose={() => setOpen(undefined)} />;

  const seen = unit === undefined ? undefined : new Set(within(units, unit.id));
  const shown = members.filter((one) => seen === undefined || seen.has(one.unit ?? ''));
  const add = (name: string, isUnit: boolean): void => {
    const id = crypto.randomUUID();
    const home = unit?.id;
    if (isUnit) {
      onChange(withUnit(organization, { id, name, ...(home !== undefined && { parent: home }) }));
      setClosed((before) => before.filter((one) => one !== home));
      setChosen(id);
    } else {
      onChange(withMember(organization, { id, name, ...(home !== undefined && { unit: home }) }));
      setOpen(id);
    }
  };
  return (
    <>
      <div className="row">
        <Button tone="primary" onClick={() => add(say('New unit', '新しい部署'), true)}>
          {unit === undefined
            ? say('Add a unit', '部署を追加')
            : say(`Add a unit in ${unit.name}`, `「${unit.name}」の下に部署を追加`)}
        </Button>
        {unit !== undefined && (
          <Button onClick={() => setChosen(undefined)}>{say('Show all', '全体を見る')}</Button>
        )}
      </div>
      {tree.length === 0 ? (
        <p>{say('There is no unit yet.', 'まだ部署がありません。')}</p>
      ) : (
        <OrgChart
          label={say('Units', '部署')}
          units={tree}
          selected={unit?.id}
          onSelect={setChosen}
          expanded={units.map(({ id }) => id).filter((id) => !closed.includes(id))}
          onExpand={(all) => setClosed(units.map(({ id }) => id).filter((id) => !all.includes(id)))}
        />
      )}
      {unit !== undefined && (
        <UnitFields
          key={unit.id}
          {...given}
          unit={unit}
          onRemove={() => {
            setChosen(undefined);
            onChange(withoutUnit(organization, unit.id));
          }}
        />
      )}
      <div className="row">
        <h2>
          {unit === undefined
            ? say('All people', '全員')
            : say(`People in ${unit.name}`, `「${unit.name}」の人`)}
        </h2>
        <Button className="end" onClick={() => add(say('New person', '新しい人'), false)}>
          {say('Add a person', '人を追加')}
        </Button>
      </div>
      {shown.length === 0 ? (
        <p>{say('There is nobody yet.', 'まだだれもいません。')}</p>
      ) : (
        <MemberList
          label={say('People', '人')}
          members={shown.map(({ id, name, unit: home, title = '' }) => ({
            id,
            name,
            role: title,
            detail: units.find((one) => one.id === home)?.name ?? '',
          }))}
          roles={[
            { id: '', title: say('No title', '役職なし') },
            ...namesIn(organization, 'title').map(({ value }) => ({ id: value, title: value })),
          ]}
          actions={renderActions}
        />
      )}
    </>
  );
}
