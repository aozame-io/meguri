/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { writeDiagram, type Diagram, type Stage } from '@meguri-dev/core';
import { rewrittenMarkdown } from '@meguri-dev/core/internal';

import { ArrowDownIcon, RedoIcon, UndoIcon } from '#icons';
import { useEffect, useMemo, useRef, type ReactNode } from '#jsx';
import { Button, Muted, ToolButton } from '#najimu-ui';

import { picturesOf, type Pictures } from './documentPictures';
import { keyed } from './keyed';
import { lexer, mdxLexer } from './lexer';
import { blocksOf, sourceOf, withPlainEnds, type Block } from './markdownBlocks';
import { MarkdownView } from './markdownView';
import { comparedTexts, takenBack, type TextChange, type TextPart } from './textChanges';
import { useLater } from './useLater';
import { markWords } from './wordMarks';
import type { DiagramWords } from './words';

import d from './diagram.module.css';
import s from './document.module.css';

export type DocumentCompareProps = {
  stage: Stage;
  diagram: Diagram;
  earlier: Diagram;
  words: DiagramWords;
  readOnly: boolean;
  children: ReactNode;
};

const textIn = (diagram: Diagram): string => withPlainEnds(writeDiagram(diagram, 'md'));
const nameOf = (part: TextPart): string =>
  part.kind === 'same'
    ? part.block.text
    : [part.kind, ...[...part.was, ...part.now].map(({ text }) => text)].join('\n');

function Texts({ blocks, pictures }: { blocks: readonly Block[]; pictures: Pictures }) {
  return keyed(blocks, ({ text }) => text).map(([key, { token }]) => (
    <div key={key} className={s['block']}>
      <MarkdownView tokens={token === undefined ? [] : [token]} pictures={pictures} />
    </div>
  ));
}

/** A file of Markdown with what has changed since an earlier state of it, each where it is in the text. */
export function DocumentCompare(props: DocumentCompareProps) {
  const { stage, diagram, earlier, words, readOnly } = props;
  const { editor } = stage;
  const ref = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const read = useLater(diagram.markdown?.isMdx ? mdxLexer : lexer);
  const before = useMemo(() => read && blocksOf(textIn(earlier), read), [earlier, read]);
  const now = useMemo(() => read && blocksOf(textIn(diagram), read), [diagram, read]);
  const parts = useMemo(() => before && now && comparedTexts(before, now), [before, now]);
  const pictures = useMemo(() => picturesOf(diagram, stage), [diagram, stage]);
  const old = useMemo(() => picturesOf(earlier, stage), [earlier, stage]);
  useEffect(() => {
    const pairs = [...(ref.current?.querySelectorAll('[data-kind="changed"]') ?? [])];
    return markWords(
      pairs.flatMap((pair) => {
        const [was, is] = [pair.querySelector('del'), pair.querySelector('ins')];
        return was === null || is === null ? [] : [[was, is] as const];
      }),
    );
  }, [parts]);
  useEffect(() => {
    const whole = ref.current?.closest(`.${s['screen']}`);
    const onKey = (event: Event): void => {
      if (readOnly || !(event instanceof KeyboardEvent) || event.altKey) return;
      if (!event.ctrlKey && !event.metaKey) return;
      const key = event.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      if (key === 'y' || event.shiftKey) editor.redo();
      else editor.undo();
      event.preventDefault();
      event.stopPropagation();
    };
    whole?.addEventListener('keydown', onKey);
    return () => whole?.removeEventListener('keydown', onKey);
  }, [editor, readOnly]);
  const count = parts?.filter(({ kind }) => kind !== 'same').length ?? 0;
  const back = (change: TextChange): void => {
    if (before === undefined || now === undefined) return;
    const source = sourceOf(takenBack(before, now, change));
    editor.editAll((whole) => rewrittenMarkdown(whole, source));
    // The button is gone with the change
    countRef.current?.focus();
  };
  /** Goes to the change after the one that was gone to, and from the last to the first. */
  const next = (): void => {
    const all = [...(ref.current?.querySelectorAll<HTMLElement>('[data-kind]') ?? [])];
    const has = all.findIndex((one) => one.contains(document.activeElement));
    const one = all[(has + 1) % all.length];
    one?.focus({ preventScroll: true });
    one?.scrollIntoView({ block: 'center' });
  };
  return (
    <div className={s['screen']}>
      <div className={d['bar']} role="group" aria-label={words.tools}>
        {props.children}
        {readOnly ? null : (
          <>
            <ToolButton
              icon={<UndoIcon />}
              label={words.undo}
              disabled={!editor.canUndo()}
              onClick={() => editor.undo()}
            />
            <ToolButton
              icon={<RedoIcon />}
              label={words.redo}
              disabled={!editor.canRedo()}
              onClick={() => editor.redo()}
            />
          </>
        )}
        {parts === undefined ? null : (
          <span ref={countRef} role="status" tabIndex={-1}>
            <Muted>{count === 0 ? words.noChanges : words.changeCount(count)}</Muted>
          </span>
        )}
        {count === 0 ? null : (
          <ToolButton icon={<ArrowDownIcon />} label={words.documentNext} onClick={next} />
        )}
      </div>
      <div className={s['paper']}>
        <article ref={ref} className={s['page']} aria-label={words.compare}>
          {keyed(parts ?? [], nameOf).map(([key, part]) =>
            part.kind === 'same' ? (
              <Texts key={key} blocks={[part.block]} pictures={pictures} />
            ) : (
              <section
                key={key}
                className={s['change']}
                data-kind={part.kind}
                tabIndex={-1}
                aria-label={words.changeKinds[part.kind]}
              >
                <div className={s['about']}>
                  <Muted>{words.changeKinds[part.kind]}</Muted>
                  {readOnly ? null : (
                    <Button size="s" emphasis="quiet" onClick={() => back(part)}>
                      {words.takeBack}
                    </Button>
                  )}
                </div>
                {part.was.length === 0 ? null : (
                  <del>
                    <Texts blocks={part.was} pictures={old} />
                  </del>
                )}
                {part.now.length === 0 ? null : (
                  <ins>
                    <Texts blocks={part.now} pictures={pictures} />
                  </ins>
                )}
              </section>
            ),
          )}
        </article>
      </div>
    </div>
  );
}
