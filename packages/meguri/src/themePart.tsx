/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { THEMES, type Commands, type SlideTheme, type ThemeFonts } from '@meguri-dev/core';
import { THEME_NAMES } from '@meguri-dev/core/internal';

import { Heading } from '#najimu-ui';

import { ChooseRow } from './fields';
import { fontsIn } from './fonts';
import type { DiagramWords } from './words';

import p from './panel.module.css';
import s from './themePart.module.css';

const isSame = (a: SlideTheme, b: SlideTheme | undefined): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

/** The colors and fonts of all slides, while nothing is chosen. The colors are changed one by one among the styles. */
export function ThemePart({ commands, words }: { commands: Commands; words: DiagramWords }) {
  const now = commands.theme();
  const set = (theme: SlideTheme): void => commands.setTheme(theme, words.themeColors);
  const fonts = fontsIn(words);
  const setFont = (part: keyof ThemeFonts, family: string): void => {
    const theme = now ?? THEMES.plain;
    set({ ...theme, fonts: { ...theme.fonts, [part]: family } });
  };
  return (
    <section className={p['part']} aria-label={words.theme}>
      <Heading level={3} className={p['title']}>
        {words.theme}
      </Heading>
      <div className={s['themes']} role="group" aria-label={words.themes}>
        {THEME_NAMES.map((name) => {
          const theme: SlideTheme = THEMES[name];
          const { paper, title, accent1, accent2, accent3 } = theme.colors;
          return (
            // oxlint-disable-next-line react/forbid-elements -- Najimu has no row or card with a picture to press yet
            <button
              key={name}
              type="button"
              className={s['theme']}
              aria-pressed={isSame(theme, now)}
              onClick={() => set(theme)}
            >
              <svg className={s['look']} viewBox="0 0 64 36" aria-hidden="true">
                <rect width="64" height="36" fill={paper} />
                <text x="6" y="20" fill={title} style={{ font: `15px ${theme.fonts.title}` }}>
                  Aa
                </text>
                {[accent1, accent2, accent3].map((color, i) => (
                  <rect key={color} x={6 + i * 10} y="26" width="8" height="4" fill={color} />
                ))}
              </svg>
              {words.themeNames[name]}
            </button>
          );
        })}
      </div>
      {(['title', 'body'] as const).map((part) => {
        const family = (now ?? THEMES.plain).fonts[part];
        return (
          <ChooseRow
            key={part}
            label={words.themeFonts[part]}
            value={family}
            options={fonts.some(([font]) => font === family) ? fonts : [[family, family], ...fonts]}
            onChange={(font) => setFont(part, font)}
          />
        );
      })}
    </section>
  );
}
