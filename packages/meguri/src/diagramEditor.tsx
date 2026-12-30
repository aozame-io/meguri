/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { createStage, newDiagram, type MenuAsked, type Stage } from '@meguri-dev/core';

import { useEffect, useId, useRef, useState } from '#jsx';
import { Notice, VisuallyHidden, useLocale } from '#najimu-ui';

import { useActionSearch } from './actionSearch';
import { cx } from './cx';
import { describe } from './describe';
import { DiagramBar } from './diagramBar';
import { isLimitedBy, type DiagramEditorProps } from './diagramEditorProps';
import { download, OPENED, openedFile, type Failure, type Wanted } from './downloads';
import { Drawing } from './drawingMenu';
import { createEchoes } from './echoes';
import type { ClickEvent } from './events';
import { FilePick } from './filePick';
import { HtmlLeft, type LeftOut } from './htmlPart';
import { OverCanvas } from './overCanvas';
import { PageTabs } from './pageTabs';
import { NARROW_PANELS, PANELS, roomAround, shownOf, toggled, type Panels } from './panels';
import { printStage } from './printing';
import { askFile } from './save';
import { ShapesPanel } from './shapesPanel';
import { SidePanels } from './sidePanels';
import { useTemplateWindow } from './templateWindow';
import { TimePanel } from './timePanel';
import { useCatalogs } from './useCatalogs';
import { useComments } from './useComments';
import { useDetails } from './useDetails';
import { useEarlier } from './useEarlier';
import { useForms } from './useForms';
import { useLoaded } from './useLoaded';
import { useOwn } from './useOwn';
import { roomClasses, useRoom } from './useRoom';
import { wordsOf } from './words';

import '@meguri-dev/core/stage.css';
import s from './diagram.module.css';

/**
 * Draws diagrams: shapes that are joined by lines, on one page or several. It has a form of its own for files, and opens
 * and saves the `.drawio` files of diagrams.net; what is in such a file that it does not know stays in it.
 */
export function DiagramEditor(props: DiagramEditorProps) {
  const { label, diagram, defaultDiagram, name = 'diagram', readOnly = false } = props;
  const { className, paper = 'theme', scenario } = props;
  const locale = useLocale(props.locale);
  const words = { ...wordsOf(locale, props.words), offers: { ...props, locale } };
  const helpId = useId();
  const hostRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<Stage | undefined>(undefined);
  const [, setVersion] = useState(0);
  const [begun, setBegun] = useState(diagram ?? defaultDiagram);
  const [panels, setPanels] = useState<Panels>(PANELS);
  // How often it was asked for since it was opened: again puts the focus back into its field
  const [searches, setSearches] = useState(0);
  const [mapped, setMapped] = useState(false);
  const forms = useForms(setPanels, props.workflow === undefined);
  const [asked, setAsked] = useState<MenuAsked | undefined>(undefined);
  // What went wrong with a file, until the next one
  const [failed, setFailed] = useState<Failure | undefined>(undefined);
  const [own, setOwn] = useOwn(props);
  const [left, setLeft] = useState<LeftOut>([]);
  const commenting = useComments(stage, props, { words, on: panels.comments, setPanels });
  const catalogs = useCatalogs(stage, props);
  // What the editor calls later is what the app passes now
  const latestRef = useRef({
    props,
    words,
    comment: commenting.setDraft,
    details: useDetails(hostRef, setPanels),
    shown: diagram ?? defaultDiagram,
    given: diagram,
    echoes: createEchoes(),
    screens: catalogs.screens,
  });
  useEffect(() => {
    latestRef.current.props = props;
    latestRef.current.words = words;
    latestRef.current.screens = catalogs.screens;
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
      words: () => ({ ...now.words, naming: now.words.name, prompts: now.words.slidePrompts }),
      save: () => now.props.onSave && (() => now.props.onSave?.(made.editor.diagram())),
      search: () => setSearches((times) => times + 1),
      ...(now.screens && { screens: (...given) => now.screens?.(...given) }),
      workflow: () => now.props.workflow,
      onDetails: () => now.details((times) => times + 1),
      whole: host.closest('section'),
      onComment: (place) => now.comment(place),
      onMenu: setAsked,
      noPicture: (isTooLarge) => setFailed(isTooLarge ? 'filmTooLarge' : 'noPicture'),
      onHtml: setLeft,
      onChange(next) {
        now.shown = next;
        now.echoes.told(next);
        now.props.onChange?.(next);
      },
      onState() {
        const next = [...shownOf(made.editor.state()), made.commands.isLost()];
        if (next.every((value, i) => value === before[i])) return;
        before = next;
        setVersion((version: number) => version + 1);
      },
    });
    now.shown = made.editor.diagram();
    setStage(made);
    const room = roomAround(host);
    if (room.narrow) setPanels({ ...NARROW_PANELS, ...room });
    return () => made.destroy();
  }, []);
  useRoom(stage, hostRef, panels, setPanels);
  useEarlier(stage, props.earlier, setPanels);
  const whitePaper = paper === 'white';
  useEffect(() => {
    stage?.editor.set({ fixed: readOnly, whitePaper, scenario });
  }, [stage, readOnly, whitePaper, scenario]);
  useEffect(() => {
    const now = latestRef.current;
    // It runs for a new stage too, which has this drawing already
    if (diagram === undefined || stage === undefined || diagram === now.given) return;
    now.given = diagram;
    if (now.echoes.isBack(diagram) || diagram === now.shown) return;
    now.shown = diagram;
    setBegun(diagram);
    stage.editor.open(diagram);
    stage.commands.fit();
  }, [stage, diagram]);

  // Another check may find something else in the same drawing
  useEffect(() => stage?.editor.set({}), [stage, props.workflow?.check]);

  const kits = useLoaded(stage, props, () => setFailed('noFormulas'));

  const open = async ([file]: readonly File[]): Promise<void> => {
    if (file === undefined || stage === undefined) return;
    const next = await openedFile(file);
    setFailed(typeof next === 'string' ? next : undefined);
    if (typeof next === 'string') return;
    setBegun(next);
    stage.editor.open(next);
    stage.commands.fit();
    const now = latestRef.current;
    now.shown = stage.editor.diagram();
    now.echoes.told(now.shown);
    now.props.onChange?.(now.shown);
  };
  const save = async (...wanted: Wanted): Promise<void> => {
    if (stage !== undefined) setFailed(await download(stage, { name, words }, ...wanted));
  };
  const toggle = (which: Parameters<typeof toggled>[1]): void =>
    setPanels((before: Panels) => toggled(before, which));
  /** Where the list lies over the drawing, it makes way for what was just put there. */
  const added = (by?: ClickEvent): void => {
    // After a press the next key is for the new shape. Who uses the keyboard stays in the list
    if (by?.detail !== 0) hostRef.current?.focus({ preventScroll: true });
    if (panels.narrow) setPanels((before: Panels) => ({ ...before, shapes: false }));
  };
  const { onSave } = props;
  const saved = onSave && (() => stage && onSave(stage.editor.diagram()));
  const actions = useActionSearch(hostRef, words, readOnly);
  const templates = useTemplateWindow(!isLimitedBy(props));
  // Else they are in the panel on the left
  const hasPageBar =
    readOnly || panels.narrow || !panels.shapes || stage?.commands.hasSlides() === true;
  const isWriting = stage?.editor.state().typing !== undefined;
  return (
    <section
      className={cx(s['editor'], ...roomClasses(panels, isWriting), className)}
      aria-label={label}
    >
      <DiagramBar
        stage={stage}
        words={words}
        locale={locale}
        readOnly={readOnly}
        templateWindow={templates}
        screens={catalogs.screens}
        isLimited={isLimitedBy(props)}
        narrow={panels.narrow}
        shapes={panels.shapes}
        format={panels.format}
        map={mapped}
        onMap={() => setMapped(!mapped)}
        onSearch={() => setSearches((times) => times + 1)}
        onFind={actions.find}
        onShapes={() => toggle('shapes')}
        onFormat={() => toggle('format')}
        commented={props.author !== undefined}
        comments={panels.comments}
        onComments={() => toggle('comments')}
        inspect={panels.inspect}
        onInspect={() => toggle('inspect')}
        text={panels.text}
        onText={() => toggle('text')}
        onOpen={props.onOpen ?? (() => askFile(fileRef.current))}
        onSave={saved}
        onDownload={(...wanted) => {
          void save(...wanted);
        }}
        onPrint={(look) => {
          void printStage(stage, name, look);
        }}
      />
      <FilePick inputRef={fileRef} accept={OPENED} onFiles={(files) => void open(files)} />
      {failed === undefined ? null : (
        <Notice tone="danger" alert onClose={() => setFailed(undefined)}>
          {words[failed]}
        </Notice>
      )}
      <HtmlLeft left={left} words={words} onClose={() => setLeft([])} />
      <div className={s['body']}>
        {readOnly ? null : (
          <ShapesPanel
            className={s['shapes']}
            isShown={panels.shapes}
            stage={stage}
            words={words}
            steps={props.workflow?.steps}
            kits={kits}
            catalogs={catalogs}
            name={name}
            own={own}
            onOwn={setOwn}
            begun={begun}
            pages={
              hasPageBar || stage === undefined ? null : (
                <PageTabs stage={stage} words={words} readOnly={false} isList />
              )
            }
            onAdded={added}
            onFailed={setFailed}
          />
        )}
        <Drawing
          hostRef={hostRef}
          helpId={helpId}
          stage={stage}
          words={words}
          readOnly={readOnly}
          asked={asked}
          templates={readOnly ? undefined : templates}
          actions={actions}
          onForms={forms.show}
          file={props.file}
          onComment={commenting.write}
          onFailed={setFailed}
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
        {stage === undefined ? null : (
          <SidePanels
            props={props}
            stage={stage}
            words={words}
            locale={locale}
            panels={panels}
            catalogs={catalogs.all}
            commenting={commenting}
            onDownload={save}
            onText={() => toggle('text')}
            forms={forms}
          />
        )}
      </div>
      <TimePanel stage={stage} words={words} />
      {stage === undefined || !hasPageBar ? null : (
        <PageTabs stage={stage} words={words} readOnly={readOnly} />
      )}
      <div id={helpId}>
        <VisuallyHidden>{words.canvasHelp}</VisuallyHidden>
      </div>
      <VisuallyHidden status>
        {stage === undefined || stage.editor.selection().length === 0 ? '' : describe(stage, words)}
      </VisuallyHidden>
    </section>
  );
}
