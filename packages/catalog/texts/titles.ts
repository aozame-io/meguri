/** What the sidebar and the headings of the docs pages say of the groups of stories in Japanese and Chinese. */
type Words = Readonly<Record<string, string>>;

/** Parts of titles: the groups, and what is no name in the code. */
export const TITLES: Readonly<Record<string, Words>> = {
  ja: {
    Diagrams: '図',
    Design: '画面のデザイン',
    Reading: '見るだけのとき',
    Files: 'ファイル',
    Lines: '線',
    Shapes: '図形',
    Slides: 'スライド',
    Workflow: 'ワークフロー',
  },
  zh: {
    Diagrams: '绘图',
    Design: '界面设计',
    Reading: '仅供查看',
    Files: '文件',
    Lines: '线',
    Shapes: '图形',
    Slides: '幻灯片',
    Workflow: '工作流',
  },
};
