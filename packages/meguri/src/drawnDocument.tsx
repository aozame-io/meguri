/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { archiveOf, type Stage } from '@meguri-dev/core';
import {
  documentFrom,
  documentHead,
  documentKindsOf,
  documentTextIn,
  isDrawnDocument,
  wayBetween,
  type DocumentKind,
} from '@meguri-dev/core/later';

import { useEffect, useMemo, useState } from '#jsx';
import { Button, Dialog, DialogActions, FileButton, Muted, Notice } from '#najimu-ui';

import type { DocumentFolder } from './diagramEditorProps';
import { DocumentChoices } from './documentChoices';
import { addressOf } from './documentPictures';
import {
  documentsAround,
  freeWay,
  picturesFor,
  putDocument,
  wayOfChosen,
  type Around,
} from './documentPlace';
import { lexer, mdxLexer } from './lexer';
import { MarkdownView } from './markdownView';
import { saveFile, saveText } from './save';
import { useLater } from './useLater';
import { windowTitle } from './windowTitle';
import type { DiagramWords } from './words';

import s from './document.module.css';

export type DrawnDocumentProps = {
  id: string;
  stage: Stage;
  /** What the drawing is called. */
  name: string;
  /** Where documents are saved. Left out, they are downloads. */
  folder: DocumentFolder | undefined;
  words: DiagramWords;
  onClose: () => void;
};
/** A document that the reader chose. Without a `way` it is somewhere outside of the folder. */
type Chosen = {
  readonly file: string;
  readonly text: string;
  readonly way?: string;
  readonly isBusy?: boolean;
};
/** A browser puts a number behind the name when it downloads a file once more. */
const plainName = (file: string): string => file.replace(/ ?\(\d+\)(?=\.mdx?$)/iu, '');
const MARKDOWN = 'text/markdown';

function DocumentForm({ id, stage, name, folder, words }: DrawnDocumentProps) {
  /** As it was when the window was opened. */
  const diagram = useMemo(() => stage.editor.diagram(), [stage]);
  const kinds = useMemo(() => documentKindsOf(diagram), [diagram]);
  const [wanted, setWanted] = useState<DocumentKind>(kinds[0] ?? 'design');
  const [isMdx, setIsMdx] = useState(false);
  const [chosen, setChosen] = useState<Chosen | undefined>(undefined);
  /** What is in the folder. Missing while it is read. */
  const [around, setAround] = useState<Around | 'closed' | undefined>(undefined);
  /** What went wrong, in words. */
  const [refused, setRefused] = useState('');
  const [done, setDone] = useState('');
  const [isPutting, setIsPutting] = useState(false);
  const language = words.toDocumentLanguage;
  const of = folder && { diagram, name, folder, language };
  const look = async (): Promise<void> => {
    if (of === undefined) return;
    try {
      setAround(await documentsAround(of));
    } catch {
      setAround('closed');
    }
  };
  useEffect(() => {
    void look();
    // oxlint-disable-next-line react/exhaustive-deps -- the folder is read once, when the window is opened
  }, []);
  const isWaiting = folder !== undefined && around === undefined;
  const kind = (chosen && documentHead(chosen.text)?.kind) ?? wanted;
  const own = typeof around === 'object' ? around.own.get(kind) : undefined;
  const before = chosen ?? own;
  const isPut =
    of !== undefined &&
    typeof around === 'object' &&
    (chosen === undefined || chosen.way !== undefined);
  const end = isMdx ? 'mdx' : 'md';
  const file = isPut
    ? (before?.way ?? freeWay(name, kind, end, around))
    : (chosen?.file ?? `${name}-${kind}.${end}`);
  const drawing =
    isPut && around.drawing !== undefined ? wayBetween(file, around.drawing) : undefined;
  const made = useMemo(
    () => documentFrom(diagram, { kind, language, name, file, drawing, before: before?.text }),
    [diagram, kind, language, name, file, drawing, before],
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
  const choose = async ([one]: readonly File[]): Promise<void> => {
    if (one === undefined) return;
    const text = await documentTextIn(one);
    const isOurs = text !== undefined && isDrawnDocument(text);
    const there =
      isOurs && folder !== undefined && typeof around === 'object'
        ? await wayOfChosen(folder, one, text).catch(() => undefined)
        : undefined;
    setDone('');
    setRefused(isOurs ? '' : text === undefined ? words.tooLarge : words.toDocumentOther(one.name));
    setChosen(isOurs ? { file: plainName(one.name), text, ...there } : undefined);
  };
  const download = async (): Promise<void> => {
    if (made.pictures.length === 0) {
      await saveText(made.text, file, MARKDOWN);
      return;
    }
    const draw = await picturesFor(stage, diagram);
    const drawn = [...draw(made)].map(([way, svg]) => ({
      name: way,
      file: new Blob([svg], { type: 'image/svg+xml' }),
    }));
    const text = { name: file, file: new Blob([made.text], { type: MARKDOWN }) };
    await saveFile(await archiveOf([text, ...drawn]), file.replace(/\.mdx?$/iu, '.zip'));
  };
  const put = async (): Promise<void> => {
    if (of === undefined) return;
    setIsPutting(true);
    setRefused('');
    try {
      const result = await putDocument(
        of,
        { way: file, drawing, kind, isThere: before !== undefined },
        stage,
      );
      if (result === 'other') setRefused(words.toDocumentInWay(file));
      else if (result === 'refused') setRefused(words.toDocumentNotPut);
      else {
        setDone(file);
        setChosen(undefined);
        await look();
      }
    } catch {
      setRefused(words.toDocumentNotPut);
    }
    setIsPutting(false);
  };
  if (kinds.length === 0) return <Muted>{words.toDocumentNothing}</Muted>;
  const isBusy = isPut && before?.isBusy === true;
  const status = isPut
    ? done === file
      ? words.toDocumentDone(file)
      : before === undefined
        ? words.toDocumentPlace(file)
        : words.toDocumentFound(file)
    : chosen === undefined
      ? around === 'closed'
        ? words.toDocumentClosed
        : ''
      : words.toDocumentRenewed(chosen.file);
  return (
    <>
      <div className={s['making']}>
        {chosen === undefined ? (
          <DocumentChoices
            kinds={kinds}
            kind={kind}
            isMdx={own === undefined ? isMdx : undefined}
            words={words}
            onKind={(next) => {
              setWanted(next);
              setRefused('');
            }}
            onMdx={setIsMdx}
          />
        ) : null}
        {status === '' ? null : <Notice>{status}</Notice>}
        {isBusy ? <Notice tone="warning">{words.toDocumentBusy(file)}</Notice> : null}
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
          {read === undefined || isWaiting ? null : (
            <MarkdownView tokens={read(made.text)} pictures={pictures} />
          )}
        </section>
        <Muted>{isPut ? words.toDocumentFolderHint : words.toDocumentHint}</Muted>
      </div>
      <DialogActions>
        <FileButton accept=".md,.mdx" onFiles={(files) => void choose(files)}>
          {words.toDocumentAgain}
        </FileButton>
        <Button closes={id}>{done === '' ? words.cancel : words.close}</Button>
        <Button
          emphasis="strong"
          disabled={isWaiting || isBusy || isPutting}
          onClick={() => {
            void (isPut ? put() : download());
          }}
        >
          {folder === undefined || (!isPut && !isWaiting) ? words.downloadIt : words.toDocumentPut}
        </Button>
      </DialogActions>
    </>
  );
}

/** The window that makes a document of the drawing, or renews one, and shows how it reads. */
export function DrawnDocument(props: DrawnDocumentProps) {
  const { id, words, onClose } = props;
  return (
    <Dialog id={id} open title={windowTitle(words.toDocument)} wide onClose={onClose}>
      <DocumentForm {...props} />
    </Dialog>
  );
}
