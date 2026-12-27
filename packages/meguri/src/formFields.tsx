/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Form, FormField } from '@meguri-dev/core';

import type { ReactNode } from '#jsx';

import { cx } from './cx';

import s from './formFields.module.css';

/** Names of our own for the CSS, which no type of a framework knows. */
const own = (name: `--${string}`, value: number): Record<`--${string}`, string> => ({
  [name]: String(value),
});

export type FormFieldsProps = {
  /** What is asked, from `formOf`. */
  form: Form;
  /** Draws one field: a component of the app, with its name, its checks and what was typed. */
  children: (field: FormField) => ReactNode;
  /** For its place on the page. The gap between the fields is `--meguri-form-gap`. */
  className?: string | undefined;
};

/**
 * The fields of a form, placed as they were in the drawing. Where there is less room they get fewer columns: two below 720 pixels, and
 * one below 480. It is no `<form>` itself and does not need the editor, so it can be drawn on a server too.
 */
export function FormFields({ form: { columns, fields }, children, className }: FormFieldsProps) {
  return (
    <div className={cx(s['room'], className)}>
      <div className={s['fields']} style={own('--columns', columns)}>
        {fields.map((field) => (
          <div key={field.id} className={s['field']} style={own('--span', field.span)}>
            {children(field)}
          </div>
        ))}
      </div>
    </div>
  );
}
