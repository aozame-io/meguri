/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The panels of the board editor: which parts there are, a new one before it comes to the board, and one that is there. */
import { ArrowLeftIcon, CloseIcon, PlusIcon, TrashIcon } from '@najimu/icons/preact';
import {
  Button,
  Card,
  Dialog,
  Drawer,
  Heading,
  Muted,
  Notice,
  Stack,
  ToolButton,
} from '@najimu/ui/preact';
import type { FormField } from 'meguri/preact';
import { useEffect, useRef, useState } from 'preact/hooks';

import { changed } from './changed';
import { freeTitle } from './design';
import { fieldOf, PARTS, titleOf } from './form';
import { ICONS } from './icons';
import type { PartProps } from './part';
import { KIND_GROUPS, KINDS } from './partKinds';
import { PartSettings, type Made, type PartChange } from './partSettings';
import { PartView } from './partView';
import { DELETE, say } from './words';

const CLOSE = say('Close', '閉じる');

type Known = Pick<PartProps, 'tables' | 'library' | 'go' | 'user' | 'kept'> &
  Made & { titles: readonly string[] };
type AddingProps = Known & {
  /** Those that are there. */
  parts: readonly FormField[];
  isNarrow: boolean;
  /** What is wrong with a new one. */
  problemsIn: (part: FormField) => readonly string[];
  onAdd: (part: FormField) => void;
  onClose: () => void;
};
function freshPart(kind: string, parts: readonly FormField[]): FormField {
  const { title = kind, data = {}, span = 1 } = PARTS.find(({ name }) => name === kind) ?? {};
  const names = parts.map(({ text }) => ({ name: text }));
  const part = { id: crypto.randomUUID(), kind, text: title, data, span };
  const box = { x: 0, y: 0, width: 0, height: 0 };
  // Two fields need different names
  return { ...part, box, text: fieldOf({ ...part, box }) ? freeTitle(title, names) : title };
}
/** First what there is, then the one that was chosen as it will be. Only a press on the last button brings it to the board. */
export function Adding({ parts, isNarrow, problemsIn, onAdd, onClose, ...known }: AddingProps) {
  const [part, setPart] = useState<FormField>();
  const [isAsked, setIsAsked] = useState(false);
  const wrong = part === undefined || !isAsked ? [] : problemsIn(part);
  const choose = (kind?: string): void => {
    setIsAsked(false);
    setPart(kind === undefined ? undefined : freshPart(kind, parts));
  };
  const inside =
    part === undefined ? (
      <Stack>
        {KIND_GROUPS.map(({ title, kinds }) => (
          <section key={title}>
            <Heading level={3}>{title}</Heading>
            <div className="kinds">
              {kinds.map((kind) => (
                <Card key={kind}>
                  <Stack gap="m">
                    <Stack row gap="s">
                      {ICONS[kind]}
                      <strong>{titleOf(kind)}</strong>
                    </Stack>
                    <div className="sample" inert>
                      {KINDS[kind]?.sample}
                    </div>
                    <Muted>{KINDS[kind]?.says}</Muted>
                    <div>
                      <Button
                        aria-label={say(`Choose: ${titleOf(kind)}`, `選ぶ：${titleOf(kind)}`)}
                        onClick={() => choose(kind)}
                      >
                        {say('Choose', '選ぶ')}
                      </Button>
                    </div>
                  </Stack>
                </Card>
              ))}
            </div>
          </section>
        ))}
      </Stack>
    ) : (
      <Stack>
        <div>
          <Button quiet onClick={() => choose()}>
            <ArrowLeftIcon />
            {say('Other parts', 'ほかのパーツ')}
          </Button>
        </div>
        <Muted>{KINDS[part.kind]?.says}</Muted>
        <div className="making">
          <Card level={3} title={say('How it looks', '見た目')}>
            <PartView {...known} part={part} isFirst />
          </Card>
          <PartSettings
            {...known}
            part={part}
            change={(next: PartChange) => setPart(changed(part, next))}
          />
        </div>
        {wrong.map((text) => (
          <Notice key={text} tone="warning" alert>
            {text}
          </Notice>
        ))}
        <div className="does">
          <Button onClick={onClose}>{say('Cancel', 'キャンセル')}</Button>
          <Button
            tone="primary"
            onClick={() => {
              setIsAsked(true);
              if (problemsIn(part).length === 0) onAdd(part);
            }}
          >
            <PlusIcon />
            {say('Add it', '追加')}
          </Button>
        </div>
      </Stack>
    );
  const title = part === undefined ? say('Add a part', 'パーツを追加') : titleOf(part.kind);
  return isNarrow ? (
    <Drawer open side="bottom" title={title} onClose={onClose}>
      {inside}
    </Drawer>
  ) : (
    <Dialog open wide title={title} onClose={onClose} className="adding">
      {inside}
    </Dialog>
  );
}

type EditingProps = Known & {
  part: FormField;
  isNarrow: boolean;
  change: (change: PartChange) => void;
  onDelete: () => void;
  onClose: () => void;
};
/** What is changed is on the board at once: beside it, and on a phone in front of it with the part on top. */
export function Editing({ part, isNarrow, change, onDelete, onClose, ...known }: EditingProps) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  const settings = <PartSettings {...known} part={part} change={change} />;
  const remove = (
    <Button tone="danger" onClick={onDelete}>
      <TrashIcon />
      {DELETE}
    </Button>
  );
  if (isNarrow)
    return (
      <Drawer open side="bottom" title={titleOf(part.kind)} onClose={onClose}>
        <Stack>
          <PartView {...known} part={part} isFirst />
          {settings}
          <div>{remove}</div>
        </Stack>
      </Drawer>
    );
  return (
    <aside
      ref={ref}
      className="panel"
      tabIndex={-1}
      aria-label={say('Settings of the part', 'パーツの設定')}
    >
      <div className="head">
        <Heading level={2}>{titleOf(part.kind)}</Heading>
        <ToolButton icon={<CloseIcon />} label={CLOSE} onClick={onClose} />
      </div>
      {settings}
      <div>{remove}</div>
    </aside>
  );
}
