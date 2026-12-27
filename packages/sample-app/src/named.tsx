/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { TextField } from '@najimu/ui/preact';
import type { ComponentProps } from 'preact';

type Props = Pick<ComponentProps<typeof TextField>, 'id' | 'aria-describedby' | 'aria-label'> & {
  value: string;
  onName: (name: string) => void;
};
/** A field for a name that counts once it is left. Without one, that of before stays. */
export function NameField({ value, onName, ...rest }: Props) {
  return (
    <TextField
      {...rest}
      key={value}
      defaultValue={value}
      onBlur={({ currentTarget: field }) => {
        const name = field.value.trim();
        if (name === '') field.value = value;
        else if (name !== value) onName(name);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.isComposing) event.currentTarget.blur();
      }}
    />
  );
}
