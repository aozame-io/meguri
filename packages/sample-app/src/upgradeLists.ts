/** Which boards the lists of boards show, for what older versions have kept. A list says so itself since version 13. */
import { readDiagram, workflowOf, writeDiagram } from 'meguri/preact';

import { BOARDS } from './appTables';
import { boardOf, BUTTON, fieldOf, partsOf } from './form';
import { listOfBoards, type Part } from './seedBoards';
import type { Design } from './store';
import { hiddenIn } from './summary';
import { say } from './words';

/** What the list of all boards was called until version 9. */
const BEFORE = say('Boards', 'ボード');
const isAll = ({ text, data }: Part): boolean =>
  text === BEFORE && data?.['table'] === BOARDS && (data['where'] ?? '') === '';

/** The page for each one lists the boards that something is asked for with, instead of all boards. */
export async function withForms(design: Design): Promise<Design> {
  const { you, ...others } = design.boards;
  if (you === undefined) return design;
  const parts = partsOf(await readDiagram(you.form));
  if (!parts.some(isAll)) return design;
  const flows = await Promise.all(
    Object.entries(design.flows).map(async ([id, { drawing }]) => {
      const { steps } = workflowOf(await readDiagram(drawing));
      return steps.some(({ kind }) => kind === 'save') ? [id] : [];
    }),
  );
  const saving = new Set(flows.flat());
  const forms = await Promise.all(
    Object.entries(others).map(async ([id, { form }]) => {
      const own = partsOf(await readDiagram(form));
      // What is filled in there becomes a new row
      const isForm =
        own.some((part) => fieldOf(part) !== undefined) &&
        own.some(({ kind, data }) => kind === BUTTON && saving.has(data['flow'] ?? ''));
      return isForm ? [id] : [];
    }),
  );
  const list = listOfBoards(forms.flat());
  const inPlaceOf = ({ id, span, data }: Part): Part => {
    const { for: whom } = data ?? {};
    return { ...list, id, span, data: { ...list.data, ...(whom !== undefined && { for: whom }) } };
  };
  const form = writeDiagram(boardOf(parts.map((part) => (isAll(part) ? inPlaceOf(part) : part))));
  return { ...design, boards: { ...design.boards, you: { ...you, form } } };
}

/** Versions 10 to 12 kept a word with each board, its kind, which was a column of the table of the boards. */
const KIND = '@kind';
type Kinds = ReadonlyMap<string, string>;
/** A list that went by the kind of the boards names those that it has shown. */
function listed(part: Part, kinds: Kinds): Part {
  const { data = {} } = part;
  const isPicked = [data['where'], data['also'], data['sort']].includes(KIND);
  const isHidden = hiddenIn(data).includes(KIND);
  if (data['table'] !== BOARDS || (!isPicked && !isHidden)) return part;
  const { where = '', is = '', also = '', alsoIs = '', sort = '', down, hides, ...rest } = data;
  const picks = [
    [where, is],
    [also, alsoIs],
  ] as const;
  const [byKind, others] = [
    picks.filter(([by]) => by === KIND),
    picks.filter(([by]) => by !== KIND && by !== ''),
  ];
  const [first, second] = others;
  const seen = hiddenIn({ hides: hides ?? '' }).filter((id) => id !== KIND && id !== '');
  return {
    ...part,
    data: {
      ...rest,
      ...(byKind.length > 0 && {
        only: [...kinds]
          .filter(([, kind]) => byKind.every(([, asked]) => asked === kind))
          .map(([id]) => id)
          .join(' '),
      }),
      ...(first && { where: first[0], is: first[1] }),
      ...(second && { also: second[0], alsoIs: second[1] }),
      ...(sort !== '' && sort !== KIND && { sort, ...(down !== undefined && { down }) }),
      ...(seen.length > 0 && { hides: seen.join(' ') }),
    },
  };
}
type Before = { readonly name: string; readonly kind?: string; readonly form: string };
export async function withoutKinds(design: Design): Promise<Design> {
  const before: Readonly<Record<string, Before>> = design.boards;
  const kinds: Kinds = new Map(
    Object.entries(before).map(([id, { kind = '' }]) => [id, kind] as const),
  );
  const boards = await Promise.all(
    Object.entries(before).map(async ([id, { kind: _kind, form, ...board }]) => {
      const parts = partsOf(await readDiagram(form));
      const next = parts.map((part) => listed(part, kinds));
      const isSame = next.every((part, i) => part === parts[i]);
      return [id, { ...board, form: isSame ? form : writeDiagram(boardOf(next)) }] as const;
    }),
  );
  return { ...design, boards: Object.fromEntries(boards) };
}
