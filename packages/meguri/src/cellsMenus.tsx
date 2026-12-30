/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { colorOf } from '@meguri-dev/core/internal';
import { LINE_WAYS } from '@meguri-dev/core/later';

import { Menu, MenuItem, MenuSeparator } from '#najimu-ui';

import { CellLookIcon, NumberLookIcon, SwatchIcon } from './cellsIcons';
import type { CellsWords } from './cellsWords';
import { softSwatchesOf } from './swatches';
import type { CellsDone } from './useCells';
import type { DiagramWords } from './words';

/** In the bar there is room for the usual ones. A file may have others, and keeps them. */
const MARKS = [',', '%', '¥', '$', '€'] as const;

type Props = {
  done: CellsDone;
  own: CellsWords;
  words: DiagramWords;
  /** Gives the keyboard back to the table. */
  then: (act: () => void) => () => void;
};
/** How the numbers are seen, and what the cells look like. */
export function LookMenus({ done, own, words, then }: Props) {
  return (
    <>
      <Menu label={own.numbers} icon={<NumberLookIcon />}>
        <MenuItem title={own.plainNumber} onClick={then(() => done.numbersAs(undefined))} />
        {MARKS.map((mark) => (
          <MenuItem key={mark} title={own.marks[mark]} onClick={then(() => done.numbersAs(mark))} />
        ))}
        <MenuSeparator />
        <MenuItem title={own.moreDigits} onClick={then(() => done.round(1))} />
        <MenuItem title={own.fewerDigits} onClick={then(() => done.round(-1))} />
      </Menu>
      <Menu label={own.look} icon={<CellLookIcon />}>
        {softSwatchesOf(words).map(({ value, title }) => (
          <MenuItem
            key={value}
            title={title}
            icon={<SwatchIcon color={value} />}
            onClick={then(() => done.paint(colorOf(value)))}
          />
        ))}
        <MenuItem title={own.noColor} onClick={then(() => done.paint(undefined))} />
        <MenuSeparator />
        {LINE_WAYS.map((way) => (
          <MenuItem key={way} title={own.lineWays[way]} onClick={then(() => done.line(way))} />
        ))}
      </Menu>
    </>
  );
}
