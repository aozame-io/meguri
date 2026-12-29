/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The parts that there are, each as it looks and with what it is for: nobody has to try one to know it. */
import { OrgChart } from '@najimu/organization/preact';
import { Button, Stat, Table as Grid } from '@najimu/ui/preact';
import { diagramFromChart, DiagramView } from 'meguri/preact';
import type { ComponentChildren } from 'preact';

import { Cards } from './cards';
import { Field } from './field';
import type { Asks } from './tables';
import { say } from './words';

const sampleOf = (asks: Asks, title: string, value = '', choices: readonly string[] = []) => (
  <Field
    field={{ id: `sample-${asks}`, asks, isRequired: false, isWhole: true }}
    title={title}
    value={value}
    choices={choices.map((one) => ({ value: one, title: one }))}
  />
);
const [TOKYO, OSAKA] = [say('Tokyo', '東京'), say('Osaka', '大阪')];
const CHART = diagramFromChart(
  {
    as: 'column',
    series: [say('Sales', '売上')],
    rows: [3, 5, 4, 7].map((value, i) => ({
      label: say(`Q${i + 1}`, `${i + 1} 期`),
      values: [value],
    })),
  },
  { width: 260, height: 130 },
);

type Kind = { readonly says: string; readonly sample: ComponentChildren };
export const KINDS: Readonly<Record<string, Kind>> = {
  text: {
    says: say(
      'One line to type in, such as a name or a title.',
      '名前や件名など、短い文字を入力する欄です。',
    ),
    sample: sampleOf('text', say('Title', '件名'), say('Trip to Osaka', '大阪出張')),
  },
  long: {
    says: say(
      'Several lines, such as a reason or a note.',
      '理由や備考など、長めの文章を入力する欄です。',
    ),
    sample: sampleOf(
      'long',
      say('Reason', '理由'),
      say('To meet a client', '取引先との打ち合わせのため'),
    ),
  },
  number: {
    says: say(
      'Only numbers. A flow can go by it: “over 100”.',
      '数だけを入力する欄です。「1 万円より多いとき」のように、フローの条件にも使えます。',
    ),
    sample: sampleOf('number', say('Amount', '金額'), '12000'),
  },
  date: {
    says: say('A day out of a calendar.', 'カレンダーから日付を選ぶ欄です。'),
    sample: sampleOf('date', say('Day', '使った日'), '2027-01-15'),
  },
  time: {
    says: say('A day and a time.', '日付と時刻を選ぶ欄です。'),
    sample: sampleOf('time', say('Begins at', '開始'), '2027-01-15T10:00'),
  },
  yesNo: {
    says: say(
      'Something that is so or not.',
      '「領収書がある」のように、当てはまるときにチェックを付ける欄です。',
    ),
    sample: sampleOf('yesNo', say('There is a receipt', '領収書がある'), 'true'),
  },
  choice: {
    says: say(
      'One of the rows of a table in the DB.',
      'DB のテーブルにあるデータから 1 つを選ぶ欄です。',
    ),
    sample: sampleOf('row', say('Office', '拠点'), TOKYO, [TOKYO, OSAKA]),
  },
  name: {
    says: say(
      'A person, a unit or a title of the organization.',
      '組織にいる人、部署、役職から 1 つを選ぶ欄です。',
    ),
    sample: sampleOf('name', say('In charge', '担当者'), say('Mika Sato', '佐藤 美香')),
  },
  button: {
    says: say(
      'Begins a flow with what is filled in: to have it approved, or to save it in the DB.',
      '押すと、入力した内容でフローを始めます。承認に回したり、DB に保存したりできます。',
    ),
    sample: <Button tone="primary">{say('Send', '申請する')}</Button>,
  },
  stat: {
    says: say(
      'One number out of a table: how many, the sum or the average.',
      'テーブルの件数、合計、平均を、大きな数字で見せます。',
    ),
    sample: <Stat label={say('Sum of this month', '今月の合計')} value={say('1,280', '128,000')} />,
  },
  chart: {
    says: say(
      'The rows of a table as columns, bars, a line or a circle.',
      'テーブルのデータを、棒、折れ線、円のグラフで見せます。',
    ),
    sample: <DiagramView label={say('A chart', 'グラフの例')} diagram={CHART} />,
  },
  rows: {
    says: say(
      'The rows of a table, sorted and picked as you like. A press can open one of them.',
      'テーブルのデータを一覧で見せます。並べ替えや絞り込みができ、押すと 1 件を開けます。',
    ),
    sample: (
      <Grid label={say('An example', '表の例')}>
        <thead>
          <tr>
            <th scope="col">{say('Title', '件名')}</th>
            <th scope="col">{say('Amount', '金額')}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{say('Train', '新幹線')}</td>
            <td>28,000</td>
          </tr>
          <tr>
            <td>{say('Book', '書籍')}</td>
            <td>3,200</td>
          </tr>
        </tbody>
      </Grid>
    ),
  },
  cards: {
    says: say(
      'The rows of a table, each on a card of its own. Good for rows with many fields, and on a phone.',
      'テーブルのデータを、1 件ずつカードにして並べます。項目が多いデータや、スマホで見るボードに向いています。',
    ),
    sample: (
      <Cards
        label={say('An example', 'カードの例')}
        items={[
          {
            id: 'train',
            title: say('Train', '新幹線'),
            facts: [{ name: say('Amount', '金額'), value: '28,000' }],
          },
          {
            id: 'book',
            title: say('Book', '書籍'),
            facts: [{ name: say('Amount', '金額'), value: '3,200' }],
          },
        ]}
      />
    ),
  },
  tree: {
    says: say(
      'Which row is in which, such as the units of a company, with the people in each. For any table that refers to itself.',
      '「上の部署」のように、自分のテーブルを参照する項目があるデータを、階層の図で見せます。組織図などに使います。',
    ),
    sample: (
      <OrgChart
        label={say('An example', 'ツリー図の例')}
        units={[
          {
            id: 'top',
            title: say('Company', '全社'),
            children: [
              { id: 'sales', title: say('Sales', '営業') },
              { id: 'design', title: say('Design', 'デザイン') },
            ],
          },
        ]}
        defaultExpanded={['top']}
      />
    ),
  },
};
/** Put together by what they do. */
export const KIND_GROUPS = [
  {
    title: say('To fill in', '入力する'),
    kinds: ['text', 'long', 'number', 'date', 'time', 'yesNo', 'choice', 'name'],
  },
  { title: say('To press', '操作する'), kinds: ['button'] },
  {
    title: say('To look at', '見せる'),
    kinds: ['rows', 'cards', 'chart', 'stat', 'tree'],
  },
] as const;
