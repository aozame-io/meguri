import { Button, ja, SegmentedControl, TabPanel, Tabs, UiProvider } from '@najimu/ui/react';
import { lazy, Suspense, use, useState } from 'react';

import { Filling } from './Filling';
import type { Answers } from './form';
import { load, save, type Entry, type Kept } from './kept';
import { Reading } from './Reading';
import { lang, NAME, say } from './words';

// Who only fills in a form does not load what it is made with
const Maker = lazy(async () => ({ default: (await import('./Maker')).Maker }));

const PARTS = [
  { id: 'make', title: say('Make', '編集') },
  { id: 'fill', title: say('Fill in', '入力') },
  { id: 'read', title: say('Read', '閲覧') },
] as const;
type Part = (typeof PARTS)[number]['id'];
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
  const { form, entries } = kept;
  const change = (next: Partial<Kept>): void => {
    const all = { ...kept, ...next };
    setKept(all);
    save(all);
  };
  const views = {
    make: () => <Maker diagram={form} onChange={(next) => change({ form: next })} />,
    fill: () => (
      <>
        <div className="row">
          <div className="widths">
            <SegmentedControl
              label={say('How wide', '見る幅')}
              items={WIDTHS}
              value={width}
              onChange={setWidth}
            />
          </div>
          {old !== undefined && (
            <Button
              onClick={() => {
                setOld(undefined);
                setAnswers({});
              }}
            >
              {say('Leave it as it was', '変更をやめる')}
            </Button>
          )}
        </div>
        <div style={{ maxWidth: WIDTHS.find(({ id }) => id === width)?.width }}>
          <Filling
            key={old?.id}
            form={old?.form ?? form}
            answers={answers}
            onAnswers={setAnswers}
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
      </>
    ),
    read: () => (
      <Reading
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
    <main>
      <header>
        <h1>{NAME}</h1>
        <a href={lang === 'ja' ? '?lang=en' : '?lang=ja'} lang={lang === 'ja' ? 'en' : 'ja'}>
          {say('日本語', 'English')}
        </a>
      </header>
      <Tabs
        id="part"
        label={say('Pages', 'ページ')}
        items={PARTS}
        selected={part}
        onSelect={setPart}
      />
      <TabPanel tabs="part" selected={part}>
        <div className="stack">
          <Suspense fallback={<p>{say('Loading…', '読み込んでいます…')}</p>}>
            {views[part]()}
          </Suspense>
        </div>
      </TabPanel>
    </main>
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
