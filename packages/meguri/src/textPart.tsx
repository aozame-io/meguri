/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Shape, TextLook } from '@meguri-dev/core';
import { withTableText } from '@meguri-dev/core/internal';

import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  ItalicIcon,
  UnderlineIcon,
} from '#icons';
import { ToolButton } from '#soroe-ui';

import { ChooseRow, ColorRow, NumberRow } from './fields';
import type { SomeProps } from './formatParts';
import { swatchesOf } from './swatches';

import s from './panel.module.css';

/** Those that most computers have. Where one is missing, another takes its place. */
const FONTS = [
  'Helvetica',
  'Arial',
  'Verdana',
  'Georgia',
  'Times New Roman',
  'Courier New',
  'Comic Sans MS',
];

function StrikeIcon() {
  return (
    <svg
      width="1em"
      height="1em"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 8h12 M11.5 4.8C11 3.4 9.7 2.5 8 2.5c-2 0-3.5 1-3.5 2.7M4.3 11c.4 1.5 1.8 2.5 3.7 2.5 2.1 0 3.7-1.1 3.7-2.9" />
    </svg>
  );
}

/** How the letters of the chosen things look. */
export function TextPart({
  editor,
  words,
  ids,
  look,
  shape,
}: SomeProps & { look: TextLook; shape: Shape | undefined }) {
  const set = (change: Partial<TextLook>, group?: string): void => {
    editor.edit((page) => withTableText(page, ids, change), group === undefined ? {} : { group });
  };
  const aligns = [
    { to: 'left', icon: <AlignLeftIcon /> },
    { to: 'center', icon: <AlignCenterIcon /> },
    { to: 'right', icon: <AlignRightIcon /> },
  ] as const;
  const fonts: (readonly [string, string])[] = [
    ...FONTS.map((family) => [family, family] as const),
    ['serif', words.fonts.serif],
    ['monospace', words.fonts.monospace],
  ];
  const { top, middle, bottom } = words.valigns;
  return (
    <section className={s['part']} aria-label={words.text}>
      <h3 className={s['title']}>{words.text}</h3>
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
            pressed={look.align === to}
            onClick={() => set({ align: to })}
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
          onChange={(to) => {
            if (to === 'top' || to === 'middle' || to === 'bottom') set({ valign: to });
          }}
        />
      )}
      <ChooseRow
        label={words.font}
        value={look.family}
        options={
          fonts.some(([family]) => family === look.family)
            ? fonts
            : [...fonts, [look.family, look.family]]
        }
        onChange={(family) => set({ family })}
      />
      <NumberRow
        label={words.fontSize}
        value={look.size}
        min={1}
        max={400}
        onChange={(size) => set({ size }, 'size')}
      />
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
      <ColorRow
        label={words.textColor}
        value={look.color}
        swatches={swatchesOf(words.colorNames)}
        swatchesLabel={words.swatches}
        onChange={(color) => {
          if (color !== undefined) set({ color }, 'color');
        }}
      />
    </section>
  );
}
