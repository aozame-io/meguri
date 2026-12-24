/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';
import { STYLED_PARTS } from '@meguri-dev/core/internal';

import { BoldIcon, ItalicIcon, PlusIcon, TrashIcon } from '#icons';
import { useEffect, useRef } from '#jsx';
import {
  ColorPlane,
  ColorPopover,
  ColorSlider,
  ColorSwatches,
  Menu,
  MenuItem,
  Muted,
  TextField,
  ToolButton,
} from '#soroe-ui';

import { valueOf, type FieldEvent } from './events';
import { ChooseRow, NumberRow } from './fields';
import type { PanelProps } from './formatParts';
import { swatchesOf } from './swatches';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type StylesProps = { commands: Commands; words: DiagramWords };

type NameProps = { label: string; name: string; onChange: (name: string) => void };
/** An empty field changes nothing, and shows the name again when it is left. */
function NameField({ label, name, onChange }: NameProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const fieldNow = (): HTMLInputElement | null => ref.current?.querySelector('input') ?? null;
  useEffect(() => {
    const field = fieldNow();
    if (field !== null && field !== field.ownerDocument.activeElement) field.value = name;
  }, [name]);
  return (
    <span ref={ref} className={s['style-name']}>
      <TextField
        aria-label={label}
        defaultValue={name}
        onInput={(event: FieldEvent) => {
          const typed = valueOf(event).trim();
          if (typed !== '') onChange(typed);
        }}
        onBlur={() => {
          const field = fieldNow();
          if (field !== null) field.value = name;
        }}
      />
    </span>
  );
}

/** The styles of the drawing, while nothing on the page is chosen. What is changed here changes all that goes by it. */
export function StylesPart({ commands, words }: StylesProps) {
  const { colors, texts } = commands.styles();
  return (
    <section className={s['part']} aria-label={words.styles}>
      <h3 className={s['title']}>{words.styles}</h3>
      {colors.length + texts.length === 0 ? <Muted>{words.noStyles}</Muted> : null}
      {colors.length === 0 ? null : (
        <ul className={s['layers']}>
          {colors.map(({ id, name, color }) => (
            <li key={id} className={s['layer']}>
              <NameField
                label={words.styleName(name)}
                name={name}
                onChange={(typed) => commands.changeColorStyle(id, { name: typed })}
              />
              <ColorPopover
                label={name}
                value={color}
                align="end"
                onChange={(next: string) => commands.changeColorStyle(id, { color: next })}
              >
                <ColorPlane />
                <ColorSlider channel="hue" />
                <ColorSwatches label={words.swatches} swatches={swatchesOf(words.colorNames)} />
              </ColorPopover>
              <ToolButton
                icon={<TrashIcon />}
                label={words.removeStyle(name)}
                onClick={() => commands.removeStyle(id)}
              />
            </li>
          ))}
        </ul>
      )}
      {texts.map(({ id, name, size, bold, italic }) => (
        <div key={id} role="group" aria-label={name} className={s['text-style']}>
          <div className={s['layer']}>
            <NameField
              label={words.styleName(name)}
              name={name}
              onChange={(typed) => commands.changeTextStyle(id, { name: typed })}
            />
            <ToolButton
              icon={<BoldIcon />}
              label={words.bold}
              pressed={bold}
              onClick={() => commands.changeTextStyle(id, { bold: !bold })}
            />
            <ToolButton
              icon={<ItalicIcon />}
              label={words.italic}
              pressed={italic}
              onClick={() => commands.changeTextStyle(id, { italic: !italic })}
            />
            <ToolButton
              icon={<TrashIcon />}
              label={words.removeStyle(name)}
              onClick={() => commands.removeStyle(id)}
            />
          </div>
          <NumberRow
            label={words.fontSize}
            value={size}
            min={1}
            max={400}
            onChange={(next) => commands.changeTextStyle(id, { size: next })}
          />
        </div>
      ))}
      <div className={s['tools']}>
        <ToolButton
          icon={<PlusIcon />}
          label={words.addColorStyle}
          onClick={() => {
            commands.addColorStyle(words.colorStyleName(colors.length + 1), '#1f5fbf');
          }}
        />
      </div>
    </section>
  );
}

/** The styles that the chosen things go by, and a new one made of how the first of them looks. */
export function StyledPart({ editor, commands, words }: PanelProps & { commands: Commands }) {
  const { colors, texts } = commands.styles();
  const { kits = [] } = editor.diagram();
  const chosen = editor.chosen();
  const first = chosen.find(({ kind }) => kind === 'shape') ?? chosen[0];
  if (first === undefined || first.kind === 'layer') return null;
  const parts = STYLED_PARTS.filter((part) => part !== 'fill' || first.kind === 'shape');
  return (
    <section className={s['part']} aria-label={words.styles}>
      <div className={s['head']}>
        <h3 className={s['title']}>{words.styles}</h3>
        <Menu label={words.makeStyle} icon={<PlusIcon />}>
          {parts
            .filter((part) => part === 'text' || part === 'color' || first.look[part] !== undefined)
            .map((part) => (
              <MenuItem
                key={part}
                title={words.stylesFrom[part]}
                onClick={() => {
                  const name =
                    part === 'text'
                      ? words.textStyleName(texts.length + 1)
                      : words.colorStyleName(colors.length + 1);
                  commands.makeStyle(part, name);
                }}
              />
            ))}
        </Menu>
      </div>
      {parts.map((part) => {
        const own = part === 'text' ? texts : colors;
        const all = [
          ...own.map(({ id, name }) => [id, name] as const),
          ...kits.flatMap(({ name: kit, styles }) =>
            (part === 'text' ? styles.texts : styles.colors).map(
              ({ id, name }) => [id, `${name} (${kit})`] as const,
            ),
          ),
        ];
        return all.length === 0 ? null : (
          <ChooseRow
            key={part}
            label={words.stylesFrom[part]}
            value={first.styled?.[part] ?? ''}
            options={[['', words.noStyle], ...all]}
            onChange={(id) => commands.applyStyle(part, id === '' ? undefined : id)}
          />
        );
      })}
    </section>
  );
}
