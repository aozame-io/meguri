/** The way through the screens of an app, with what is done on the lines. Each screen is only sketched, and can be tried at once. */
import type { ThingId } from '../brands';
import type { Point } from '../canvas/geometry';
import { namedAbove } from '../editor/drafts';
import { freshShape, NAMED_SCREEN } from '../editor/newShapes';
import { newLine } from '../file/fresh';
import { endAt, richOf, type Shape, type Thing } from '../model';
import type { Home } from '../written/things';
import { shapeIn } from './builders';
import type { Template } from './template';

const [WIDE, HIGH, APART, LOW] = [200, 240, 150, 340] as const;
const [BLUE, GRAY, PALE] = ['#2f6fde', '#d5dbe4', '#eef2f7'] as const;

const screenAt = (layer: ThingId, name: string, column: number, isBelow = false): Shape => {
  const box = { x: column * (WIDE + APART), y: isBelow ? LOW : 0, width: WIDE, height: HIGH };
  const screen = freshShape(NAMED_SCREEN, layer, { ...box, height: isBelow ? 130 : HIGH });
  return namedAbove({ ...screen, text: richOf(name) });
};
type Bar = readonly [x: number, y: number, width: number, height: number];
/** Stands for a text, a field or a picture. */
const bar = (on: Shape, [x, y, width, height]: Bar, fill: typeof GRAY | typeof PALE = GRAY) =>
  shapeIn(on.id, 'rectangle', { x, y, width, height }, '', {
    look: { fill, stroke: undefined, rounded: true },
  });
const button = (on: Shape, y: number, text: string): Shape =>
  shapeIn(on.id, 'rectangle', { x: 20, y, width: WIDE - 40, height: 32 }, text, {
    look: { fill: BLUE, stroke: undefined, rounded: true },
    text: { color: '#ffffff', bold: true, size: 13 },
  });

const [RIGHT, LEFT, BOTTOM]: readonly Point[] = [
  { x: 1, y: 0.5 },
  { x: 0, y: 0.5 },
  { x: 0.5, y: 1 },
];

function flow(texts: readonly string[], { layer, route }: Home): Thing[] {
  const [, signIn = '', list = '', item = '', check = '', done = '', wrong = ''] = texts;
  const [enter = '', again = '', buy = '', send = '', more = ''] = texts.slice(7);
  const [press = '', right = '', failed = '', choose = ''] = texts.slice(12);
  const [first, second, third, fourth, last] = [signIn, list, item, check, done].map((name, i) =>
    screenAt(layer, name, i),
  );
  if (!first || !second || !third || !fourth || !last) return [];
  const error = screenAt(layer, wrong, 1, true);
  const [entering, retrying, buying, sending, going] = [
    button(first, 160, enter),
    button(error, 78, again),
    button(third, 188, buy),
    button(fourth, 188, send),
    button(last, 188, more),
  ];
  const rows = [24, 92, 160].map((y) => bar(second, [20, y, 160, 56], PALE));
  const leads = (from: Shape, to: Shape, text: string, [out, into] = [RIGHT, LEFT]): Thing => ({
    ...newLine(layer, endAt(from.id, out), endAt(to.id, into), route),
    text: richOf(text),
  });
  return [
    first,
    bar(first, [20, 50, 160, 30], PALE),
    bar(first, [20, 96, 160, 30], PALE),
    second,
    ...rows,
    ...[24, 92, 160].flatMap((y) => [
      bar(second, [30, y + 10, 36, 36]),
      bar(second, [78, y + 14, 88, 10]),
      bar(second, [78, y + 32, 50, 8]),
    ]),
    third,
    bar(third, [20, 24, 160, 90]),
    bar(third, [20, 128, 120, 12]),
    bar(third, [20, 152, 80, 10]),
    fourth,
    ...[30, 62, 94].flatMap((y) => [bar(fourth, [20, y, 90, 10]), bar(fourth, [146, y, 34, 10])]),
    bar(fourth, [20, 128, 160, 36], PALE),
    last,
    shapeIn(last.id, 'ellipse', { x: 70, y: 40, width: 60, height: 60 }, '✓', {
      look: { fill: '#d8f0dc', stroke: undefined },
      text: { size: 28, bold: true, color: '#1e7a3c' },
    }),
    bar(last, [40, 124, 120, 12]),
    error,
    bar(error, [20, 24, 160, 12]),
    bar(error, [20, 48, 100, 10]),
    entering,
    retrying,
    buying,
    sending,
    going,
    leads(entering, second, `${press}\n[${right}]`),
    leads(entering, error, `${press}\n[${failed}]`),
    leads(retrying, first, again, [LEFT, BOTTOM]),
    ...rows.slice(0, 1).map((row) => leads(row, third, choose)),
    leads(buying, fourth, buy),
    leads(sending, last, send),
    leads(going, second, more, [BOTTOM, BOTTOM]),
  ];
}

export const SCREEN_FLOW: Template = {
  kind: 'screens',
  words: {
    en: [
      'Screen flow',
      'Sign in',
      'Products',
      'Product',
      'Check the order',
      'Ordered',
      'Not signed in',
      'Sign in',
      'Try again',
      'Buy',
      'Place the order',
      'Go on shopping',
      'Press Sign in',
      'all is right',
      'wrong password',
      'Choose one',
    ],
    ja: [
      '画面遷移図',
      'ログイン',
      '商品一覧',
      '商品の詳細',
      '購入の確認',
      '購入完了',
      'ログインの失敗',
      'ログイン',
      'もう一度',
      '購入する',
      '注文を確定する',
      '買い物を続ける',
      'ログインを押す',
      '正しいとき',
      'パスワードが違うとき',
      '商品を選ぶ',
    ],
    zh: [
      '页面流程图',
      '登录',
      '商品列表',
      '商品详情',
      '确认订单',
      '下单成功',
      '登录失败',
      '登录',
      '重试',
      '购买',
      '提交订单',
      '继续购物',
      '点按登录',
      '正确时',
      '密码错误时',
      '选择商品',
    ],
  },
  draw: flow,
};
