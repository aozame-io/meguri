/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Thing, ThingId } from '@meguri-dev/core';
import { offeredName, plain, type Entry } from '@meguri-dev/core/internal';

import {
  ChevronRightIcon,
  EyeIcon,
  EyeOffIcon,
  LayersIcon,
  LineIcon,
  LockIcon,
  SquareDashedIcon,
} from '#icons';
import { useMemo } from '#jsx';
import { Tool } from '#najimu-ui';

import { cx } from './cx';
import { dragEntry } from './dragEntry';
import { EntryName } from './entryName';
import type { PressEvent } from './events';
import { ShapeIcon } from './shapeIcon';
import type { DiagramWords } from './words';

import s from './outline.module.css';

type Pressed = { detail: number; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean };

/** What it is, before its name. */
function KindIcon({ thing }: { thing: Thing }) {
  if (thing.kind === 'layer') return <LayersIcon />;
  if (thing.kind === 'line') return <LineIcon />;
  if (thing.shape === 'group') return <SquareDashedIcon />;
  return <ShapeIcon shape={offeredName(thing.shape)} />;
}

/** The name that it was given; a layer has it as its text. */
const ownNameOf = (thing: Thing): string => {
  if (thing.kind === 'layer') return plain(thing.text);
  return (thing.kind === 'shape' ? thing.component?.name : undefined) ?? thing.name ?? '';
};

export type OutlineRowProps = {
  entry: Entry;
  title: string;
  /** What the line in the tree is named by. */
  nameId: string;
  level: number;
  /** Whether what lies in it is listed, or nothing for what holds nothing. */
  isOpen: boolean | undefined;
  /** Whether the keyboard is on this line. */
  isCurrent: boolean;
  isChosen: boolean;
  /** Whether its name is typed now. */
  isNamed: boolean;
  words: DiagramWords;
  commands: Commands;
  /** Whether that thing can hold what is dragged in the list. Always the same function. */
  canHold: (id: string) => boolean;
  /** Its name is to be typed, or is no more. Always the same function. */
  onName: (id: ThingId | undefined) => void;
  /** Gives the keyboard back to the line. Always the same function. */
  onFocus: (id: ThingId) => void;
};

/** One line of the list: its name, and whether it is seen and can be changed. */
export function OutlineRow(props: OutlineRowProps) {
  const { entry, title, nameId, level, isOpen, isCurrent, isChosen, isNamed } = props;
  const { words, commands, canHold, onName, onFocus } = props;
  // Each step of an edit draws the whole list anew, and in nearly all lines nothing has changed
  return useMemo(() => {
    const { id, thing } = entry;
    const tabIndex = isCurrent ? 0 : -1;
    return (
      <div
        className={cx(
          s['entry'],
          isChosen && s['is-chosen'],
          entry.isOut && s['is-out'],
          entry.isLocked && s['is-locked'],
        )}
        data-entry={id}
        style={{ paddingInlineStart: `calc(${String(level - 1)} * var(--najimu-space-m))` }}
      >
        <span className={cx(s['arrow'], isOpen === true && s['is-open'])}>
          {isOpen === undefined ? null : <ChevronRightIcon />}
        </span>
        <span className={s['kind']} aria-hidden="true">
          <KindIcon thing={thing} />
        </span>
        {isNamed ? (
          <EntryName
            id={nameId}
            label={words.nameEntry(title)}
            name={ownNameOf(thing)}
            onDone={(name, byKey) => {
              onName(undefined);
              if (name !== undefined) commands.nameEntry(id, name);
              if (byKey) onFocus(id);
            }}
          />
        ) : (
          <Tool
            id={nameId}
            className={s['name']}
            tabIndex={-1}
            title={title}
            onPointerDown={(event: PressEvent) => dragEntry(event, id, commands, canHold)}
            onClick={(event: Pressed) => {
              // The frameworks call a double click by different names
              if (event.detail === 2) onName(id);
              commands.chooseEntry(id, event.ctrlKey || event.metaKey || event.shiftKey);
              commands.show();
            }}
          >
            {title}
          </Tool>
        )}
        <Tool
          className={s['sign']}
          tabIndex={tabIndex}
          title={words.hideEntry(title)}
          aria-label={words.hideEntry(title)}
          aria-pressed={thing.hidden}
          onClick={() => commands.putEntry(id, { hidden: !thing.hidden })}
        >
          {thing.hidden ? <EyeOffIcon /> : <EyeIcon />}
        </Tool>
        <Tool
          className={s['sign']}
          tabIndex={tabIndex}
          title={words.lockEntry(title)}
          aria-label={words.lockEntry(title)}
          aria-pressed={thing.locked}
          onClick={() => commands.putEntry(id, { locked: !thing.locked })}
        >
          <LockIcon />
        </Tool>
      </div>
    );
  }, [
    entry,
    title,
    nameId,
    level,
    isOpen,
    isCurrent,
    isChosen,
    isNamed,
    words,
    commands,
    canHold,
    onName,
    onFocus,
  ]);
}
