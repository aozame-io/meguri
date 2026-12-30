/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { archiveOf, cutFonts, drawSvg, type Stage } from '@meguri-dev/core';
import {
  documentFrom,
  documentKindOf,
  documentKindsOf,
  documentTextIn,
  isDrawnDocument,
  type DocumentKind,
} from '@meguri-dev/core/later';

import { useMemo, useState } from '#jsx';
import {
  Button,
  Dialog,
  DialogActions,
  FileButton,
  FormField,
  Muted,
  Notice,
  Select,
} from '#najimu-ui';

import { addressOf } from './documentPictures';
import { valueOf, type FieldEvent } from './events';
import { lexer, mdxLexer } from './lexer';
import { MarkdownView } from './markdownView';
import { saveFile, saveText } from './save';
import { useLater } from './useLater';
import type { DiagramWords } from './words';

import s from './document.module.css';

export type DrawnDocumentProps = {
  id: string;
  stage: Stage;
  /** What the drawing is called. */
  name: string;
  words: DiagramWords;
  onClose: () => void;
};
type Before = { readonly file: string; readonly text: string };
/** A browser puts a number behind the name when it downloads a file once more. */
const plainName = (file: string): string => file.replace(/ ?\(\d+\)(?=\.mdx?$)/iu, '');
const MARKDOWN = 'text/markdown';

function DocumentForm({ id, stage, name, words }: DrawnDocumentProps) {
  /** As it was when the window was opened. */
  const diagram = useMemo(() => stage.editor.diagram(), [stage]);
  const kinds = useMemo(() => documentKindsOf(diagram), [diagram]);
  const [wanted, setWanted] = useState<DocumentKind>('design');
  const [isMdx, setIsMdx] = useState(false);
  const [before, setBefore] = useState<Before | undefined>(undefined);
  /** Why the chosen file cannot be renewed. */
  const [refused, setRefused] = useState('');
  const kind = (before && documentKindOf(before.text)) ?? wanted;
  const file = before?.file ?? `${name}-${kind}.${isMdx ? 'mdx' : 'md'}`;
  const made = useMemo(
    () =>
      documentFrom(diagram, {
        kind,
        language: words.toDocumentLanguage,
        name,
        file,
        before: before?.text,
      }),
    [diagram, kind, name, file, before, words],
  );
  const read = useLater(/\.mdx$/iu.test(file) ? mdxLexer : lexer);
  const pictures = useMemo(
    () =>
      new Map(
        made.pictures.flatMap(({ page: at, file: way }) => {
          const page = diagram.pages[at];
          return page === undefined
            ? []
            : [
                [
                  encodeURI(way),
                  { name: page.name, page: page.id, address: addressOf(diagram, page, stage) },
                ] as const,
              ];
        }),
      ),
    [made, diagram, stage],
  );
  const choose = async ([chosen]: readonly File[]): Promise<void> => {
    if (chosen === undefined) return;
    const text = await documentTextIn(chosen);
    const isOurs = text !== undefined && isDrawnDocument(text);
    setRefused(
      isOurs ? '' : text === undefined ? words.tooLarge : words.toDocumentOther(chosen.name),
    );
    setBefore(isOurs ? { file: plainName(chosen.name), text } : undefined);
  };
  const save = async (): Promise<void> => {
    if (made.pictures.length === 0) {
      await saveText(made.text, file, MARKDOWN);
      return;
    }
    const { diagram: given } = await cutFonts(diagram);
    const [formulas, screens] = [stage.editor.formulas(), await stage.screenPictures()];
    const drawn = made.pictures.map(({ page, file: way }) => ({
      name: way,
      file: new Blob([drawSvg(given, { page, formulas, screens, background: '#ffffff' })], {
        type: 'image/svg+xml',
      }),
    }));
    const text = { name: file, file: new Blob([made.text], { type: MARKDOWN }) };
    await saveFile(await archiveOf([text, ...drawn]), file.replace(/\.mdx?$/iu, '.zip'));
  };
  if (kinds.length === 0) return <Muted>{words.toDocumentNothing}</Muted>;
  return (
    <>
      <div className={s['making']}>
        {before === undefined ? (
          <div className={s['choices']}>
            <FormField label={words.toDocumentKind}>
              {(control) => (
                <Select
                  {...control}
                  value={kind}
                  onChange={(event: FieldEvent) => {
                    const next = kinds.find((one) => one === valueOf(event));
                    if (next !== undefined) setWanted(next);
                  }}
                >
                  {kinds.map((one) => (
                    <option key={one} value={one}>
                      {words.toDocumentKinds[one]}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>
            <FormField label={words.toDocumentForm}>
              {(control) => (
                <Select
                  {...control}
                  value={isMdx ? 'mdx' : 'md'}
                  onChange={(event: FieldEvent) => setIsMdx(valueOf(event) === 'mdx')}
                >
                  <option value="md">Markdown</option>
                  <option value="mdx">MDX</option>
                </Select>
              )}
            </FormField>
          </div>
        ) : (
          <Notice>{words.toDocumentRenewed(before.file)}</Notice>
        )}
        {refused === '' ? null : (
          <Notice tone="danger" alert>
            {refused}
          </Notice>
        )}
        {made.kept.length === 0 ? null : (
          <Notice tone="warning">{words.toDocumentKept(made.kept.join(', '))}</Notice>
        )}
        {made.gone.length === 0 ? null : (
          <Notice tone="warning">{words.toDocumentGone(made.gone.join(', '))}</Notice>
        )}
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the keyboard has to come here to scroll */}
        <section className={s['read']} aria-label={words.documentRead} tabIndex={0}>
          {read === undefined ? null : (
            <MarkdownView tokens={read(made.text)} pictures={pictures} />
          )}
        </section>
        <Muted>{words.toDocumentHint}</Muted>
      </div>
      <DialogActions>
        <FileButton accept=".md,.mdx" onFiles={(files) => void choose(files)}>
          {words.toDocumentAgain}
        </FileButton>
        <Button closes={id}>{words.cancel}</Button>
        <Button
          emphasis="strong"
          onClick={() => {
            void save();
          }}
        >
          {words.downloadIt}
        </Button>
      </DialogActions>
    </>
  );
}

/** The window that makes a document of the drawing, or renews one, and shows how it reads. */
export function DrawnDocument(props: DrawnDocumentProps) {
  const { id, words, onClose } = props;
  return (
    <Dialog id={id} open title={words.toDocument.replace('…', '')} wide onClose={onClose}>
      <DocumentForm {...props} />
    </Dialog>
  );
}
