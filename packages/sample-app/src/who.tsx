/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** Who is meant, out of the organization: one person, a unit, or all with a title. Only the name is kept, so it is one that others can have too. */
import { orgItems } from '@najimu/organization/preact';
import { ComboBox, FormField } from '@najimu/ui/preact';
import { useMemo } from 'preact/hooks';

import type { Organization } from './store';
import { say } from './words';

const GROUPS = [
  ['person', say('People', '人')],
  ['unit', say('Units', '部署')],
  ['title', say('Titles', '役職')],
] as const;
const plainItem = (name: string) => ({ id: name, title: name });
const named = (
  { title, description, icon }: ReturnType<typeof orgItems>[number],
  group: string,
) => ({
  id: title,
  title,
  group,
  ...(description !== undefined && { description }),
  ...(icon !== undefined && { icon }),
});
const itemsOf = (organization: Organization) => {
  const all = GROUPS.flatMap(([kind, group]) =>
    orgItems(organization, kind).map((item) => named(item, group)),
  ).filter(({ id }) => id.trim() !== '');
  const names = all.map(({ id }) => id);
  return all.filter(({ id }, i) => names.indexOf(id) === i);
};

type Props = {
  label: string;
  organization: Organization;
  value: string;
  onChange: (name: string) => void;
  /** Whom it is for without a name. */
  none?: string;
  /** Whether a name can be written that the organization does not have. */
  isOpen?: boolean;
};
export function Who({ label, organization, value, onChange, none, isOpen = false }: Props) {
  const items = useMemo(() => itemsOf(organization), [organization]);
  // Somebody who has left is still the one who was chosen
  const chosen =
    value === '' ? undefined : (items.find(({ id }) => id === value) ?? plainItem(value));
  return (
    <FormField label={label}>
      {(control) => (
        <ComboBox
          {...control}
          items={items}
          value={chosen}
          onChange={(item) => onChange(item?.id ?? '')}
          {...(none !== undefined && { placeholder: none })}
          {...(isOpen && { onCreate: plainItem })}
        />
      )}
    </FormField>
  );
}
