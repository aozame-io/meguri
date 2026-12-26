/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';
import { darkOf, hasStyles, partsAt, stylesFor } from '@meguri-dev/core/internal';

import { BoldIcon, ItalicIcon, PlusIcon, TrashIcon } from '#icons';
import { useState } from '#jsx';
import { Menu, MenuItem, Muted, ToolButton } from '#najimu-ui';

import { ChooseRow, ColorChooser, ColorRow, NumberRow } from './fields';
import type { PanelProps } from './formatParts';
import { NameField } from './nameField';
import { swatchesOf } from './swatches';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type StylesProps = { commands: Commands; words: DiagramWords };

/** The styles of the drawing, while nothing on the page is chosen. What is changed here changes all that goes by it. */
export function StylesPart({ commands, words }: StylesProps) {
  const styles = commands.styles();
  const { colors, texts, lengths = [] } = styles;
  return (
    <section className={s['part']} aria-label={words.styles}>
      <div className={s['head']}>
        <h3 className={s['title']}>{words.styles}</h3>
        <Menu label={words.addStyle} icon={<PlusIcon />}>
          <MenuItem
            title={words.styleOf.color}
            onClick={() => {
              commands.addColorStyle(words.colorStyleName(colors.length + 1), '#1f5fbf');
            }}
          />
          <MenuItem
            title={words.styleOf.length}
            onClick={() => {
              commands.addLengthStyle(words.lengthStyleName(lengths.length + 1), 16);
            }}
          />
        </Menu>
      </div>
      {hasStyles(styles) ? null : <Muted>{words.noStyles}</Muted>}
      {colors.map(({ id, name, color, dark }) => (
        <div key={id} role="group" aria-label={name} className={s['text-style']}>
          <div className={s['layer']}>
            <NameField
              label={words.styleName(name)}
              name={name}
              onChange={(typed) => commands.changeColorStyle(id, { name: typed })}
            />
            <ColorChooser
              label={name}
              value={color}
              onChange={(next) => commands.changeColorStyle(id, { color: next })}
              swatches={swatchesOf(words.colorNames)}
              swatchesLabel={words.swatches}
            />
            <ToolButton
              icon={<TrashIcon />}
              label={words.removeStyle(name)}
              onClick={() => commands.removeStyle(id)}
            />
          </div>
          <ColorRow
            label={words.darkColor}
            value={dark}
            standard={darkOf(color)}
            swatches={swatchesOf(words.colorNames)}
            swatchesLabel={words.swatches}
            onChange={(next) => commands.changeColorStyle(id, { dark: next })}
          />
        </div>
      ))}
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
      {lengths.map(({ id, name, length }) => (
        <div key={id} role="group" aria-label={name} className={s['text-style']}>
          <div className={s['layer']}>
            <NameField
              label={words.styleName(name)}
              name={name}
              onChange={(typed) => commands.changeLengthStyle(id, { name: typed })}
            />
            <ToolButton
              icon={<TrashIcon />}
              label={words.removeStyle(name)}
              onClick={() => commands.removeStyle(id)}
            />
          </div>
          <NumberRow
            label={words.styleOf.length}
            value={length}
            min={0}
            max={1000}
            onChange={(next) => commands.changeLengthStyle(id, { length: next })}
          />
        </div>
      ))}
    </section>
  );
}

/** The styles that the chosen things go by, and a new one made of how the first of them looks. */
export function StyledPart({ editor, commands, words }: PanelProps & { commands: Commands }) {
  const [made, setMade] = useState<string | undefined>(undefined);
  const own = commands.styles();
  const { colors, texts, lengths = [] } = own;
  const { kits = [] } = editor.diagram();
  const chosen = editor.chosen();
  const first = chosen.find(({ kind }) => kind === 'shape') ?? chosen[0];
  if (first === undefined || first.kind === 'layer') return null;
  const parts = partsAt(first);
  return (
    <section className={s['part']} aria-label={words.styles}>
      <div className={s['head']}>
        <h3 className={s['title']}>{words.styles}</h3>
        <Menu label={words.makeStyle} icon={<PlusIcon />}>
          {parts
            .filter(({ isSet }) => isSet)
            .map(({ part }) => (
              <MenuItem
                key={part}
                title={words.stylesFrom[part]}
                onClick={() => {
                  const name =
                    part === 'text'
                      ? words.textStyleName(texts.length + 1)
                      : part === 'fill' || part === 'stroke' || part === 'color'
                        ? words.colorStyleName(colors.length + 1)
                        : words.lengthStyleName(lengths.length + 1);
                  commands.makeStyle(part, name);
                  setMade(
                    editor.chosen().find(({ id }) => id === first.id)?.styled?.[part] ?? undefined,
                  );
                }}
              />
            ))}
        </Menu>
      </div>
      {parts.flatMap(({ part }) => {
        const all = [
          ...stylesFor(own, part).map(({ id, name }) => [id, name] as const),
          ...kits.flatMap(({ name: kit, styles }) =>
            stylesFor(styles, part).map(({ id, name }) => [id, `${name} (${kit})`] as const),
          ),
        ];
        const now = first.styled?.[part];
        const fresh =
          now !== undefined && now === made ? all.find(([id]) => id === now) : undefined;
        if (all.length === 0) return [];
        const row = (
          <ChooseRow
            key={part}
            label={words.stylesFrom[part]}
            value={now ?? ''}
            options={[['', words.noStyle], ...all]}
            onChange={(id) => commands.applyStyle(part, id === '' ? undefined : id)}
          />
        );
        if (fresh === undefined) return [row];
        const [id, called] = fresh;
        return [
          row,
          <NameField
            key={`${part} name`}
            begins
            label={words.styleName(called)}
            name={called}
            onChange={(name) => commands.renameStyle(id, name)}
          />,
        ];
      })}
    </section>
  );
}
