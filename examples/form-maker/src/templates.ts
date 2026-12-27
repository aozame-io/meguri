/** Forms to begin with. */
import { diagramFromForm, type Diagram, type FormDraft } from 'meguri/react';

import { PARTS } from './parts';
import { say, YES } from './words';

const required = 'yes';
const formOfParts = (parts: FormDraft, columns = 2): Diagram => {
  const { pages, ...rest } = diagramFromForm(parts, { steps: PARTS, columns });
  // The parts keep to the columns, so there is nothing to see of a grid
  return { ...rest, pages: pages.map((page) => ({ ...page, grid: false })) };
};

const CONTACT = say('Email\nPhone', 'メール\n電話');
const [BY_EMAIL = '', BY_PHONE = ''] = CONTACT.split('\n');
const contact = (): Diagram =>
  formOfParts([
    { id: 'name', kind: 'text', text: say('Name', 'お名前'), data: { required } },
    { id: 'company', kind: 'text', text: say('Company', '会社名') },
    {
      id: 'by',
      kind: 'one',
      text: say('How shall we answer?', '返事の受け取り方'),
      data: { required, options: CONTACT },
      span: 2,
    },
    {
      id: 'email',
      kind: 'email',
      text: say('Email', 'メールアドレス'),
      data: { required, when: 'by', is: BY_EMAIL, example: 'name@example.com' },
      span: 2,
    },
    {
      id: 'phone',
      kind: 'phone',
      text: say('Phone', '電話番号'),
      data: { required, when: 'by', is: BY_PHONE },
      span: 2,
    },
    {
      id: 'what',
      kind: 'long',
      text: say('What is it about?', 'お問い合わせの内容'),
      data: { required, most: '500', hint: say('Up to 500 letters', '500 文字まで') },
      span: 2,
    },
    {
      id: 'agree',
      kind: 'yes',
      text: say('You may keep what I wrote here', '入力した内容の取り扱いに同意します'),
      data: { required },
      span: 2,
    },
  ]);

const survey = (): Diagram =>
  formOfParts([
    {
      id: 'how',
      kind: 'scale',
      text: say('How did you like it?', '満足度を教えてください'),
      data: { required, most: '5', low: say('Not at all', '不満'), high: say('A lot', '満足') },
      span: 2,
    },
    {
      id: 'what',
      kind: 'many',
      text: say('What did you like?', 'よかった所'),
      data: { options: say('The food\nThe room\nThe people', '料理\n部屋\n接客') },
    },
    {
      id: 'again',
      kind: 'one',
      text: say('Will you come again?', 'また来たいですか'),
      data: { options: say('Yes\nPerhaps\nNo', 'はい\nたぶん\nいいえ') },
    },
    { id: 'you', kind: 'page', text: say('About you', 'あなたについて'), span: 4 },
    { id: 'send', kind: 'yes', text: say('Send me news', 'お知らせを受け取る'), span: 2 },
    {
      id: 'email',
      kind: 'email',
      text: say('Email', 'メールアドレス'),
      data: { required, when: 'send', is: YES },
      span: 2,
    },
    { id: 'more', kind: 'long', text: say('Anything else?', 'ご意見'), span: 2 },
  ]);

export const TEMPLATES = [
  { id: 'contact', title: say('A question to a company', 'お問い合わせ'), make: contact },
  { id: 'survey', title: say('A survey of two pages', 'アンケート（2 ページ）'), make: survey },
  { id: 'empty', title: say('An empty form', '空のフォーム'), make: () => formOfParts([]) },
] as const;
