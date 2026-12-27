/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { FormField, Select } from '@najimu/ui/preact';

type Props = {
  label: string;
  value: string;
  options: readonly (readonly [id: string, title: string])[];
  onChoose: (id: string) => void;
};
/** A choice with its name above it. */
export function OneOf({ label, value, options, onChoose }: Props) {
  return (
    <FormField label={label}>
      {(control) => (
        <Select
          {...control}
          value={value}
          onChange={(event) => onChoose(event.currentTarget.value)}
        >
          {options.map(([id, title]) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </Select>
      )}
    </FormField>
  );
}
