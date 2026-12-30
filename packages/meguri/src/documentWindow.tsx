/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { writeDiagram, type Stage } from '@meguri-dev/core';
import { rewrittenMarkdown } from '@meguri-dev/core/internal';

import { useEffect, useMemo, useRef, useState } from '#jsx';
import { Button, Dialog, DialogActions, FormField, TextArea } from '#najimu-ui';

import { picturesOf } from './documentPictures';
import { lexer, mdxLexer } from './lexer';
import { MarkdownView } from './markdownView';
import { useLater } from './useLater';
import type { DiagramWords } from './words';

import d from './diagram.module.css';
import s from './document.module.css';

/** How long the typing rests before the pages follow. */
const REST = 400;

type DocumentProps = { id: string; stage: Stage; words: DiagramWords };
function Document({ id, stage, words }: DocumentProps) {
  const { editor } = stage;
  const ref = useRef<HTMLDivElement>(null);
  /** The drawing before the first letter. Each text is read against it, so that half a word takes no page away. */
  const beforeRef = useRef(editor.diagram());
  const [shown, setShown] = useState(editor.diagram());
  const read = useLater(shown.markdown?.isMdx ? mdxLexer : lexer);
  /** What the field begins with. From then on it is the reader's. */
  const [typed] = useMemo(() => [writeDiagram(editor.diagram(), 'md')], [editor]);
  const text = useMemo(() => writeDiagram(shown, 'md'), [shown]);
  const pictures = useMemo(() => picturesOf(shown, stage), [shown, stage]);
  useEffect(() => {
    const area = ref.current?.querySelector('textarea') ?? null;
    if (area === null) return undefined;
    area.spellcheck = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const write = (): void => {
      timer = undefined;
      const next = rewrittenMarkdown(beforeRef.current, area.value);
      editor.editAll(() => next, `document ${id}`);
      setShown(next);
    };
    const later = (): void => {
      clearTimeout(timer);
      timer = setTimeout(write, REST);
    };
    area.addEventListener('input', later);
    return () => {
      area.removeEventListener('input', later);
      // What was typed last is not lost when the window closes at once
      if (timer === undefined) return;
      clearTimeout(timer);
      write();
    };
  }, [editor, id]);
  return (
    <>
      <div ref={ref} className={s['document']}>
        <FormField label={words.documentText} hint={words.documentHint}>
          {(control) => (
            <TextArea {...control} className={d['from-text']} code rows={22} defaultValue={typed} />
          )}
        </FormField>
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the keyboard has to come here to scroll */}
        <section className={s['read']} aria-label={words.documentRead} tabIndex={0}>
          {read === undefined ? null : <MarkdownView tokens={read(text)} pictures={pictures} />}
        </section>
      </div>
      <DialogActions>
        <Button closes={id}>{words.documentClose}</Button>
      </DialogActions>
    </>
  );
}

export type DocumentWindowProps = {
  /** What the item of the menu names to open it. */
  id: string;
  stage: Stage;
  words: DiagramWords;
  onClose: () => void;
};
/** The window with the whole text of a file of Markdown: as it is written, and as it is read. */
export function DocumentWindow({ id, stage, words, onClose }: DocumentWindowProps) {
  return (
    <Dialog id={id} open title={words.asDocument} wide onClose={onClose}>
      <Document id={id} stage={stage} words={words} />
    </Dialog>
  );
}
