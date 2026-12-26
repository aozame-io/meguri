/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { Button, Muted, Notice } from '@najimu/ui/preact';

import '@najimu/ui/styles.css';
import { emit, indexEntries, on, storyFrame } from '@soroe/soroe/preview-api';
import {
  DiagramEditor,
  readDiagram,
  writeDiagram,
  type Diagram,
  type ScreenChoice,
} from 'meguri/preact';
import { useEffect, useState } from 'preact/hooks';

import { EVENTS, type Here, type Problem, type Save, type Saved } from './events';
import { wordsFor } from './words';

import s from './flowEditor.module.css';

const storiesNow = () => indexEntries().filter(({ type }) => type === 'story');
const screenList = (): ScreenChoice[] =>
  storiesNow().map(({ id, name, title }) => ({ name: id, title: name, group: title }));

/** The name comes from the file: only a story of this catalog is shown. */
function screens(id: string): HTMLElement | undefined {
  const story = storiesNow().find((one) => one.id === id);
  if (story === undefined) return undefined;
  const frame = storyFrame(id);
  frame.title = `${story.title}: ${story.name}`;
  return frame;
}

export type Flow = {
  /** The file, as `JSON.stringify` writes it. */
  readonly content: string;
  readonly key: string;
  /** Before it is saved: the page is drawn again as the file changes, maybe before the answer comes. */
  readonly onSave: (content: string) => void;
  /** This is what the file has now, and what the editor began with. */
  readonly onHeld: (content: string) => void;
};
export type Listen = (told: (content: string) => void) => void;

const again = (text: string): string => JSON.stringify(JSON.parse(text));

type FlowEditorProps = { flow: Flow; first: Diagram; answer: Here | undefined; listen: Listen };
export function FlowEditor({ flow, first, answer, listen }: FlowEditorProps) {
  const { key, onHeld } = flow;
  // Nobody answers in a catalog that was built: there it is only looked at
  const [server, setServer] = useState(answer);
  const [diagram, setDiagram] = useState(first);
  const [base, setBase] = useState({ content: flow.content, text: writeDiagram(first) });
  const [problem, setProblem] = useState<Problem | undefined>(undefined);
  // What somebody else has written into the file, while something here is not saved
  const [theirs, setTheirs] = useState<string | undefined>(undefined);
  const isChanged = writeDiagram(diagram) !== base.text;
  const take = async (content: string): Promise<void> => {
    const next = await readDiagram(content);
    setDiagram(next);
    setBase({ content, text: writeDiagram(next) });
    setTheirs(undefined);
    setProblem(undefined);
    onHeld(content);
  };
  useEffect(() => {
    listen((content) => {
      if (isChanged) {
        setTheirs(content);
        setProblem('changed');
      } else void take(content);
    });
  });
  useEffect(() => {
    const stops = [
      on(EVENTS.here, (here: Here) => {
        if (here.key === key) setServer(here);
      }),
      on(EVENTS.saved, (saved: Saved) => {
        if (saved.key !== key) return;
        setProblem(saved.problem);
        if (saved.problem !== undefined) return;
        const content = again(saved.text);
        setBase({ content, text: saved.text });
        onHeld(content);
      }),
    ];
    return () => {
      stops.forEach((stop) => {
        stop();
      });
    };
  }, [key, onHeld]);
  const words = wordsFor(document.documentElement.lang);
  const save = (now: Diagram): void => {
    const text = writeDiagram(now);
    flow.onSave(again(text));
    emit(EVENTS.save, { key, base: base.content, text } satisfies Save);
  };
  useEffect(() => {
    if (!isChanged) return undefined;
    const ask = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
    };
    addEventListener('beforeunload', ask);
    return () => {
      removeEventListener('beforeunload', ask);
    };
  }, [isChanged]);
  const title = diagram.pages[0]?.name.split('/').at(-1) ?? '';
  return (
    <div className={s['flow']}>
      <div className={s['head']}>
        <h1 className={s['title']}>{title}</h1>
        {server === undefined || !isChanged ? null : (
          <>
            <Muted>{words.unsaved}</Muted>
            <Button tone="primary" onClick={() => save(diagram)}>
              {words.save}
            </Button>
          </>
        )}
      </div>
      {problem === undefined ? null : (
        <Notice tone="danger" alert onClose={() => setProblem(undefined)}>
          {words[problem]}{' '}
          {problem === 'changed' && theirs !== undefined ? (
            <Button
              size="s"
              onClick={() => {
                void take(theirs);
              }}
            >
              {words.showFile}
            </Button>
          ) : null}
        </Notice>
      )}
      <DiagramEditor
        className={s['editor'] ?? ''}
        label={title}
        diagram={diagram}
        onChange={setDiagram}
        readOnly={server === undefined}
        screens={screens}
        screenList={screenList()}
        {...(server === undefined ? {} : { onSave: save })}
        {...(server?.author === undefined ? {} : { author: server.author })}
      />
    </div>
  );
}
