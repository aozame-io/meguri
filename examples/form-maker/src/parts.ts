/** The parts that a form is made of. What is set for one is in its data, by the names below. */
import type { StepKind } from 'meguri/react';

import { say } from './words';

const look = { stroke: '#c5ccd6' };
const part = (
  name: string,
  title: string,
  height = 84,
  more: Partial<StepKind> = {},
): StepKind => ({
  name,
  title,
  size: { width: 260, height },
  look,
  ...more,
});
/** Over all columns, however many there are. */
const WIDE = 4;
const options = say('One\nTwo\nThree', '1 つ目\n2 つ目\n3 つ目');

/** The names stay in the saved forms, so keep them the same. */
export const GROUPS: readonly { title: string; parts: readonly StepKind[] }[] = [
  {
    title: say('To write', '書いてもらう'),
    parts: [
      part('text', say('Short text', '1 行の文字')),
      part('long', say('Long text', '長い文字'), 140, { span: 2 }),
      part('number', say('Number', '数')),
      part('date', say('Date', '日付')),
      part('time', say('Time', '時刻')),
      part('email', say('Email', 'メール')),
      part('phone', say('Phone', '電話')),
    ],
  },
  {
    title: say('To choose', '選んでもらう'),
    parts: [
      part('list', say('From a list', '一覧から 1 つ'), 84, { data: { options } }),
      part('one', say('One of these', 'どれか 1 つ'), 140, { data: { options } }),
      part('many', say('Any of these', 'いくつでも'), 140, { data: { options } }),
      part('scale', say('Scale', '段階'), 84, { data: { most: '5' } }),
      part('yes', say('A check', 'チェック'), 48),
    ],
  },
  {
    title: say('To arrange', '見やすくする'),
    parts: [
      part('heading', say('Heading', '見出し'), 56, { span: WIDE }),
      part('page', say('New page', '次のページ'), 56, { span: WIDE }),
    ],
  },
];
export const PARTS = GROUPS.flatMap(({ parts }) => parts);

/** What only some kinds have, by its name in the data. */
type Extra = { name: string; title: string; type: 'text' | 'number' | 'date' };
const placeholder: Extra = {
  name: 'example',
  title: say('Example in the field', '欄の中に出す例'),
  type: 'text',
};
const letters: Extra[] = [
  placeholder,
  { name: 'least', title: say('Fewest letters', '最小の文字数'), type: 'number' },
  { name: 'most', title: say('Most letters', '最大の文字数'), type: 'number' },
];
export const EXTRAS: Readonly<Record<string, readonly Extra[]>> = {
  text: letters,
  long: letters,
  email: [placeholder],
  phone: [placeholder],
  number: [
    { name: 'unit', title: say('Unit', '単位'), type: 'text' },
    { name: 'least', title: say('Least', '最小'), type: 'number' },
    { name: 'most', title: say('Most', '最大'), type: 'number' },
  ],
  date: [
    { name: 'least', title: say('Not before', 'この日から'), type: 'date' },
    { name: 'most', title: say('Not after', 'この日まで'), type: 'date' },
  ],
  scale: [
    { name: 'most', title: say('Steps (2 to 10)', '何段階か（2〜10）'), type: 'number' },
    { name: 'low', title: say('Words for the lowest', '一番低いときの言葉'), type: 'text' },
    { name: 'high', title: say('Words for the highest', '一番高いときの言葉'), type: 'text' },
  ],
};
