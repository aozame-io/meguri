import { FormField, Select, TextArea, TextField, type FormControl } from '@najimu/ui/react';
import type { WorkflowStep } from 'meguri/react';

import { CHOOSE, say } from './words';

const linesOf = (text = ''): string[] => text.split('\n').filter((line) => line.trim() !== '');

type AskedProps = { field: WorkflowStep; control: FormControl };
function Asked({ field: { id: name, kind, data }, control }: AskedProps) {
  switch (kind) {
    case 'long':
      return <TextArea {...control} name={name} rows={3} />;
    case 'choice':
      return (
        <Select {...control} name={name}>
          <option value="">{CHOOSE}</option>
          {[...new Set(linesOf(data['options']))].map((option) => (
            <option key={option}>{option}</option>
          ))}
        </Select>
      );
    case 'number':
      return <TextField {...control} name={name} type="number" />;
    case 'date':
      return <TextField {...control} name={name} type="date" />;
    default:
      return <TextField {...control} name={name} />;
  }
}

const isRequired = ({ data }: WorkflowStep): boolean => data['required'] === 'yes';
/** A field as it is filled in. The builder shows the same one, so a form looks there as it will. */
export function Field({ field }: { field: WorkflowStep }) {
  return (
    <FormField label={field.text} {...(isRequired(field) && { required: say('Required', '必須') })}>
      {(control) => <Asked field={field} control={control} />}
    </FormField>
  );
}
