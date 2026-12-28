/** Drawings as the text of their files, which is how the store has them. */
import { writeDiagram, type Diagram } from 'meguri/preact';

type Named<Key extends string> = Readonly<
  Record<string, { readonly name: string } & Readonly<Record<Key, Diagram>>>
>;
export const asForms = (boards: Named<'form'>) =>
  Object.fromEntries(
    Object.entries(boards).map(([id, { name, form }]) => [id, { name, form: writeDiagram(form) }]),
  );
export const asDrawings = (flows: Named<'drawing'>) =>
  Object.fromEntries(
    Object.entries(flows).map(([id, { name, drawing }]) => [
      id,
      { name, drawing: writeDiagram(drawing) },
    ]),
  );
