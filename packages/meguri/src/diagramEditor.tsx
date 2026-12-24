/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { createStage, newDiagram, type OwnShape, type Stage } from '@meguri-dev/core';

import { useEffect, useId, useRef, useState } from '#jsx';
import { Notice, useLocale } from '#soroe-ui';

import { CommentsPanel } from './commentsPanel';
import { cx } from './cx';
import { describe } from './describe';
import { DiagramBar } from './diagramBar';
import type { DiagramEditorProps } from './diagramEditorProps';
import { download, OPENED, openedFile, type DownloadKind, type Failure } from './downloads';
import { createEchoes } from './echoes';
import { filesOf, type FieldEvent } from './events';
import { FormatPanel } from './formatPanel';
import { OverCanvas } from './overCanvas';
import { PageTabs } from './pageTabs';
import { printDiagram } from './printing';
import { ShapesPanel } from './shapesPanel';
import { useComments } from './useComments';
import { useFormulas } from './useFormulas';
import { useKits } from './useKits';
import { wordsOf } from './words';

import '@meguri-dev/core/stage.css';
import s from './diagram.module.css';

type Panels = { shapes: boolean; format: boolean; comments: boolean; narrow: boolean };

/**
 * Draws diagrams: shapes that are joined by lines, on one page or several. It has a form of its own for files, and opens
 * and saves the `.drawio` files of diagrams.net; what is in such a file that it does not know stays in it.
 */
export function DiagramEditor(props: DiagramEditorProps) {
  const { label, diagram, defaultDiagram, name = 'diagram', readOnly = false, className } = props;
  const { paper = 'theme' } = props;
  const locale = useLocale(props.locale);
  const words = wordsOf(locale, props.words);
  const helpId = useId();
  const hostRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<Stage | undefined>(undefined);
  const [, setVersion] = useState(0);
  const [panels, setPanels] = useState<Panels>({
    shapes: true,
    format: true,
    comments: false,
    narrow: false,
  });
  // How often it was asked for since it was opened: again puts the focus back into its field
  const [searches, setSearches] = useState(0);
  const [mapped, setMapped] = useState(false);
  // What went wrong with a file, until the next one
  const [failed, setFailed] = useState<Failure | undefined>(undefined);
  const [kept, setKept] = useState<readonly OwnShape[]>(props.defaultOwnShapes ?? []);
  const commenting = useComments(stage, words, panels.comments);
  // What the editor calls later is what the app passes now
  const latestRef = useRef({
    props,
    words,
    comment: commenting.setDraft,
    shown: diagram ?? defaultDiagram,
    given: diagram,
    echoes: createEchoes(),
  });
  useEffect(() => {
    latestRef.current.props = props;
    latestRef.current.words = words;
  });

  useEffect(() => {
    const host = hostRef.current;
    if (host === null) return undefined;
    const now = latestRef.current;
    const first = now.shown ?? newDiagram(now.words.pageName(1));
    let before: readonly unknown[] = [];
    const made = createStage(host, {
      diagram: first,
      fixed: now.props.readOnly === true,
      words: () => ({ newText: now.words.newText, typing: now.words.typing }),
      save() {
        const { onSave } = now.props;
        return onSave === undefined ? undefined : () => onSave(made.editor.diagram());
      },
      search: () => setSearches((times) => times + 1),
      ...(now.props.screens === undefined
        ? {}
        : { screens: (screen: string) => now.props.screens?.(screen) }),
      whole: host.closest('section'),
      onComment: (place) => now.comment(place),
      noPicture: () => setFailed('noPicture'),
      onChange(next) {
        now.shown = next;
        now.echoes.told(next);
        now.props.onChange?.(next);
      },
      onState() {
        // The panels show nothing of a drag that is going on, so they are not drawn with it
        const { history, view, tool, fixed, whitePaper, still, shaping } = made.editor.state();
        const next = [history, view.scale, tool, fixed, whitePaper, still, shaping];
        if (next.every((value, i) => value === before[i])) return;
        before = next;
        setVersion((version: number) => version + 1);
      },
    });
    now.shown = made.editor.diagram();
    setStage(made);
    const { width } = host.ownerDocument.documentElement.getBoundingClientRect();
    const own = host.parentElement?.getBoundingClientRect().width ?? width;
    if (own < NARROW) setPanels({ shapes: false, format: false, comments: false, narrow: true });
    return () => {
      made.destroy();
    };
  }, []);
  useEffect(() => {
    // The panels have just taken their room, or made some: before that, the drawing would jump under the mouse
    stage?.commands.fit();
    stage?.appear();
  }, [stage, panels.narrow]);
  useEffect(() => {
    stage?.editor.set({ fixed: readOnly });
  }, [stage, readOnly]);
  useEffect(() => {
    stage?.editor.set({ whitePaper: paper === 'white' });
  }, [stage, paper]);
  useEffect(() => {
    const now = latestRef.current;
    // hono/jsx runs an effect again though nothing it names has changed
    if (diagram === undefined || stage === undefined || diagram === now.given) return;
    now.given = diagram;
    if (now.echoes.isBack(diagram) || diagram === now.shown) return;
    now.shown = diagram;
    stage.editor.open(diagram);
    stage.commands.fit();
  }, [stage, diagram]);

  const kits = useKits(stage, props.kits);
  useFormulas(stage, props.formulas, () => setFailed('noFormulas'));

  const open = async (event: FieldEvent): Promise<void> => {
    const [file] = filesOf(event);
    if (file === undefined || stage === undefined) return;
    const next = await openedFile(file);
    setFailed(typeof next === 'string' ? next : undefined);
    if (typeof next === 'string') return;
    stage.editor.open(next);
    stage.commands.fit();
    const now = latestRef.current;
    now.shown = stage.editor.diagram();
    now.echoes.told(now.shown);
    now.props.onChange?.(now.shown);
  };
  const save = async (kind: DownloadKind): Promise<void> => {
    if (stage === undefined) return;
    const now = stage.editor.diagram();
    const page = now.pages.indexOf(stage.editor.page());
    setFailed(await download(kind, now, { page, name, formulas: stage.editor.formulas() }));
  };
  /** Two on the same side, or any two where there is no room, take the place of each other. */
  const toggle = (which: 'shapes' | 'format' | 'comments'): void => {
    setPanels((before: Panels) => ({
      ...before,
      ...(before.narrow ? { shapes: false } : {}),
      ...(before.narrow || which !== 'shapes' ? { format: false, comments: false } : {}),
      [which]: !before[which],
    }));
  };
  /** Where the list lies over the drawing, it makes way for what was just put there. */
  const added = (): void => {
    if (panels.narrow) setPanels((before: Panels) => ({ ...before, shapes: false }));
  };
  const { onSave } = props;
  const editor = stage?.editor;

  return (
    <section
      className={cx(s['editor'], panels.narrow && s['is-narrow'], className)}
      aria-label={label}
    >
      <DiagramBar
        stage={stage}
        words={words}
        locale={locale}
        readOnly={readOnly}
        templates={props.templates ?? []}
        screens={props.screens}
        narrow={panels.narrow}
        shapes={panels.shapes}
        format={panels.format}
        map={mapped}
        onMap={() => setMapped(!mapped)}
        onSearch={() => setSearches((times) => times + 1)}
        onShapes={() => toggle('shapes')}
        onFormat={() => toggle('format')}
        commented={props.author !== undefined}
        comments={panels.comments}
        onComments={() => toggle('comments')}
        onOpen={props.onOpen ?? (() => fileRef.current?.click())}
        onSave={
          onSave === undefined
            ? undefined
            : () => {
                if (stage !== undefined) onSave(stage.editor.diagram());
              }
        }
        onDownload={(kind) => {
          void save(kind);
        }}
        onPrint={() => {
          if (stage !== undefined)
            printDiagram(stage.editor.diagram(), name, stage.editor.formulas());
        }}
      />
      <input
        ref={fileRef}
        type="file"
        accept={OPENED}
        hidden
        onChange={(event: FieldEvent) => {
          void open(event);
        }}
      />
      {failed === undefined ? null : (
        <Notice tone="danger" alert onClose={() => setFailed(undefined)}>
          {words[failed]}
        </Notice>
      )}
      <div className={s['body']}>
        {readOnly || !panels.shapes ? null : (
          <ShapesPanel
            className={s['shapes']}
            stage={stage}
            words={words}
            kits={kits}
            name={name}
            own={props.ownShapes ?? kept}
            onOwn={(shapes) => {
              setKept(shapes);
              props.onOwnShapesChange?.(shapes);
            }}
            onAdded={added}
            onFailed={setFailed}
          />
        )}
        {/* The drawing is put in here by the stage of @meguri-dev/core: nothing is drawn inside */}
        <div
          ref={hostRef}
          className="meguri-canvas"
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the drawing takes the keyboard: it goes through the shapes and moves them
          tabIndex={0}
          role="application"
          aria-label={words.canvas}
          aria-describedby={readOnly ? undefined : helpId}
        />
        <OverCanvas
          stage={stage}
          words={words}
          searches={searches}
          mapped={mapped}
          onSearchClose={() => {
            setSearches(0);
            hostRef.current?.focus({ preventScroll: true });
          }}
        />
        {readOnly || !panels.format || stage === undefined || editor === undefined ? null : (
          <aside className={s['format']} aria-label={words.format}>
            <FormatPanel
              editor={editor}
              commands={stage.commands}
              words={words}
              math={props.formulas !== undefined}
              screens={props.screenList}
            />
          </aside>
        )}
        {!panels.comments || editor === undefined ? null : (
          <aside className={s['format']} aria-label={words.comments}>
            <CommentsPanel
              editor={editor}
              words={words}
              locale={locale}
              author={props.author}
              commenting={commenting}
            />
          </aside>
        )}
      </div>
      {editor === undefined ? null : <PageTabs editor={editor} words={words} readOnly={readOnly} />}
      <div className={s['said']} id={helpId}>
        {words.canvasHelp}
      </div>
      <div className={s['said']} role="status">
        {stage === undefined || stage.editor.selection().length === 0 ? '' : describe(stage, words)}
      </div>
    </section>
  );
}
/** Below this width the panels lie over the drawing, and are closed at first. */
const NARROW = 720;
