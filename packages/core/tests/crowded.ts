/** Drawings that an AI added something to, and that could not be read then: a text on a line lay on something else. */
type Written = Readonly<Record<string, unknown>>;
type Crowded = {
  readonly name: string;
  readonly things: readonly Written[];
  /** What was added, without its place. */
  readonly added: Written & { readonly id: string };
  /** The place that it once got. */
  readonly bad: readonly [number, number, number, number];
  readonly lines: readonly Written[];
};

const logo = (id: string, text: string, x: number, y: number): Written => ({
  id,
  parent: 'aws',
  shape: 'image',
  text,
  box: [x, y, 60, 60],
  textLook: { valign: 'top', wraps: false, beside: [0, 1] },
});
const shop: readonly Written[] = [
  { id: 'customer', shape: 'person', text: 'お客さん', box: [0, 72, 30, 60] },
  { id: 'shop', shape: 'swimlane', text: 'ショップ', box: [103, 0, 522, 285] },
  { id: 'web', parent: 'shop', text: 'Web サイト', box: [20, 98, 90, 40] },
  { id: 'api', parent: 'shop', text: '注文 API', box: [216, 98, 80, 40] },
  { id: 'orders', parent: 'shop', shape: 'cylinder', text: '注文', box: [412, 43, 80, 60] },
  { id: 'stock', parent: 'shop', text: '倉庫', box: [402, 143, 100, 40] },
  { id: 'card', shape: 'cloud', text: 'カード会社', box: [698, 67, 140, 70] },
  { id: 'l1', from: 'customer', to: 'web', leans: 'across' },
  { id: 'l2', from: 'web', to: 'api', text: '注文する' },
  { id: 'l3', from: 'api', to: 'orders', leans: 'across' },
  { id: 'l4', from: 'api', to: 'card', text: '支払い' },
];

export const CROWDED: readonly Crowded[] = [
  {
    name: 'a cache before an API',
    things: [
      { id: 'aws', text: 'AWS', box: [0, 0, 821, 446], textLook: { valign: 'top' } },
      logo('gateway', 'API Gateway', 20, 167),
      logo('cdn', 'CloudFront', 20, 350),
      logo('files', '画面（S3）', 197, 350),
      logo('booking', '予約 API', 197, 117),
      logo('price', '料金 API', 197, 217),
      { id: 'l1', from: 'gateway', to: 'booking', leans: 'across' },
      { id: 'l2', from: 'cdn', to: 'files', leans: 'across' },
    ],
    added: { ...logo('cache', '料金のキャッシュ', 0, 0), id: 'cache', box: [60, 60] },
    bad: [90, 258, 60, 60],
    lines: [
      { id: 'in', from: 'gateway', to: 'cache' },
      { id: 'out', from: 'cache', to: 'price', text: '無いときだけ' },
    ],
  },
  {
    name: 'what happens when a payment fails',
    things: [
      ...shop,
      { id: 'l5', from: 'api', to: 'stock', text: '在庫を減らす', leans: 'across' },
    ],
    added: { id: 'failed', parent: 'shop', text: '支払い失敗の処理' },
    bad: [228, 43, 120, 40],
    lines: [
      { id: 'in', from: 'card', to: 'failed', text: '失敗' },
      { id: 'keep', from: 'failed', to: 'orders', text: '「支払い失敗」で残す' },
      { id: 'again', from: 'failed', to: 'web', text: 'やり直しを案内' },
    ],
  },
  {
    name: 'a queue between two services',
    things: [
      ...shop,
      {
        id: 'failed',
        parent: 'shop',
        text: '注文を「支払い失敗」\nとして残す',
        box: [176, 215, 160, 50],
      },
      { id: 'l5', from: 'card', to: 'failed', text: '失敗' },
      { id: 'l6', from: 'failed', to: 'web', text: 'やり直しを案内' },
    ],
    added: { id: 'queue', parent: 'shop', text: '在庫のキュー' },
    bad: [256, 158, 100, 40],
    lines: [
      { id: 'in', from: 'api', to: 'queue', text: '減らす依頼' },
      { id: 'out', from: 'queue', to: 'stock', text: '順に減らす' },
    ],
  },
];
