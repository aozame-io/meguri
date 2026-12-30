/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { Button, Heading, Muted } from '#najimu-ui';

import type { PanelProps } from './formatParts';
import { allowHosts, fontsLeft } from './useWebFonts';

import s from './panel.module.css';

/** Asks before the fonts of a drawing are fetched from another site, and says which ones could not be. */
export function WebFontsPart({ editor, words }: PanelProps) {
  const { asked, missing } = fontsLeft(editor.diagram());
  if (asked.length === 0 && missing.length === 0) return null;
  return (
    <section className={s['part']} aria-label={words.webFonts}>
      <Heading level={3} className={s['title']}>
        {words.webFonts}
      </Heading>
      {asked.length === 0 ? null : (
        <>
          <Muted>{words.webFontsAsked(asked.join(', '))}</Muted>
          <Button
            size="s"
            onClick={() => {
              allowHosts(asked);
              editor.renew();
            }}
          >
            {words.loadWebFonts}
          </Button>
        </>
      )}
      {missing.length === 0 ? null : (
        <p className={s['said']} role="alert">
          {words.webFontsMissing(missing.join(', '))}
        </p>
      )}
    </section>
  );
}
