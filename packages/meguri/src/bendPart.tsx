/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Line } from '@meguri-dev/core';

import { ArrowUpDownIcon, PlusIcon, ResetIcon, TrashIcon } from '#icons';
import { Heading, ToolButton } from '#najimu-ui';

import { NumberRow } from './fields';
import type { SomeProps } from './formatParts';
import { LineTexts } from './lineTextPart';
import { BundleIcon, UnbundleIcon } from './tiePart';

import s from './panel.module.css';

/** What a mouse does on the line itself: its corners, its direction and the place of its text. */
export function BendPart({
  editor,
  commands,
  words,
  ids,
  line,
}: SomeProps & { commands: Commands; line: Line }) {
  const isOnly = ids.length === 1;
  const corners = commands.corners();
  return (
    <section className={s['part']} aria-label={words.way}>
      <Heading level={3} className={s['title']}>
        {words.way}
      </Heading>
      {corners.map((corner, i) => (
        // They have no name but their number
        // eslint-disable-next-line react/no-array-index-key
        <div key={i} role="group" aria-label={words.corner(i + 1)} className={s['corner']}>
          {(['x', 'y'] as const).map((axis) => (
            <NumberRow
              key={axis}
              label={words[axis]}
              value={corner[axis]}
              onChange={(value) => commands.putCorner(i, { ...corner, [axis]: value })}
            />
          ))}
          <ToolButton
            icon={<TrashIcon />}
            label={words.removeCorner(i + 1)}
            onClick={() => commands.putCorner(i, undefined)}
          />
        </div>
      ))}
      <div className={s['tools']}>
        {isOnly ? (
          <ToolButton
            icon={<PlusIcon />}
            label={words.addCorner}
            onClick={() => commands.addCorner()}
          />
        ) : null}
        <ToolButton
          icon={<ArrowUpDownIcon />}
          label={words.turnAround}
          onClick={() => commands.turnAround()}
        />
        <ToolButton
          icon={<ResetIcon />}
          label={words.straighten}
          disabled={!commands.isBent()}
          onClick={() => commands.straighten()}
        />
        {commands.canBundle() ? (
          <ToolButton
            icon={<BundleIcon />}
            label={words.bundle}
            onClick={() => commands.bundle()}
          />
        ) : null}
        {commands.isBundled() ? (
          <ToolButton
            icon={<UnbundleIcon />}
            label={words.unbundle}
            onClick={() => commands.unbundle()}
          />
        ) : null}
      </div>
      {isOnly ? <LineTexts editor={editor} commands={commands} words={words} line={line} /> : null}
    </section>
  );
}
