import {
  Choice,
  Choices,
  Fieldset,
  FormField,
  Heading,
  Select,
  TextArea,
  TextField,
  type FormControl,
} from '@najimu/ui/react';
import type { WorkflowStep } from 'meguri/react';

import { answersOf, linesOf } from './form';
import { CHOOSE, REQUIRED, YES } from './words';

const TYPES: Readonly<Record<string, 'number' | 'date' | 'time' | 'email' | 'tel'>> = {
  number: 'number',
  date: 'date',
  time: 'time',
  email: 'email',
  phone: 'tel',
};
export type PartProps = {
  part: WorkflowStep;
  answer?: string | undefined;
  error?: string | undefined;
  onAnswer?: (answer: string) => void;
};

function Line({ part, answer = '', onAnswer, control }: PartProps & { control: FormControl }) {
  const { id: name, kind, data } = part;
  const own = {
    ...control,
    name,
    value: answer,
    onChange: (event: { currentTarget: { value: string } }) =>
      onAnswer?.(event.currentTarget.value),
  };
  const { example: placeholder = '', unit } = data;
  if (kind === 'long') return <TextArea {...own} rows={3} placeholder={placeholder} />;
  if (kind === 'list')
    return (
      <Select {...own}>
        <option value="">{CHOOSE}</option>
        {answersOf(part).map((option) => (
          <option key={option}>{option}</option>
        ))}
      </Select>
    );
  const type = TYPES[kind] ?? 'text';
  return (
    <TextField
      {...own}
      type={type}
      placeholder={placeholder}
      {...(type === 'number' && { step: 'any', after: unit })}
    />
  );
}

/** Radio buttons, checkboxes, and the steps of a scale. */
function Several({ part, answer = '', error, onAnswer }: PartProps) {
  const { id, kind, text, data } = part;
  const isMany = kind === 'many';
  const chosen = linesOf(answer);
  const isScale = kind === 'scale';
  return (
    <Fieldset
      legend={
        <>
          {text} {data['required'] === 'yes' && <span className="soft">{REQUIRED}</span>}
        </>
      }
      hint={data['hint']}
      error={error}
    >
      <Choices role={isMany ? 'group' : 'radiogroup'} label={text} inline={isScale}>
        {isScale && data['low'] !== undefined && <span className="soft">{data['low']}</span>}
        {answersOf(part).map((option) => (
          <Choice
            key={option}
            type={isMany ? 'checkbox' : 'radio'}
            name={id}
            checked={chosen.includes(option)}
            onChange={(isOn: boolean) => {
              const others = isMany ? chosen.filter((one) => one !== option) : [];
              const next = isOn ? [...others, option] : others;
              // In the order of the list, whichever was pressed first
              onAnswer?.(
                answersOf(part)
                  .filter((one) => next.includes(one))
                  .join('\n'),
              );
            }}
          >
            {option}
          </Choice>
        ))}
        {isScale && data['high'] !== undefined && <span className="soft">{data['high']}</span>}
      </Choices>
    </Fieldset>
  );
}

/** A part as it is filled in. Who makes the form sees the same one, so it looks there as it will. */
export function Part(props: PartProps) {
  const { part, answer, error, onAnswer } = props;
  const { id, kind, text, data } = part;
  const { hint } = data;
  if (kind === 'heading')
    return (
      <div className="heading">
        <Heading level={2}>{text}</Heading>
        {hint !== undefined && <p className="soft">{hint}</p>}
      </div>
    );
  if (['one', 'many', 'scale'].includes(kind)) return <Several {...props} />;
  if (kind === 'yes')
    return (
      <div className="heading">
        <Choice
          type="checkbox"
          name={id}
          checked={answer === YES}
          aria-invalid={error !== undefined}
          onChange={(isOn: boolean) => onAnswer?.(isOn ? YES : '')}
        >
          {text} {data['required'] === 'yes' && <span className="soft">{REQUIRED}</span>}
        </Choice>
        {hint !== undefined && <p className="soft">{hint}</p>}
        {error !== undefined && <p className="wrong">{error}</p>}
      </div>
    );
  return (
    <FormField
      label={text}
      hint={hint}
      {...(data['required'] === 'yes' && { required: REQUIRED })}
      {...(error !== undefined && { error })}
    >
      {(control) => <Line {...props} control={control} />}
    </FormField>
  );
}
