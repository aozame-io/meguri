/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';
import { darkOf, hasStyles, isLength, partsAt, stylesFor } from '@meguri-dev/core/internal';

import { BoldIcon, ItalicIcon, PlusIcon } from '#icons';
import { useState } from '#jsx';
import { Heading, Menu, MenuItem, Muted, ToolButton } from '#najimu-ui';

import { ChooseRow, ColorChooser, ColorRow, NumberRow } from './fields';
import type { PanelProps } from './formatParts';
import { FrameModeRow, ModeRows, ValueRows } from './modeRows';
import { NameField } from './nameField';
import { restIf } from './rest';
import { StyleHead, type StyleProps } from './styleHead';

import s from './panel.module.css';

/**
 * The styles of the drawing, while nothing on the page is chosen. What is changed here changes all that goes by it. Slides
 * get theirs from a theme, which is chosen above: there it `isRest`.
 */
export function StylesPart({ commands, words, isRest }: StyleProps & { isRest: boolean }) {
  const styles = commands.styles();
  const { colors, texts, lengths = [], words: said = [], switches = [], modes = [] } = styles;
  return (
    <section
      className={s['part']}
      aria-label={words.styles}
      {...restIf(isRest || !hasStyles(styles))}
    >
      <div className={s['head']}>
        <Heading level={3} className={s['title']}>
          {words.styles}
        </Heading>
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
          <MenuItem
            title={words.styleOf.words}
            onClick={() => {
              const name = words.wordStyleName(said.length + 1);
              commands.addWordStyle(name, name);
            }}
          />
          <MenuItem
            title={words.styleOf.shown}
            onClick={() => {
              commands.addSwitchStyle(words.switchStyleName(switches.length + 1), true);
            }}
          />
          <MenuItem
            title={words.mode}
            onClick={() => {
              commands.addMode(words.modeName(modes.length + 1));
            }}
          />
        </Menu>
      </div>
      {hasStyles(styles) ? null : <Muted>{words.noStyles}</Muted>}
      <ModeRows {...{ commands, words }} />
      {colors.map(({ id, name, color, dark }) => (
        <div key={id} role="group" aria-label={name} className={s['text-style']}>
          <StyleHead {...{ commands, words, style: { id, name } }}>
            <ColorChooser
              label={name}
              value={color}
              onChange={(next) => commands.changeColorStyle(id, { color: next })}
              words={words}
            />
          </StyleHead>
          <ColorRow
            label={words.darkColor}
            value={dark}
            standard={darkOf(color)}
            words={words}
            onChange={(next) => commands.changeColorStyle(id, { dark: next })}
          />
        </div>
      ))}
      {texts.map(({ id, name, size, bold, italic }) => (
        <div key={id} role="group" aria-label={name} className={s['text-style']}>
          <StyleHead {...{ commands, words, style: { id, name } }}>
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
          </StyleHead>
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
          <StyleHead {...{ commands, words, style: { id, name } }} />
          <NumberRow
            label={words.styleOf.length}
            value={length}
            min={0}
            max={1000}
            onChange={(next) => commands.changeLengthStyle(id, { length: next })}
          />
        </div>
      ))}
      <ValueRows {...{ commands, words }} />
    </section>
  );
}

/** The styles that the chosen things go by, and a new one made of how the first of them looks. */
export function StyledPart({ editor, commands, words }: PanelProps & { commands: Commands }) {
  const [made, setMade] = useState<string | undefined>(undefined);
  const own = commands.styles();
  const { colors, texts, lengths = [], words: said = [], switches = [] } = own;
  const { kits = [] } = editor.diagram();
  const chosen = editor.chosen();
  const first = chosen.find(({ kind }) => kind === 'shape') ?? chosen[0];
  if (first === undefined || first.kind === 'layer') return null;
  const parts = partsAt(first);
  const nameFor = (part: (typeof parts)[number]['part']): string => {
    if (part === 'text') return words.textStyleName(texts.length + 1);
    if (part === 'words') return words.wordStyleName(said.length + 1);
    if (part === 'shown') return words.switchStyleName(switches.length + 1);
    return part === 'fill' || part === 'stroke' || part === 'color'
      ? words.colorStyleName(colors.length + 1)
      : words.lengthStyleName(lengths.length + 1);
  };
  return (
    <section className={s['part']} aria-label={words.styles} {...restIf(!hasStyles(own))}>
      <div className={s['head']}>
        <Heading level={3} className={s['title']}>
          {words.styles}
        </Heading>
        <Menu label={words.makeStyle} icon={<PlusIcon />}>
          {parts
            .filter(({ part, isSet }) => isSet && !isLength(part))
            .map(({ part }) => (
              <MenuItem
                key={part}
                title={words.stylesFrom[part]}
                onClick={() => {
                  const name = nameFor(part);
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
        // The field for the number offers them
        if (all.length === 0 || (isLength(part) && now === undefined)) return [];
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
      {first.kind === 'shape' ? <FrameModeRow {...{ commands, words, shape: first }} /> : null}
    </section>
  );
}
