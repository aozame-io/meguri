/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { scenariosOf } from '@meguri-dev/core';
import { Button, Muted, Notice, Select } from '@najimu/ui/preact';
import { emit, indexEntries, on } from '@soroe/soroe/preview-api';
import {
  DiagramEditor,
  writeDiagram,
  type Catalog,
  type Diagram,
  type ScreenChoice,
} from 'meguri/preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

import { homeCatalog, screens } from './catalog';
import { EVENTS, type Here, type Problem, type Save, type Saved } from './events';
import { FlowList } from './flowList';
import { languageNow } from './language';
import { storyNamed } from './storyName';
import { widen } from './widen';
import { wordsFor } from './words';

import s from './flowEditor.module.css';

const storiesNow = () => indexEntries().filter(({ type }) => type === 'story');
/** The stories, and those in the drawing that stop on their way. */
function screenList({ pages }: Diagram, after: (name: string, until: number) => string) {
  const stories = storiesNow();
  const shown = pages.flatMap(({ things }) =>
    things.flatMap(({ data }) => data?.find(({ name }) => name === 'screen')?.value ?? []),
  );
  const partly = [...new Set(shown)].flatMap((value): ScreenChoice[] => {
    const { id, until } = storyNamed(value);
    const story = stories.find((one) => one.id === id);
    if (until === undefined || story === undefined) return [];
    return [{ name: value, title: after(story.name, until), group: story.title }];
  });
  const whole = stories.map(({ id, name, title }) => ({ name: id, title: name, group: title }));
  // Those of one group stand together
  const order = [...new Set(whole.map(({ group }) => group))];
  return [...whole, ...partly].toSorted(
    (a, b) => order.indexOf(a.group ?? '') - order.indexOf(b.group ?? ''),
  );
}

export type Flow = {
  /** The file, as `JSON.stringify` writes it. */
  readonly content: string;
  readonly key: string;
  /** Before it is saved: the page is drawn again as the file changes, maybe before the answer comes. */
  readonly onSave: (content: string) => void;
  /** This is what the file has now, and what the editor began with. */
  readonly onHeld: (content: string) => void;
  /** The drawing of what the file has. */
  readonly read: (content: string) => Promise<Diagram>;
  /** What is on the page and not in the file yet; `undefined` when that is nothing. */
  readonly onEdit?: ((unsaved: Diagram | undefined) => void) | undefined;
  /** Where nothing can be saved, it can be changed all the same. */
  readonly tryOut?: boolean | undefined;
  /** For a part of a page, which has a title over it already. Left out, it is the title of the page. */
  readonly title?: string | undefined;
  /** The play functions that failed, in words. */
  readonly failed?: readonly string[] | undefined;
};
/** `now` has what was not saved yet, too. */
export type First = { readonly now: Diagram; readonly saved: Diagram };
export type Listen = (told: (content: string) => void) => void;

const again = (text: string): string => JSON.stringify(JSON.parse(text));

type FlowEditorProps = { flow: Flow; first: First; answer: Here | undefined; listen: Listen };
export function FlowEditor({ flow, first, answer, listen }: FlowEditorProps) {
  const { key, onHeld } = flow;
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => (ref.current === null ? undefined : widen(ref.current)), []);
  // Nobody answers in a catalog that was built: there it is only looked at, or tried out
  const [server, setServer] = useState(answer);
  const isTrial = server === undefined && flow.tryOut === true;
  const isFixed = server === undefined && !isTrial;
  const [diagram, setDiagram] = useState(first.now);
  const [base, setBase] = useState({ content: flow.content, text: writeDiagram(first.saved) });
  const [scenario, setScenario] = useState('');
  const [problem, setProblem] = useState<Problem | undefined>(undefined);
  // What somebody else has written into the file, while something here is not saved
  const [theirs, setTheirs] = useState<string | undefined>(undefined);
  const isChanged = writeDiagram(diagram) !== base.text;
  const take = async (content: string): Promise<void> => {
    const next = await flow.read(content);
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
        setTheirs(saved.theirs);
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
  const { onEdit } = flow;
  useEffect(() => {
    onEdit?.(isChanged ? diagram : undefined);
  }, [diagram, isChanged, onEdit]);
  const language = languageNow();
  const words = wordsFor(language);
  const [home, setHome] = useState<Catalog | undefined>(undefined);
  useEffect(() => {
    const read = async (): Promise<void> => {
      setHome(await homeCatalog(words.here));
    };
    void read();
  }, [words]);
  const save = (now: Diagram): void => {
    const text = writeDiagram(now);
    flow.onSave(again(text));
    emit(EVENTS.save, { key, base: base.content, text } satisfies Save);
  };
  useEffect(() => {
    if (!isChanged || isTrial) return undefined;
    const ask = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
    };
    addEventListener('beforeunload', ask);
    return () => {
      removeEventListener('beforeunload', ask);
    };
  }, [isChanged, isTrial]);
  const [page] = diagram.pages;
  const scenarios = page === undefined ? [] : scenariosOf(diagram, page);
  // One that is no longer in the file is chosen no more
  const chosen = scenarios.find(({ id }) => id === scenario)?.id;
  const title = flow.title ?? diagram.pages[0]?.name.split('/').at(-1) ?? '';
  return (
    <div className={s['flow']} ref={ref}>
      <div className={s['head']}>
        {flow.title === undefined ? (
          <h1 className={s['title']}>{title}</h1>
        ) : (
          <h2 id="interaction-flow" className={s['title']}>
            {title}
          </h2>
        )}
        {scenarios.length === 0 ? null : (
          <Select
            aria-label={words.scenario}
            value={chosen ?? ''}
            onChange={(event) => setScenario(event.currentTarget.value)}
          >
            <option value="">{words.allScenarios}</option>
            {scenarios.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </Select>
        )}
        {isTrial ? <Muted>{words.trial}</Muted> : null}
        {server === undefined || !isChanged ? null : (
          <>
            <Muted>{words.unsaved}</Muted>
            <Button emphasis="strong" onClick={() => save(diagram)}>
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
      {flow.failed === undefined || flow.failed.length === 0 ? null : (
        <Notice tone="warning">
          {flow.failed.map((text) => (
            <div key={text}>{text}</div>
          ))}
          {words.playsMissing}
        </Notice>
      )}
      <DiagramEditor
        className={s['editor'] ?? ''}
        label={title}
        diagram={diagram}
        onChange={setDiagram}
        readOnly={isFixed}
        locale={language}
        screens={screens}
        {...(chosen === undefined ? {} : { scenario: chosen })}
        screenList={screenList(diagram, words.after)}
        {...(home === undefined ? {} : { catalogs: [home] })}
        {...(server === undefined ? {} : { onSave: save })}
        {...(server?.author === undefined ? {} : { author: server.author })}
      />
      <FlowList
        diagram={diagram}
        words={words}
        // To look at another story of a screen is no edit where nothing can be edited
        onPick={isFixed ? setDiagram : undefined}
      />
    </div>
  );
}
