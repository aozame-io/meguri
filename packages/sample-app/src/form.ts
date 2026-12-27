/** The form of a table: its fields are the columns. */
import {
  diagramFromForm,
  formOf,
  type Diagram,
  type Form,
  type StepKind,
  type WorkflowRules,
} from 'meguri/preact';

import { askedOf, type Field, type Table } from './tables';
import { say } from './words';

const HEIGHTS = { long: 140, yesNo: 56 };
const heightOf = ({ asks }: Field): number =>
  asks === 'long' || asks === 'yesNo' ? HEIGHTS[asks] : 84;
const spanOf = ({ asks }: Field): number => (asks === 'long' ? 2 : 1);

/** Each column is a kind of field of its own, called by its id. */
export const kindsOf = (table: Table): StepKind[] =>
  askedOf(table).map((field) => ({
    name: field.id,
    title: field.title,
    // The form gives it its width
    size: { width: 260, height: heightOf(field) },
    span: spanOf(field),
    look: { stroke: '#c5ccd6' },
  }));

/** The form that a table has by itself: all of its columns. */
export const formFrom = (table: Table): Diagram =>
  diagramFromForm(
    askedOf(table).map((field) => ({
      id: field.id,
      kind: field.id,
      text: field.title,
      span: spanOf(field),
    })),
    { steps: kindsOf(table), columns: 2 },
  );

export const rulesOfForm = (table: Table): WorkflowRules => ({
  steps: kindsOf(table),
  // Nothing in a form is joined by lines
  joins: () => false,
  check({ steps }) {
    const known = new Set(askedOf(table).map(({ id }) => id));
    return [
      ...askedOf(table)
        .filter(({ id, isRequired, first }) => {
          const isThere = steps.some(({ kind }) => kind === id);
          return isRequired && first === '' && !isThere;
        })
        .map(({ title }) => ({
          text: say(
            `“${title}” has to be filled in, and is not on the board.`,
            `必須の「${title}」がボードにありません。`,
          ),
        })),
      ...steps
        .filter(({ kind }) => !known.has(kind))
        .map(({ id, text }) => ({
          on: id,
          text: say(
            `“${text}” is no longer in the database.`,
            `「${text}」は DB にもうありません。`,
          ),
        })),
      ...steps
        .filter(({ kind }, i) => steps.findIndex((one) => one.kind === kind) < i)
        .map(({ id, text }) => ({
          on: id,
          text: say(`“${text}” is there twice.`, `「${text}」が 2 つあります。`),
        })),
    ];
  },
});

/** What is asked: each column that is still there, once. */
export function askedIn(diagram: Diagram, table: Table): Form {
  const { columns, fields } = formOf(diagram);
  const known = new Set(askedOf(table).map(({ id }) => id));
  return {
    columns,
    fields: fields.filter(
      ({ kind }, i) => known.has(kind) && fields.findIndex((one) => one.kind === kind) === i,
    ),
  };
}
