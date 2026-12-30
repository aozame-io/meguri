/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */

import { Button } from '#najimu-ui';

import { namedIn, namedNow, type ColorPlace } from './colorNames';
import { TextRow } from './fields';
import type { DiagramWords } from './words';

import s from './panel.module.css';

/** Below the colors to choose from: those with a name, and a way to give this one a name. What goes by a name changes with it. */
export function NamedColors(props: ColorPlace & { words: DiagramWords }) {
  const { commands, words, part } = props;
  const now = namedNow(props);
  const all = namedIn(props);
  const own = commands.styles().colors.find(({ id }) => id === now);
  return (
    <div role="group" aria-label={words.styles} className={s['named-colors']}>
      {all.length === 0 ? null : (
        <div className={s['tools']}>
          {all.map(({ id, name, color }) => (
            <Button
              key={id}
              size="s"
              aria-pressed={id === now}
              onClick={() => commands.applyStyle(part, id === now ? undefined : id)}
            >
              <span className={s['dot']} style={{ background: color }} />
              {name}
            </Button>
          ))}
        </div>
      )}
      {own === undefined ? (
        <Button
          size="s"
          onClick={() =>
            commands.makeStyle(part, words.colorStyleName(commands.styles().colors.length + 1))
          }
        >
          {words.makeStyle}
        </Button>
      ) : (
        <TextRow
          label={words.styleName(own.name)}
          value={own.name}
          onChange={(name) => commands.renameStyle(own.id, name)}
        />
      )}
    </div>
  );
}
