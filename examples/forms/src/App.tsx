import { Button, Card, ja, TabPanel, Tabs, UiProvider } from '@najimu/ui/react';
import { lazy, Suspense, use, useState } from 'react';

import { Inbox } from './Inbox';
import { load, newKind, save, type Kept, type Kind, type Sent } from './kinds';
import { Request } from './Request';
import { lang, say } from './words';

// Who only sends a request does not load what a form is made with
const Builder = lazy(async () => ({ default: (await import('./Builder')).Builder }));

const PARTS = [
  { id: 'request', title: say('Send a request', '申請する') },
  { id: 'inbox', title: say('Requests', '届いた申請') },
  { id: 'forms', title: say('Make forms', 'フォームを作る') },
] as const;
type Part = (typeof PARTS)[number]['id'];

const loaded = load();

type ListProps = { kinds: readonly Kind[]; press: string; onPress: (kind: Kind) => void };
const List = ({ kinds, press, onPress }: ListProps) => (
  <div className="cards">
    {kinds.map((kind) => (
      <Card key={kind.id} title={kind.name} level={2}>
        <Button aria-label={`${press}: ${kind.name}`} onClick={() => onPress(kind)}>
          {press}
        </Button>
      </Card>
    ))}
  </div>
);

function Requests() {
  const [kept, setKept] = useState(use(loaded));
  const [part, setPart] = useState<Part>('request');
  const [open, setOpen] = useState<string>();
  const { kinds, sent } = kept;
  const change = (next: Partial<Kept>): void => {
    const all = { ...kept, ...next };
    setKept(all);
    save(all);
  };
  const go = (next: Part): void => {
    setPart(next);
    setOpen(undefined);
  };
  const close = (): void => setOpen(undefined);
  const kind = kinds.find(({ id }) => id === open);
  const views = {
    request: () =>
      kind === undefined ? (
        <List kinds={kinds} press={say('Fill in', '入力する')} onPress={({ id }) => setOpen(id)} />
      ) : (
        <Request
          kind={kind}
          onClose={close}
          onSend={(answers) => {
            const one: Sent = { ...kind, id: crypto.randomUUID(), answers, approvals: 0 };
            change({ sent: [one, ...sent] });
            setPart('inbox');
            setOpen(one.id);
          }}
        />
      ),
    inbox: () => (
      <Inbox
        sent={sent}
        open={open}
        onOpen={setOpen}
        onApprove={(id) =>
          change({
            sent: sent.map((one) =>
              one.id === id ? { ...one, approvals: one.approvals + 1 } : one,
            ),
          })
        }
      />
    ),
    forms: () =>
      kind === undefined ? (
        <>
          <div>
            <Button
              tone="primary"
              onClick={() => {
                const made = newKind();
                change({ kinds: [...kinds, made] });
                setOpen(made.id);
              }}
            >
              {say('New form', '新しいフォーム')}
            </Button>
          </div>
          <List kinds={kinds} press={say('Change', '編集する')} onPress={({ id }) => setOpen(id)} />
        </>
      ) : (
        <Builder
          key={kind.id}
          kind={kind}
          onChange={(next) =>
            change({ kinds: kinds.map((one) => (one.id === kind.id ? { ...one, ...next } : one)) })
          }
          onClose={close}
          onDelete={() => {
            const isSure = confirm(
              say(
                `Delete “${kind.name}”? It cannot be undone.`,
                `「${kind.name}」を削除しますか？元に戻せません。`,
              ),
            );
            if (!isSure) return;
            change({ kinds: kinds.filter((one) => one !== kind) });
            close();
          }}
        />
      ),
  };
  return (
    <main>
      <header>
        <h1>{say('Requests', '申請アプリ')}</h1>
        <a href={lang === 'ja' ? '?lang=en' : '?lang=ja'} lang={lang === 'ja' ? 'en' : 'ja'}>
          {say('日本語', 'English')}
        </a>
      </header>
      <Tabs id="part" label={say('Pages', 'ページ')} items={PARTS} selected={part} onSelect={go} />
      <TabPanel tabs="part" selected={part}>
        <div className="page">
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
        <Requests />
      </Suspense>
    </UiProvider>
  );
}
