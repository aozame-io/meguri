/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The organization on a board: its units, and the people in them. What is changed there is for all boards. */
import { PencilIcon, TrashIcon, UserPlusIcon } from '@najimu/icons/preact';
import { OrgEditor } from '@najimu/organization/preact';
import { Button, ConfirmDialog, FormField, MenuItem, Stack, TextField } from '@najimu/ui/preact';
import { useId, useRef, useState } from 'preact/hooks';

import { withMember, withoutMember } from './organization';
import type { Member } from './store';
import type { Kept } from './useKept';
import { DELETE, NAME, say } from './words';

const ADD = say('New person', '新しい人を追加');
const RENAME = say('Rename', '名前を変える');
/** Somebody who is there, or who comes into that unit. */
type Meant = { readonly member: Member; readonly isNew: boolean };

type Props = {
  title: string;
  kept: Pick<Kept, 'organization' | 'changeOrganization'>;
  /** Only to look at, while the board is put together. */
  isStill: boolean;
};
export function PeoplePart({ title, kept, isStill }: Props) {
  const { organization, changeOrganization } = kept;
  const [naming, leaving] = [useId(), useId()];
  const nameRef = useRef<HTMLInputElement>(null);
  const [meant, setMeant] = useState<Meant>();
  const begin = (unit?: string): void => {
    const member = { id: crypto.randomUUID(), name: '', ...(unit !== undefined && { unit }) };
    setMeant({ member, isNew: true });
  };
  const name = meant?.member.name ?? '';
  const renderMember = ({ id }: { id: string }) => {
    const member = organization.members.find((one) => one.id === id);
    if (member === undefined) return null;
    const mean = (): void => setMeant({ member, isNew: false });
    return (
      <>
        <MenuItem title={RENAME} icon={<PencilIcon />} opens={naming} onClick={mean} />
        <MenuItem
          title={DELETE}
          icon={<TrashIcon />}
          tone="danger"
          opens={leaving}
          onClick={mean}
        />
      </>
    );
  };
  const renderUnit = (unit?: { id: string }) => (
    <MenuItem title={ADD} icon={<UserPlusIcon />} opens={naming} onClick={() => begin(unit?.id)} />
  );
  return (
    <Stack gap="m" inert={isStill}>
      <div>
        <Button opens={naming} onClick={() => begin()}>
          <UserPlusIcon />
          {ADD}
        </Button>
      </div>
      <OrgEditor
        label={title}
        search
        value={organization}
        onChange={changeOrganization}
        memberActions={renderMember}
        unitActions={renderUnit}
      />
      <ConfirmDialog
        id={naming}
        title={meant?.isNew === false ? RENAME : ADD}
        description={
          <FormField label={NAME}>
            {(control) => (
              <TextField {...control} key={meant?.member.id} ref={nameRef} defaultValue={name} />
            )}
          </FormField>
        }
        confirmLabel={meant?.isNew === false ? say('Save', '保存') : say('Add', '追加')}
        tone="primary"
        onConfirm={() => {
          const next = nameRef.current?.value.trim() ?? '';
          if (meant !== undefined && next !== '')
            changeOrganization(withMember(organization, { ...meant.member, name: next }));
          setMeant(undefined);
        }}
      />
      <ConfirmDialog
        id={leaving}
        title={say(`Delete “${name}”?`, `「${name}」を削除しますか？`)}
        description={say(
          'Flows and boards that have the name keep it.',
          'フローやボードに入っている名前は、そのまま残ります。',
        )}
        confirmLabel={DELETE}
        tone="danger"
        onConfirm={() => {
          if (meant !== undefined) changeOrganization(withoutMember(organization, meant.member.id));
          setMeant(undefined);
        }}
      />
    </Stack>
  );
}
