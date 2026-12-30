/** The words around the drawing, in the languages that the app has. */
import type { Change } from '../../core/src/comparing';

export type Words = {
  readonly pages: string;
  readonly fit: string;
  readonly edit: string;
  /** The button that copies which part is meant, for the chat of the AI. */
  readonly point: string;
  readonly pointed: string;
  /** How many things are not as they were. */
  readonly changed: (counts: Readonly<Record<Change['kind'], number>>) => string;
  readonly kinds: Readonly<Record<Change['kind'], string>>;
  /** Over the list of them. */
  readonly list: string;
  /** What a thing without a text is called. */
  readonly things: Readonly<Record<Change['thing']['kind'], string>>;
  /** The button that goes to the next one of them. */
  readonly next: string;
  /** The button that takes the marks away. */
  readonly seen: string;
  /** Over the list of the comments that nobody has settled. */
  readonly open: (count: number) => string;
  /** Over the list of what was decided and why. */
  readonly decisions: (count: number) => string;
  /** Before what was said against a decision. */
  readonly objection: string;
  readonly notRead: string;
  /** Below a table that is longer than what is shown of it. */
  readonly moreRows: (count: number) => string;
};
export type Language = 'en' | 'ja' | 'zh-Hans';

const WORDS: Readonly<Record<Language, Words>> = {
  en: {
    pages: 'Pages',
    fit: 'Show all',
    edit: 'Edit in meguri',
    point: 'Copy “here” for the AI',
    pointed: 'Copied',
    changed: ({ new: added, changed, gone }) =>
      `Added ${String(added)}, changed ${String(changed)}, removed ${String(gone)}`,
    kinds: { new: 'Added', changed: 'Changed', gone: 'Removed' },
    list: 'What has changed',
    things: { shape: 'Shape', line: 'Line', layer: 'Layer' },
    next: 'Show next',
    seen: 'Got it',
    open: (count) => `Open comments (${String(count)})`,
    decisions: (count) => `Decisions and reasons (${String(count)})`,
    objection: 'Objection',
    notRead: 'This drawing could not be read.',
    moreRows: (count) => `${String(count)} more rows. Open it in meguri to see them.`,
  },
  ja: {
    pages: 'ページ',
    fit: '全体を表示',
    edit: 'meguri で編集',
    point: 'AI用に「ここ」をコピー',
    pointed: 'コピーしました',
    changed: ({ new: added, changed, gone }) =>
      `追加 ${String(added)}、変更 ${String(changed)}、削除 ${String(gone)}`,
    kinds: { new: '追加', changed: '変更', gone: '削除' },
    list: '変わった所の一覧',
    things: { shape: '図形', line: '線', layer: 'レイヤー' },
    next: '次の変更へ',
    seen: '確認した',
    open: (count) => `解決していないコメント（${String(count)}）`,
    decisions: (count) => `決めたことと理由（${String(count)}）`,
    objection: '反対意見',
    notRead: 'この図を読み込めませんでした。',
    moreRows: (count) => `ほかに ${String(count)} 行あります。meguri で開くと見られます。`,
  },
  'zh-Hans': {
    pages: '页面',
    fit: '显示全部',
    edit: '在 meguri 中编辑',
    point: '复制“这里”给 AI',
    pointed: '已复制',
    changed: ({ new: added, changed, gone }) =>
      `新增 ${String(added)}，修改 ${String(changed)}，删除 ${String(gone)}`,
    kinds: { new: '新增', changed: '修改', gone: '删除' },
    list: '更改列表',
    things: { shape: '图形', line: '线条', layer: '图层' },
    next: '下一处更改',
    seen: '知道了',
    open: (count) => `未解决的评论（${String(count)}）`,
    decisions: (count) => `决定与理由（${String(count)}）`,
    objection: '反对意见',
    notRead: '无法读取此图。',
    moreRows: (count) => `还有 ${String(count)} 行。用 meguri 打开即可查看。`,
  },
};

/** The first of the reader's languages that there is. */
export function languageOf(languages: readonly string[]): Language {
  const known = languages.flatMap((one): Language[] => {
    const [first] = one.toLowerCase().split('-');
    if (first === 'zh') return ['zh-Hans'];
    return first === 'en' || first === 'ja' ? [first] : [];
  });
  return known[0] ?? 'en';
}
export const wordsIn = (language: Language): Words => WORDS[language];
