/** What play functions make: which looks of the page are screens, and what a line says. */
import { expect, test } from 'bun:test';

import { playedOf, type Play } from '../src/plays';

const words = { start: 'Start', screen: (n: number) => `Screen ${String(n)}` };
/** `[label, page, fields, ...words]` of each stop. */
const play = (name: string, ...stops: [string, string, string, ...string[]][]): Play => ({
  id: name.toLowerCase(),
  name,
  stops: stops.map(([label, page, fields, ...said], until) => ({
    until,
    label,
    look: { page, fields },
    words: said,
  })),
});
const drawn = (...plays: Play[]) => {
  const played = playedOf(plays, words);
  const labels = played?.screens.map(({ label }) => label) ?? [];
  return {
    screens: played?.screens.map(({ label, story, until }) => [label, story, until]),
    moves: played?.moves.map(({ from, to, label }) =>
      [labels[from], label, labels[to]].join(' > '),
    ),
    scenarios: played?.scenarios.map(({ label }) => label),
  };
};

const wrong = play(
  'Wrong',
  ['', 'form', ''],
  ['userEvent.type(<input>, "a")', 'form', 'a', 'Email: a'],
  ['userEvent.click(<button>)', 'form error', 'a', 'Continue'],
  ['expect(<p>).toBeVisible()', 'form error', 'a'],
);
const right = play(
  'Right',
  ['', 'form', ''],
  ['Contact', 'form', ''],
  ['userEvent.type(<input>, "a@b.c")', 'form', 'a@b.c', 'Email: a@b.c'],
  ['userEvent.click(<button>)', 'loading', '', 'Continue'],
  ['findByText("Thanks")', 'thanks', ''],
  ['expect(<p>).toBeVisible()', 'thanks', ''],
);

test('two stories that begin alike become one diagram that branches', () => {
  expect(drawn(wrong, right)).toEqual({
    screens: [
      ['Start', 'wrong', 0],
      ['Wrong', 'wrong', 2],
      // Not the page that loads: what the story waited for
      ['Right', 'right', 4],
    ],
    moves: ['Start > Email: a, Continue > Wrong', 'Start > Email: a@b.c, Continue > Right'],
    scenarios: ['Wrong', 'Right'],
  });
});
test('what is done several times in a row stands once on a line', () => {
  const keys = play(
    'Keys',
    ['', 'closed', ''],
    ['userEvent.keyboard("{ArrowDown}")', 'closed', '', '↓'],
    ['userEvent.keyboard("{ArrowDown}")', 'closed', '', '↓'],
    ['userEvent.clear(<input>)', 'closed', '', 'Count: '],
    ['userEvent.type(<input>, "20")', 'closed', '20', 'Count: 20'],
    ['userEvent.keyboard("{Enter}")', 'open', '', 'Enter'],
  );
  expect(drawn(keys).moves).toEqual(['Start > ↓ ×2, Count: 20, Enter > Keys']);
});
test('one story has no scenarios to choose from', () => {
  const played = playedOf([right], words);
  expect(played?.scenarios).toEqual([]);
  expect(played?.screens.flatMap(({ scenarios }) => scenarios)).toEqual([]);
});
test('a filled field at the end is a screen, and going back makes a circle', () => {
  expect(
    drawn(play('Typed', ['', 'form', ''], ['userEvent.type()', 'form', 'a', 'a'])).moves,
  ).toEqual(['Start > a > Typed']);
  const toggled = play(
    'Toggled',
    ['', 'closed', ''],
    ['userEvent.click(<button>)', 'open', '', 'Open'],
    ['userEvent.click(<button>)', 'closed', '', 'Close'],
  );
  expect(drawn(toggled).moves).toEqual(['Start > Open > Screen 2', 'Screen 2 > Close > Start']);
});
test('what was done without words on the page is told by its name', () => {
  const hovered = play('Hovered', ['', 'a', ''], ['userEvent.hover(<a>)', 'a tip', '']);
  expect(drawn(hovered).moves).toEqual(['Start > hover > Hovered']);
});
test('there is nothing to draw when the page stays as it is, or a story was not rendered', () => {
  const calls = play('Calls', ['', 'a', ''], ['userEvent.click(<button>)', 'a', '', 'Buy']);
  expect(playedOf([calls, play('Broken')], words)).toBeUndefined();
});
