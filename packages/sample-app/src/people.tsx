/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The organization: its units, and the people in them. It needs none of the other parts. */
import { PencilIcon, UserPlusIcon } from '@najimu/icons/preact';
import { OrgEditor } from '@najimu/organization/preact';
import { Button, Card, FormField, MenuItem } from '@najimu/ui/preact';

import { More } from './more';
import { NameField } from './named';
import { withMember, withoutMember } from './organization';
import { Head, type PartProps } from './part';
import { linkTo, type Route } from './route';
import type { Member } from './store';
import { PLACE_NAMES, say } from './words';

const HERE = { part: 'people' } as const;
const placeOf = (id: string): Route => ({ ...HERE, id });
const ADD = say('New person', '新しい人を追加');

/** Who somebody is. Where they are and what they are there is said in the list. */
function Person({ kept, go, member }: Pick<PartProps, 'kept' | 'go'> & { member: Member }) {
  const { organization, changeOrganization } = kept;
  const { id, name } = member;
  return (
    <>
      <Head back={linkTo(HERE)} title={name}>
        <More
          name={name}
          removal={{
            says: say(
              'Flows and boards that have the name keep it.',
              'フローやボードに入っている名前は、そのまま残ります。',
            ),
            onRemove() {
              go(HERE);
              changeOrganization(withoutMember(organization, id));
            },
          }}
        />
      </Head>
      <FormField label={say('Name', '名前')}>
        {(control) => (
          <NameField
            {...control}
            value={name}
            onName={(next) =>
              changeOrganization(withMember(organization, { ...member, name: next }))
            }
          />
        )}
      </FormField>
    </>
  );
}

const renderMember = ({ id }: { id: string }) => (
  <MenuItem
    title={say('Rename or delete', '名前の変更・削除')}
    icon={<PencilIcon />}
    href={linkTo(placeOf(id))}
  />
);

export function People({ kept, route, go }: PartProps) {
  const { organization, changeOrganization } = kept;
  const member = organization.members.find(({ id }) => id === route.id);
  if (member !== undefined) return <Person kept={kept} go={go} member={member} />;
  const add = (unit?: string): void => {
    const id = crypto.randomUUID();
    const name = say('Somebody new', '新しい人');
    changeOrganization(withMember(organization, { id, name, ...(unit !== undefined && { unit }) }));
    go(placeOf(id));
  };
  const renderUnit = (unit?: { id: string }) => (
    <MenuItem title={ADD} icon={<UserPlusIcon />} onClick={() => add(unit?.id)} />
  );
  return (
    <>
      <Head title={PLACE_NAMES.people}>
        <Button tone="primary" onClick={() => add()}>
          <UserPlusIcon />
          {ADD}
        </Button>
      </Head>
      <Card>
        <OrgEditor
          label={PLACE_NAMES.people}
          search
          value={organization}
          onChange={changeOrganization}
          memberActions={renderMember}
          unitActions={renderUnit}
        />
      </Card>
    </>
  );
}
