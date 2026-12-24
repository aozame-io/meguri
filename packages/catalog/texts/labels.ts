/** What the sidebar and the headings of the docs pages say in Japanese and Chinese. `DiagramEditor` is a name in the code. */
type Words = Readonly<Record<string, string>>;

/** Parts of titles: the groups. */
export const TITLES: Readonly<Record<string, Words>> = {
  ja: { Diagrams: '図' },
  zh: { Diagrams: '绘图' },
};

/** Names of stories. */
export const NAMES: Readonly<Record<string, Words>> = {
  ja: {
    Docs: 'ドキュメント',
    Default: '基本',
    Empty: '空のとき',
    Finding: '探すとき',
    Containers: 'コンテナー',
    'Read Only': '見せるだけ',
    'Around Shapes': '図形をよける線',
    'Dark Paper': '暗い紙',
    'From Text': 'テキストから',
    'Bpmn Process': 'BPMN の業務の流れ',
    Formulas: '数式',
    Comments: 'コメント',
    'Screen Flow': '画面遷移図',
    'Style Rules': 'スタイルのルール',
    'Office Network': 'オフィスのネットワーク',
    'Auto Layout': '自動レイアウト',
    Components: '部品',
    Styles: 'スタイル',
    'Hand Drawn And Flow': '手書き風と流れる線',
    'Links And Data': 'リンクとデータ',
    'Own Shapes': '自分で作った図形',
    'Sequence Diagram': 'シーケンス図',
    Tables: '表',
    Templates: 'ひな形',
  },
  zh: {
    Docs: '文档',
    Default: '默认',
    Empty: '空状态',
    Finding: '查找',
    Containers: '容器',
    'Read Only': '仅供显示',
    'Around Shapes': '绕过图形的线',
    'Dark Paper': '深色纸张',
    'From Text': '从文本生成',
    'Bpmn Process': 'BPMN 业务流程',
    Formulas: '公式',
    Comments: '评论',
    'Screen Flow': '页面流程图',
    'Style Rules': '样式规则',
    'Office Network': '办公室网络',
    'Auto Layout': '自动布局',
    Components: '组件',
    Styles: '样式',
    'Hand Drawn And Flow': '手绘风格与流动的线',
    'Links And Data': '链接和数据',
    'Own Shapes': '自己的图形',
    'Sequence Diagram': '时序图',
    Tables: '表格',
    Templates: '模板',
  },
};
