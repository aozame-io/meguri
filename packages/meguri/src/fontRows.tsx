/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { TextLook } from '@meguri-dev/core';
import { soundSource } from '@meguri-dev/core/internal';

import { useRef, useState } from '#jsx';
import { Button, Muted, TextField } from '#najimu-ui';

import { ChooseRow } from './fields';
import { fontsIn } from './fonts';
import { allowSource } from './useWebFonts';
import type { DiagramWords } from './words';

import s from './panel.module.css';

const OTHER = 'other…';
type Place = 'device' | 'google' | 'web';
type Font = { family: string; fontSource: string | undefined };

/** A site that has no bold letters for it gives the others alone. */
const atGoogle = (family: string): string =>
  `https://fonts.googleapis.com/css?family=${encodeURIComponent(family).replaceAll('%20', '+')}:400,700`;

/** What is typed for a font; nothing where that is none. */
function fontFrom(place: Place, name: string, address: string): Font | undefined {
  // It ends up in CSS
  const family = name.replaceAll(/["'\\;:,{}<>()]/gu, '').trim();
  if (family === '') return undefined;
  if (place === 'device') return { family, fontSource: undefined };
  const fontSource = place === 'google' ? atGoogle(family) : soundSource(address.trim());
  return fontSource === undefined ? undefined : { family, fontSource };
}

function OtherFont({ words, onUse }: { words: DiagramWords; onUse: (font: Font) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<Place>('device');
  const [isRefused, setIsRefused] = useState(false);
  const { device, google, web } = words.fontPlaces;
  const use = (): void => {
    const [name = '', address = ''] = [...(ref.current?.querySelectorAll('input') ?? [])].map(
      ({ value }) => value,
    );
    const font = fontFrom(place, name, address);
    setIsRefused(font === undefined);
    if (font === undefined) return;
    if (font.fontSource !== undefined) allowSource(font.fontSource);
    onUse(font);
  };
  const field = (label: string) => (
    <label className={s['row']}>
      <span className={s['name']}>{label}</span>
      <TextField className={s['words']} onInput={() => setIsRefused(false)} />
    </label>
  );
  return (
    <div ref={ref} className={s['step']} role="group" aria-label={words.otherFont}>
      <ChooseRow
        label={words.fontFrom}
        value={place}
        options={[
          ['device', device],
          ['google', google],
          ['web', web],
        ]}
        onChange={setPlace}
      />
      {field(words.fontName)}
      {place === 'web' ? field(words.fontAddress) : null}
      <Button size="s" onClick={use}>
        {words.useFont}
      </Button>
      <div role="status">{isRefused ? <Muted>{words.fontRefused}</Muted> : null}</div>
    </div>
  );
}

type FontRowsProps = {
  look: Pick<TextLook, 'family'>;
  words: DiagramWords;
  set: (font: Font) => void;
};
/** The font: one of those that most devices have, or another one by its name. */
export function FontRows({ look, words, set }: FontRowsProps) {
  const [isAsking, setIsAsking] = useState(false);
  const fonts = fontsIn(words);
  const isKnown = fonts.some(([family]) => family === look.family);
  return (
    <>
      <ChooseRow
        label={words.font}
        value={isAsking ? OTHER : look.family}
        options={[
          ...fonts,
          ...(isKnown ? [] : [[look.family, look.family] as const]),
          [OTHER, words.otherFont],
        ]}
        onChange={(family) => {
          setIsAsking(family === OTHER);
          if (family !== OTHER && family !== look.family) set({ family, fontSource: undefined });
        }}
      />
      {isAsking ? (
        <OtherFont
          words={words}
          onUse={(font) => {
            setIsAsking(false);
            set(font);
          }}
        />
      ) : null}
    </>
  );
}
