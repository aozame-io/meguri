/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { Button, Empty, Heading, Notice, SegmentedControl } from '@najimu/ui/preact';
import { mathjax } from 'meguri/math';
import { DiagramEditor, type Diagram } from 'meguri/preact';

import { useEffect, useRef, useState } from '#jsx';

import type { Version } from './history';
import { historyWords, type HistoryWords } from './historyWords';
import type { Past } from './past';
import type { Session } from './sessionState';
import type { Language } from './words';

import s from './history.module.css';

type Way = 'was' | 'since';
type Shown = { key: string; diagram: Diagram };
type HistoryViewProps = { language: Language; name: string; session: Session; title: string };

/** Those of one day under its name. */
const daysOf = (
  versions: readonly Version[],
  language: Language,
): [day: string, versions: Version[]][] => {
  const format = new Intl.DateTimeFormat(language, { dateStyle: 'full' });
  return [...Map.groupBy(versions, ({ time }) => format.format(time))];
};

type TimesProps = {
  versions: readonly Version[];
  chosen: string | undefined;
  language: Language;
  words: HistoryWords;
  onChoose: (key: string) => void;
};
function Times({ versions, chosen, language, words, onChoose }: TimesProps) {
  const format = new Intl.DateTimeFormat(language, { timeStyle: 'short' });
  return (
    <>
      {daysOf(versions, language).map(([day, those]) => (
        <section key={day} aria-label={day}>
          <Heading level={2} className={s['day']}>
            {day}
          </Heading>
          <ul className={s['times']}>
            {those.map(({ key, time, reason }) => (
              <li key={key}>
                {/* oxlint-disable-next-line react/forbid-elements -- Najimu has no list of such rows yet: its `NavList` has only links */}
                <button
                  type="button"
                  className={s['time']}
                  aria-current={key === chosen ? 'true' : undefined}
                  onClick={() => onChoose(key)}
                >
                  <time dateTime={new Date(time).toISOString()}>{format.format(time)}</time>
                  {reason === undefined ? null : (
                    <span className={s['reason']}>{words.reasons[reason]}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/** The earlier states of the drawing, over it: each can be looked at, compared with the one of now, and taken back. */
export function HistoryView({ language, name, session, title }: HistoryViewProps) {
  const words = historyWords[language];
  const backRef = useRef<HTMLButtonElement>(null);
  const [past, setPast] = useState<Past | undefined>(undefined);
  const [chosen, setChosen] = useState<string | undefined>(undefined);
  const [shown, setShown] = useState<Shown | undefined>(undefined);
  const [way, setWay] = useState<Way>('was');
  const [isUnread, setIsUnread] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  useEffect(() => {
    const before = document.activeElement;
    backRef.current?.focus();
    const read = async (): Promise<void> => {
      const found = await session.past();
      setPast(found);
      setChosen(found.versions[0]?.key);
    };
    void read();
    return () => {
      // What it covers can be used again a moment later
      setTimeout(() => {
        if (before instanceof HTMLElement) before.focus({ preventScroll: true });
      });
    };
  }, [session]);
  useEffect(() => {
    if (chosen === undefined) return undefined;
    let isLate = false;
    const read = async (): Promise<void> => {
      try {
        const diagram = await session.readVersion(chosen);
        if (isLate) return;
        setShown({ key: chosen, diagram });
        setIsUnread(false);
      } catch {
        if (isLate) return;
        setShown(undefined);
        setIsUnread(true);
      }
    };
    void read();
    return () => {
      isLate = true;
    };
  }, [session, chosen]);
  const versions = past?.versions ?? [];
  const isReady = shown !== undefined && shown.key === chosen;
  const isCompared = way === 'since' && past !== undefined;
  const restore = async (): Promise<void> => {
    if (shown === undefined) return;
    setIsBusy(true);
    await session.restore(shown.diagram);
  };
  return (
    <section className={s['history']} aria-label={name}>
      <header className={s['head']}>
        <Button ref={backRef} size="s" onClick={() => session.lay(undefined)}>
          {words.backToDrawing}
        </Button>
        <Heading level={1} className={s['title']}>{`${name}: ${title}`}</Heading>
        {versions.length === 0 ? null : (
          <>
            <SegmentedControl<Way>
              label={words.lookAt}
              value={way}
              onChange={setWay}
              items={[
                { id: 'was', title: words.asItWas },
                { id: 'since', title: words.sinceThen },
              ]}
            />
            <Button
              size="s"
              emphasis="strong"
              busy={isBusy}
              disabled={!isReady}
              onClick={() => void restore()}
            >
              {words.restore}
            </Button>
          </>
        )}
      </header>
      {isUnread ? (
        <Notice tone="danger" alert onClose={() => setIsUnread(false)}>
          {words.notRead}
        </Notice>
      ) : null}
      {past !== undefined && versions.length === 0 ? (
        <div className={s['none']}>
          <Empty title={words.noHistory}>{words.noHistoryText}</Empty>
        </div>
      ) : (
        <div className={s['body']}>
          <nav className={s['list']} aria-label={name}>
            <Times
              versions={versions}
              chosen={chosen}
              language={language}
              words={words}
              onChoose={setChosen}
            />
            <p className={s['about']}>{words.aboutHistory}</p>
          </nav>
          {shown === undefined ? null : (
            <DiagramEditor
              className={s['drawing']}
              label={isCompared ? words.sinceThen : words.asItWas}
              name={title.replace(/\.[a-z]+$/iu, '')}
              diagram={isCompared ? past.now : shown.diagram}
              earlier={isCompared ? shown.diagram : undefined}
              formulas={mathjax}
              readOnly
            />
          )}
        </div>
      )}
    </section>
  );
}
