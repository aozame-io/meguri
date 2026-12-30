/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Editor, Thing } from '@meguri-dev/core';
import { tagsIn } from '@meguri-dev/core/internal';

import { EyeIcon, EyeOffIcon, PlusIcon } from '#icons';
import { useRef, useState } from '#jsx';
import { Choice, Heading, Muted, RowButton, TextField, ToolButton } from '#najimu-ui';

import type { KeyEvent } from './events';
import { Fold } from './fold';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type TagProps = { commands: Commands; words: DiagramWords };

/** The tags of the page while nothing is chosen: a press on one chooses all that have it. */
export function TagsPart({ commands, words }: TagProps) {
  const tags = commands.tags();
  if (tags.length === 0) return null;
  return (
    <section className={s['part']} aria-label={words.tags}>
      <Heading level={3} className={s['title']}>
        {words.tags}
      </Heading>
      <ul className={s['layers']}>
        {tags.map(({ name, count, hidden }) => (
          <li key={name}>
            <RowButton
              size="s"
              truncate
              title={<span title={words.chooseTag(name, count)}>{name}</span>}

              disabled={hidden}
              onClick={() => commands.chooseTag(name)}
              actions={
                <ToolButton
                  size="s"
                  icon={hidden ? <EyeOffIcon /> : <EyeIcon />}
                  label={words.hideTag(name)}
                  pressed={hidden}
                  onClick={() => commands.hideTag(name, !hidden)}
                />
              }
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Which tags of the page the chosen things have, and a field for another one. */
type TagRowsProps = TagProps & { editor: Editor; chosen: readonly Thing[] };
export function TagRows({ editor, commands, words, chosen }: TagRowsProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [isRefused, setIsRefused] = useState(false);
  const add = (): void => {
    const field = ref.current?.querySelector('input') ?? null;
    if (field === null) return;
    const [tag, more] = tagsIn(field.value);
    const isTag = tag !== undefined && more === undefined;
    setIsRefused(!isTag);
    if (!isTag) return;
    field.value = '';
    commands.putTag(tag, true);
  };
  return (
    <section className={s['part']} aria-label={words.tags}>
      <Fold
        editor={editor}
        title={words.tags}
        isSet={chosen.some(({ tags = [] }) => tags.length > 0)}
      >
        {commands.tags().map(({ name }) => (
          <Choice
            key={name}
            type="checkbox"
            checked={chosen.every(({ tags = [] }) => tags.includes(name))}
            onChange={(on: boolean) => commands.putTag(name, on)}
          >
            {name}
          </Choice>
        ))}
        <div ref={ref} className={s['layer']}>
          <TextField
            aria-label={words.tagName}
            placeholder={words.tagName}
            invalid={isRefused}
            onInput={() => setIsRefused(false)}
            onKeyDown={(event: KeyEvent) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              add();
            }}
          />
          <ToolButton icon={<PlusIcon />} label={words.addTag} onClick={add} />
        </div>
        <div role="status">{isRefused ? <Muted>{words.tagRefused}</Muted> : null}</div>
      </Fold>
    </section>
  );
}
