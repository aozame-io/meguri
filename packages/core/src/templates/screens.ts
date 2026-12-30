/** Drawings to begin with that can be tried at once: the screens of an app, with lines between them. */
import type { Color, ThingId } from '../brands';
import type { Box, Point } from '../canvas/geometry';
import { freshShape, sizeOf } from '../editor/newShapes';
import { newLine } from '../file/fresh';
import { endAt, type Shape, type Thing } from '../model';
import type { Passage } from '../passage';
import type { Home } from '../written/things';
import { shapeIn } from './builders';
import type { Template } from './template';

const [PHONE, APART] = ['phoneScreen', 110];
const { width: WIDE, height: HIGH } = sizeOf(PHONE);
const [GREEN, PALE, DARK, SOFT] = ['#1e7a3c', '#e3f3e8', '#1b2a41', '#5b6472'] as const;
const screenAt = (layer: ThingId, name: string, at: number, box: Partial<Box> = {}): Shape => {
  const place = { x: at * (WIDE + APART), y: 0, width: WIDE, height: HIGH, ...box };
  const screen = freshShape(PHONE, layer, place);
  return { ...screen, name, look: { ...screen.look, stroke: '#c4c9d1' } };
};
/** Letters that begin at the left edge, a plain one or the title of a screen. */
const words = (on: Shape, box: Box, text: string, size = 16): Shape =>
  shapeIn(on.id, 'text', box, text, {
    text: { size, bold: size > 16, color: size > 16 ? DARK : SOFT, align: 'left' },
  });
const filled = (on: Shape, box: Box, text: string, fill: Color = GREEN): Shape =>
  shapeIn(on.id, 'rectangle', box, text, {
    look: { fill, stroke: undefined, rounded: true },
    text: { size: 16, bold: true, color: fill === GREEN ? '#ffffff' : GREEN },
  });
const picture = (on: Shape, box: Box): Shape =>
  shapeIn(on.id, 'ellipse', box, '', { look: { fill: '#f2c14e', stroke: undefined } });

type Ends = readonly [from: Point, to: Point];
const AHEAD: Ends = [
  { x: 1, y: 0.5 },
  { x: 0, y: 0.5 },
];
const BACK: Ends = [
  { x: 0, y: 0.5 },
  { x: 1, y: 0.1 },
];
const BELOW: Ends = [
  { x: 0.5, y: 1 },
  { x: 0.5, y: 1 },
];

/** A shop with a list, a thing in it, a question on top of that, and the end. */
function shop(texts: readonly string[], { layer, route }: Home): Thing[] {
  const [, list = '', first = '', second = '', price = '', gone = ''] = texts;
  const [order = '', asked = '', send = '', stay = '', done = '', again = ''] = texts.slice(6);
  const [home, item, ask, end] = [
    screenAt(layer, list, 0),
    screenAt(layer, first, 1),
    screenAt(layer, asked, 2, { width: 320, height: 230 }),
    screenAt(layer, done, 3),
  ];
  const card = (y: number): Shape => filled(home, { x: 24, y, width: 342, height: 120 }, '', PALE);
  const inCard = (y: number, name: string, cost: string): Shape[] => [
    picture(home, { x: 44, y: y + 25, width: 70, height: 70 }),
    words(home, { x: 134, y: y + 30, width: 210, height: 30 }, name, 20),
    words(home, { x: 134, y: y + 62, width: 210, height: 26 }, cost),
  ];
  const [one, two] = [card(130), card(270)];
  const back = filled(item, { x: 24, y: 56, width: 44, height: 44 }, '←', PALE);
  const buy = filled(item, { x: 24, y: 740, width: 342, height: 56 }, order);
  const yes = filled(ask, { x: 24, y: 90, width: 272, height: 50 }, send);
  const no = filled(ask, { x: 24, y: 156, width: 272, height: 50 }, stay, PALE);
  const restart = filled(end, { x: 24, y: 740, width: 342, height: 56 }, again);
  /** From one place of a shape to one of a screen, both as parts of their size. */
  const leads = (from: Shape, to: Shape, passage: Passage, [a, b] = AHEAD): Thing => ({
    ...newLine(layer, endAt(from.id, a), endAt(to.id, b), route),
    passage,
  });
  const time = 300;
  const push: Passage = { as: 'push', time };
  return [
    home,
    words(home, { x: 24, y: 56, width: 342, height: 44 }, list, 28),
    one,
    ...inCard(130, first, price),
    two,
    ...inCard(270, second, gone),
    item,
    back,
    picture(item, { x: 85, y: 150, width: 220, height: 220 }),
    words(item, { x: 24, y: 420, width: 342, height: 44 }, first, 28),
    words(item, { x: 24, y: 470, width: 342, height: 30 }, price),
    buy,
    ask,
    words(ask, { x: 24, y: 28, width: 272, height: 36 }, asked, 20),
    yes,
    { ...no, deeds: [{ does: 'back' }] },
    end,
    picture(end, { x: 125, y: 230, width: 140, height: 140 }),
    words(end, { x: 24, y: 420, width: 342, height: 44 }, done, 28),
    restart,
    leads(one, item, push),
    leads(back, home, { ...push, side: 'left' }, BACK),
    leads(buy, ask, { as: 'over', side: 'bottom', time }),
    leads(yes, end, { as: 'fade', time }),
    leads(restart, home, { as: 'fade', time }, BELOW),
  ];
}

export const SCREENS: readonly Template[] = [
  {
    kind: 'screens',
    words: {
      en: [
        'Prototype of an app',
        'Tea shop',
        'Green tea',
        'Black tea',
        '8 dollars',
        'Sold out',
        'Order it',
        'Order this tea?',
        'Send the order',
        'Not yet',
        'Thank you!',
        'Back to the shop',
      ],
      ja: [
        'アプリの試作',
        'お茶の店',
        '緑茶',
        '紅茶',
        '800 円',
        '売り切れ',
        '注文する',
        '注文しますか？',
        '注文を送る',
        'やめておく',
        'ありがとう！',
        '店に戻る',
      ],
      zh: [
        '应用原型',
        '茶店',
        '绿茶',
        '红茶',
        '40 元',
        '已售完',
        '下单',
        '要下单吗？',
        '提交订单',
        '再想想',
        '谢谢！',
        '返回茶店',
      ],
    },
    draw: shop,
  },
];
