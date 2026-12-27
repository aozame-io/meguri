import { ja, SegmentedControl, TabPanel, Tabs, UiProvider } from '@najimu/ui/react';
import { lazy, Suspense, use, useMemo, useState } from 'react';

import { newBoard } from './board';
import { Filling } from './Filling';
import type { Answers } from './form';
import { load, save, type Entry, type Kept } from './kept';
import { Reading } from './Reading';
import { sheetFor } from './sheet';
import { lang, NAME, say } from './words';

// Who only fills in a form does not load what it is made with
const Maker = lazy(async () => ({ default: (await import('./Maker')).Maker }));
const BoardMaker = lazy(async () => ({ default: (await import('./BoardMaker')).BoardMaker }));
const SheetMaker = lazy(async () => ({ default: (await import('./SheetMaker')).SheetMaker }));

const PARTS = [
  { id: 'make', title: say('Make', '編集') },
  { id: 'fill', title: say('Fill in', '入力') },
  { id: 'read', title: say('Read', '閲覧') },
] as const;
type Part = (typeof PARTS)[number]['id'];
const LAYOUTS = [
  { id: 'screen', title: say('Screen', '画面') },
  { id: 'sheet', title: say('Paper', '印刷') },
  { id: 'boards', title: say('Boards', '一覧') },
] as const;
const WIDTHS = [
  { id: 'full', title: say('This screen', 'この画面'), width: undefined },
  { id: 'tablet', title: say('Tablet', 'タブレット'), width: 640 },
  { id: 'phone', title: say('Phone', 'スマホ'), width: 360 },
] as const;

const loaded = load();

function FormMaker() {
  const [kept, setKept] = useState(use(loaded));
  const [part, setPart] = useState<Part>('make');
  const [open, setOpen] = useState<string>();
  const [answers, setAnswers] = useState<Answers>({});
  /** One that was saved, while it is changed. */
  const [old, setOld] = useState<Entry>();
  const [width, setWidth] = useState<(typeof WIDTHS)[number]['id']>('full');
  const [layout, setLayout] = useState<(typeof LAYOUTS)[number]['id']>('screen');
  const { title, form, entries } = kept;
  const sheet = useMemo(() => kept.sheet ?? sheetFor(form, title), [kept.sheet, form, title]);
  const boards = useMemo(() => kept.boards ?? [newBoard(form)], [kept.boards, form]);
  const change = (next: Partial<Kept>): void => {
    const all = { ...kept, ...next };
    setKept(all);
    save(all);
  };
  const views = {
    make: () => {
      const choice = (
        <>
          <input
            className="name"
            aria-label={say('Name of the form', 'フォームの名前')}
            value={title}
            onChange={(event) => change({ title: event.currentTarget.value })}
          />
          <SegmentedControl
            label={say('What is laid out', '並び')}
            items={LAYOUTS}
            value={layout}
            onChange={setLayout}
          />
        </>
      );
      return (
        <>
          {layout === 'screen' && (
            <Maker diagram={form} onChange={(next) => change({ form: next })}>
              {choice}
            </Maker>
          )}
          {layout === 'boards' && (
            <BoardMaker
              form={form}
              boards={boards}
              entries={entries}
              onChange={(next) => change({ boards: next })}
              onOpen={(id) => {
                setOpen(id);
                setPart('read');
              }}
            >
              {choice}
            </BoardMaker>
          )}
          {layout === 'sheet' && (
            <SheetMaker
              form={form}
              title={title}
              diagram={sheet}
              onChange={(next) => change({ sheet: next })}
            >
              {choice}
            </SheetMaker>
          )}
        </>
      );
    },
    fill: () => (
      <div className="page stack">
        <div className="bar">
          <h2>{old === undefined ? title : say(`Change: ${title}`, `${title}を入力し直す`)}</h2>
          <div className="widths">
            <SegmentedControl
              label={say('How wide', '見る幅')}
              items={WIDTHS}
              value={width}
              onChange={setWidth}
            />
          </div>
        </div>
        <div
          className="tried stack"
          style={{ maxWidth: WIDTHS.find(({ id }) => id === width)?.width }}
        >
          <Filling
            key={old?.id}
            form={old?.form ?? form}
            answers={answers}
            onAnswers={setAnswers}
            onLeave={
              old &&
              (() => {
                setOld(undefined);
                setAnswers({});
                setPart('read');
              })
            }
            onSave={(all) => {
              const { id, at } = old ?? { id: crypto.randomUUID(), at: Date.now() };
              const entry: Entry = { id, at, form: old?.form ?? form, answers: all };
              change({
                entries: old
                  ? entries.map((one) => (one.id === id ? entry : one))
                  : [entry, ...entries],
              });
              setOld(undefined);
              setAnswers({});
              setOpen(id);
              setPart('read');
            }}
          />
        </div>
      </div>
    ),
    read: () => (
      <Reading
        title={title}
        sheet={sheet}
        form={form}
        boards={boards}
        entries={entries}
        open={open}
        onOpen={setOpen}
        onChange={(entry) => {
          setOld(entry);
          setAnswers(entry.answers);
          setPart('fill');
        }}
        onDelete={(entry) => {
          change({ entries: entries.filter((one) => one !== entry) });
          setOpen(undefined);
        }}
      />
    ),
  };
  return (
    <>
      <header>
        <h1>{NAME}</h1>
        <Tabs
          id="part"
          label={say('Pages', 'ページ')}
          items={PARTS}
          selected={part}
          onSelect={setPart}
        />
        <a href={lang === 'ja' ? '?lang=en' : '?lang=ja'} lang={lang === 'ja' ? 'en' : 'ja'}>
          {say('日本語', 'English')}
        </a>
      </header>
      <main>
        <TabPanel tabs="part" selected={part}>
          <div className="stack">
            <Suspense fallback={<p>{say('Loading…', '読み込んでいます…')}</p>}>
              {views[part]()}
            </Suspense>
          </div>
        </TabPanel>
      </main>
    </>
  );
}

export default function App() {
  return (
    <UiProvider locale={lang === 'ja' ? 'ja-JP' : 'en-US'} theme="system" words={{ ja }}>
      <Suspense fallback={<p>{say('Loading…', '読み込んでいます…')}</p>}>
        <FormMaker />
      </Suspense>
    </UiProvider>
  );
}
