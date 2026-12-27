/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { Choice, ComboBox, FormField, Select, TextArea, TextField } from '@najimu/ui/preact';

import type { Field as Column, Library } from './tables';
import { CHOOSE, say } from './words';

type Props = {
  field: Pick<Column, 'id' | 'asks' | 'isRequired' | 'isWhole'>;
  title: string;
  value: string;
  error?: string | undefined;
  choices: ReturnType<Library['choicesOf']>;
};
/** A field as it is filled in. Who makes the form sees the same one, so it looks there as it will. */
export function Field({ field: { id: name, asks, isRequired, isWhole }, ...rest }: Props) {
  const { title, value, error, choices } = rest;
  if (asks === 'yesNo')
    return (
      <Choice type="checkbox" name={name} value="true" defaultChecked={value === 'true'}>
        {title}
      </Choice>
    );
  return (
    <FormField
      label={title}
      {...(isRequired && { required: say('Required', '必須') })}
      {...(error !== undefined && { error })}
    >
      {(control) => {
        if (asks === 'long')
          return <TextArea {...control} name={name} rows={3} defaultValue={value} />;
        if (asks === 'name') {
          const items = choices.map((one) => ({ id: one.value, title: one.title }));
          // Somebody who has left stays where they were chosen
          const chosen = items.find(({ id }) => id === value) ?? { id: value, title: value };
          return (
            <ComboBox
              {...control}
              name={name}
              placeholder={CHOOSE}
              items={items}
              {...(value !== '' && { defaultValue: chosen })}
            />
          );
        }
        if (asks === 'row')
          return (
            <Select {...control} name={name}>
              <option value="">{CHOOSE}</option>
              {choices.map((one) => (
                <option key={one.value} value={one.value} selected={one.value === value}>
                  {one.title}
                </option>
              ))}
            </Select>
          );
        const own = { ...control, name, defaultValue: value };
        if (asks === 'number')
          return <TextField {...own} type="number" step={isWhole ? '1' : 'any'} />;
        if (asks === 'date') return <TextField {...own} type="date" />;
        if (asks === 'time') return <TextField {...own} type="datetime-local" />;
        return <TextField {...own} />;
      }}
    </FormField>
  );
}
