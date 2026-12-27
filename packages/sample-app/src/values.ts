import type { Values } from './store';
import type { Field } from './tables';

/** What stands in the fields, which are called by their ids. */
export function valuesIn(element: HTMLFormElement, fields: readonly Field[]): Values {
  const data = new FormData(element);
  return Object.fromEntries(
    fields.map(({ id, asks }) => {
      const value = data.get(id);
      return [id, typeof value === 'string' ? value : asks === 'yesNo' ? 'false' : ''];
    }),
  );
}
