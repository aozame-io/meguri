/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Shape, TextLook } from '@meguri-dev/core';
import {
  CELL,
  isLane,
  listsSeen,
  TEXT_LOOK,
  withTableList,
  withTableText,
} from '@meguri-dev/core/internal';

import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  ItalicIcon,
  ListIcon,
  UnderlineIcon,
} from '#icons';
import { Heading, ToolButton } from '#najimu-ui';

import { colorNameNow } from './colorNames';
import { ChooseRow, ColorRow, NumberRow } from './fields';
import { Fold } from './fold';
import { FontRows } from './fontRows';
import type { SomeProps } from './formatParts';
import { JustifyIcon } from './justifyIcon';
import { ContrastRow } from './legible';
import { LetterFormRows, WeightRow } from './letterFormRows';
import { LettersButton } from './lettersButton';
import { NamedColors } from './namedColors';
import { NumbersIcon } from './numbersIcon';
import { StrikeIcon } from './strikeIcon';
import { FlowRows } from './textFlowRows';
import { TextPlaceRows } from './textPlaceRows';

import s from './panel.module.css';

/** Whether something is not as usual that is asked for seldom. */
const isFine = (look: TextLook, onLine: boolean): boolean =>
  // A line has something behind its text from the start
  (!onLine && look.back !== undefined) ||
  (
    [
      'lineHeight',
      'letterSpacing',
      'paragraphGap',
      'letterCase',
      'underlineAs',
      'underlineThick',
      'underlineBelow',
      'underlineColor',
      'weight',
      'firstIndent',
      'evened',
      'trimmed',
      'letterForms',
      'axes',
      'long',
      'edge',
      'sideways',
      'direction',
      'along',
    ] as const
  ).some((name) => look[name] !== TEXT_LOOK[name]);

/** How the letters of the chosen things look. */
export function TextPart({
  editor,
  words,
  ids,
  look,
  shape,
  commands,
}: SomeProps & { commands: Commands; look: TextLook; shape: Shape | undefined }) {
  const set = (change: Partial<TextLook>, group?: string): void => {
    editor.edit((page) => withTableText(page, ids, change), group === undefined ? {} : { group });
  };
  const aligns = [
    { to: 'left', icon: <AlignLeftIcon /> },
    { to: 'center', icon: <AlignCenterIcon /> },
    { to: 'right', icon: <AlignRightIcon /> },
  ] as const;
  const lists = [
    { list: 'dot', icon: <ListIcon /> },
    { list: 'number', icon: <NumbersIcon /> },
  ] as const;
  const { isWritten, list: listNow } = listsSeen(editor.page(), ids);
  const isLined = editor
    .page()
    .things.some(
      (thing) =>
        thing.kind !== 'layer' &&
        ids.includes(thing.id) &&
        thing.text.some((run) => run.underline === true),
    );
  const { top, middle, bottom } = words.valigns;
  const { inset } = look;
  return (
    <section className={s['part']} aria-label={words.text}>
      <Heading level={3} className={s['title']}>
        {words.text}
      </Heading>
      <div className={s['tools']}>
        <ToolButton
          icon={<BoldIcon />}
          label={words.bold}
          pressed={look.bold}
          onClick={() => set({ bold: !look.bold })}
        />
        <ToolButton
          icon={<ItalicIcon />}
          label={words.italic}
          pressed={look.italic}
          onClick={() => set({ italic: !look.italic })}
        />
        <ToolButton
          icon={<UnderlineIcon />}
          label={words.underline}
          pressed={look.underline}
          onClick={() => set({ underline: !look.underline })}
        />
        <ToolButton
          icon={<StrikeIcon />}
          label={words.strike}
          pressed={look.strike}
          onClick={() => set({ strike: !look.strike })}
        />
      </div>
      <div className={s['tools']} role="group" aria-label={words.align}>
        {aligns.map(({ to, icon }) => (
          <ToolButton
            key={to}
            icon={icon}
            label={words.aligns[to]}
            pressed={look.align === to && look.justified !== true}
            onClick={() => set({ align: to, justified: undefined })}
          />
        ))}
        {shape === undefined ? null : (
          <ToolButton
            icon={<JustifyIcon />}
            label={words.justify}
            pressed={look.justified === true}
            onClick={() => set({ align: 'left', justified: true })}
          />
        )}
        {lists.map(({ list, icon }) => (
          <ToolButton
            key={list}
            icon={icon}
            label={words.lists[list]}
            pressed={listNow === list}
            disabled={!isWritten}
            onClick={() =>
              editor.edit((page) => withTableList(page, ids, listNow === list ? undefined : list))
            }
          />
        ))}
      </div>
      {shape === undefined ? null : (
        <ChooseRow
          label={words.valign}
          value={look.valign}
          options={[
            ['top', top],
            ['middle', middle],
            ['bottom', bottom],
          ]}
          onChange={(valign) => set({ valign })}
        />
      )}
      <FontRows editor={editor} words={words} family={look.family} set={set} />
      <NumberRow
        label={words.fontSize}
        value={look.size}
        min={1}
        max={400}
        onChange={(size) => set({ size }, 'size')}
      />
      <ColorRow
        label={words.textColor}
        value={look.color}
        words={words}
        called={colorNameNow({ editor, commands, part: 'color' })}
        more={<NamedColors {...{ editor, commands, words }} part="color" />}
        onChange={(color) => {
          if (color !== undefined) set({ color }, 'color');
        }}
      />
      <ContrastRow commands={commands} words={words} />
      <Fold
        editor={editor}
        title={words.moreText}
        isSet={isFine(look, shape === undefined)}
        level={4}
      >
        {shape === undefined ? null : (
          <>
            <NumberRow
              label={words.textSides}
              value={look.align === 'right' ? inset.right : inset.left}
              min={0}
              max={400}
              unit="px"
              onChange={(room) => set({ inset: { ...inset, left: room, right: room } }, 'sides')}
            />
            <NumberRow
              label={words.textEnds}
              value={look.valign === 'bottom' ? inset.bottom : inset.top}
              min={0}
              max={400}
              unit="px"
              onChange={(room) => set({ inset: { ...inset, top: room, bottom: room } }, 'ends')}
            />
          </>
        )}
        <WeightRow words={words} look={look} set={set} />
        <NumberRow
          label={words.lineHeight}
          value={look.lineHeight}
          min={0.5}
          max={5}
          step={0.1}
          unit="×"
          onChange={(lineHeight) => set({ lineHeight }, 'lineHeight')}
        />
        <NumberRow
          label={words.letterSpacing}
          value={look.letterSpacing}
          min={-20}
          max={200}
          step={0.1}
          unit="px"
          onChange={(letterSpacing) => set({ letterSpacing }, 'letterSpacing')}
        />
        <TextPlaceRows
          words={words}
          look={look}
          isOnLine={shape === undefined}
          hasPlace={shape !== undefined && !isLane(shape) && shape.shape !== CELL}
          set={set}
        />
        <FlowRows
          words={words}
          look={look}
          isBox={shape !== undefined}
          hasLine={look.underline || isLined}
          set={set}
        />
        <LetterFormRows editor={editor} words={words} look={look} set={set} />
        <LettersButton commands={commands} words={words} />
      </Fold>
    </section>
  );
}
