import type { WorkflowStep } from 'meguri/react';

const linesOf = (text = ''): string[] => text.split('\n').filter((line) => line.trim() !== '');

function Input({ field: { id, kind, data } }: { field: WorkflowStep }) {
  const asked = { name: id, required: data['required'] === 'yes' };
  switch (kind) {
    case 'long':
      return <textarea {...asked} />;
    case 'choice':
      return (
        <select {...asked}>
          <option value="">Choose</option>
          {[...new Set(linesOf(data['options']))].map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      );
    case 'number':
      return <input {...asked} type="number" />;
    case 'date':
      return <input {...asked} type="date" />;
    default:
      return <input {...asked} />;
  }
}

/** A field as it is filled in. The builder shows the same one, so a form looks there as it will. */
export function Field({ field }: { field: WorkflowStep }) {
  return (
    <label className="field">
      <span>
        {field.text}
        {field.data['required'] === 'yes' ? ' *' : ''}
      </span>
      <Input field={field} />
    </label>
  );
}
