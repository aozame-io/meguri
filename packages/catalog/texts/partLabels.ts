/** What the sidebar says of the parts of the editor (stories/parts) in Japanese and Chinese. The parts themselves have their names in the code. */
type Words = Readonly<Record<string, Readonly<Record<string, string>>>>;

export const PART_TITLES = {
  ja: {
    Parts: '部品',
    Fields: '入力欄',
    Icons: 'アイコン',
    Comments: 'コメント',
    Panels: 'パネル',
    App: 'アプリ',
  },
  zh: {
    Parts: '组件',
    Fields: '输入栏',
    Icons: '图标',
    Comments: '评论',
    Panels: '面板',
    App: '应用',
  },
} satisfies Words;

export const PART_NAMES = {
  ja: {
    'With Limits': '範囲と単位',
    Differing: 'そろっていないとき',
    'May Be Empty': '空にもできる',
    'May Be None': '色なしにもできる',
    'All Icons': 'アイコンの一覧',
    Open: '開いたとき',
    'Ones Own': '自分のコメント',
    Settled: '解決済み',
    'To Read': '読むだけ',
    Changing: '書き直す',
    Gradient: 'グラデーション',
    'Two Paints': '2 つ重ねる',
    'Empty Page': '空のページ',
    'Of Page': 'ページ',
    'Of Shape': '図形',
    'Of Line': '線',
    'Of Several': '2 つ以上',
    'Without Picture': '絵がないとき',
  },
  zh: {
    'With Limits': '范围和单位',
    Differing: '不一致时',
    'May Be Empty': '可以为空',
    'May Be None': '可以没有颜色',
    'All Icons': '全部图标',
    Open: '展开时',
    'Ones Own': '自己的评论',
    Settled: '已解决',
    'To Read': '只读',
    Changing: '修改',
    Gradient: '渐变',
    'Two Paints': '叠加两层',
    'Empty Page': '空白页面',
    'Of Page': '页面',
    'Of Shape': '图形',
    'Of Line': '线',
    'Of Several': '多个对象',
    'Without Picture': '没有图片时',
  },
} satisfies Words;
