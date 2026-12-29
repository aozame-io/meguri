/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { Choice, TabPanel, Tabs, UiProvider, ja, zhHans } from '@najimu/ui/preact';
import { DiagramEditor, type DiagramEditorProps } from 'meguri/preact';

import { useState } from '#jsx';

import type { DrawingId, Drawings } from './drawings';
import type { Language, Words } from './words';

import s from './demo.module.css';

export type DemoProps = Required<Pick<DiagramEditorProps, 'screens' | 'screenList'>> & {
  language: Language;
  words: Words;
  drawings: Drawings;
};

/** What the parts of Najimu say themselves. */
const WORDS = { ja, 'zh-Hans': zhHans };
/** The color of meguri. */
const TOKENS = { accent: { light: '#5b5bd6', dark: '#8f8ff0' } };
const HINTS = { flow: 'tryFlow', screens: 'tryScreens', empty: 'tryEmpty' } as const;
const TABS = 'drawings';

/** The editor as an app would have it, with a row above it to choose what to try. */
export function Demo({ language, words, drawings, screens, screenList }: DemoProps) {
  const [selected, setSelected] = useState<DrawingId>('flow');
  const [readOnly, setReadOnly] = useState(false);
  const [now, setNow] = useState(drawings);
  const items = (['flow', 'screens', 'empty'] as const).map((id) => ({ id, title: words[id] }));
  return (
    <UiProvider locale={language} theme="system" tokens={TOKENS} words={WORDS}>
      <main className={s['demo']}>
        <header className={s['head']}>
          <h1 className={s['name']}>meguri</h1>
          <p className={s['about']}>{words.about}</p>
          <p className={s['kept']}>{words.kept}</p>
        </header>
        <div className={s['choose']}>
          <Tabs
            id={TABS}
            label={words.choose}
            items={items}
            selected={selected}
            onSelect={setSelected}
          />
          <Choice type="checkbox" checked={readOnly} onChange={setReadOnly}>
            {words.lookOnly}
          </Choice>
        </div>
        <TabPanel tabs={TABS} selected={selected}>
          <p className={s['hint']}>{words[HINTS[selected]]}</p>
          {/* Each has an editor of its own, so that undo does not bring back another drawing */}
          <DiagramEditor
            key={selected}
            className={s['editor']}
            label={words[selected]}
            name={selected}
            diagram={now[selected]}
            onChange={(diagram) => setNow((before) => ({ ...before, [selected]: diagram }))}
            readOnly={readOnly}
            author={words.you}
            screens={screens}
            screenList={screenList}
          />
        </TabPanel>
      </main>
    </UiProvider>
  );
}
