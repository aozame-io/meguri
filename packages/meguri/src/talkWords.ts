/** The words of the window for a talk. They are loaded with it: the start does without them. */
type TalkWords = {
  /** What the window begins with: a talk that asks others to decide something. */
  sample: string;
  slidesText: string;
  slidesTextHint: string;
  unreadSlides: string;
  /** A picture or a page that the text names is not in the drawing. */
  noSuchPage: (address: string) => string;
  blankSlide: string;
};
export const TALK_WORDS: Readonly<Record<'en' | 'ja' | 'zh', TalkWords>> = {
  en: {
    sample: `# What do we want to decide?

Who decides, and by when

---

## What is wrong today

- What happens, and how often
- Whom it holds up
- What it costs to leave it as it is

---

## What we could do

|  | A: Leave it | B: Split it |
| --- | --- | --- |
| Work | None | 3 weeks |
| Risk | Stays as it is | Moving the data |

---

## How B would look

\`\`\`mermaid
flowchart LR
  web[Order page] --> api[Order API]
  api --> queue[Queue]
  queue --> stock[Stock]
  api --> db[(Orders)]
\`\`\`

---

## What we ask you to decide

1. Whether we go for B
2. Who begins, and when

<!-- Ask for objections before the vote. -->
`,
    slidesText: 'The talk in Markdown',
    slidesTextHint:
      'Three dashes begin the next slide. Lists, tables and diagrams of Mermaid are drawn, ![](#Page) shows a page of this drawing, and <!-- --> is a note for the speaker.',
    unreadSlides: 'No slides can be made of this text.',
    noSuchPage: (address) => `This drawing has no page “${address}”.`,
    blankSlide: 'Begin with an empty slide',
  },
  ja: {
    sample: `# 決めたいことを 1 行で

決める人と、いつまでに決めるか

---

## いま困っていること

- 何が、どのくらい起きているか
- だれの仕事が止まるか
- このままだと何を失うか

---

## 案の比較

|  | 案 A: 今のまま | 案 B: 分ける |
| --- | --- | --- |
| 手間 | なし | 3 週間 |
| 心配 | 遅いまま | データの引っ越し |

---

## 案 B の構成

\`\`\`mermaid
flowchart LR
  web[注文画面] --> api[注文 API]
  api --> queue[キュー]
  queue --> stock[在庫]
  api --> db[(注文 DB)]
\`\`\`

---

## 今日決めたいこと

1. 案 B で進めてよいか
2. だれが、いつ始めるか

<!-- 決める前に、反対の意見を聞く -->
`,
    slidesText: '発表の下書き（Markdown）',
    slidesTextHint:
      '--- で次のスライドへ進みます。箇条書き、表、Mermaid の図はそのまま描きます。![](#ページ名) でこの図のページを載せ、<!-- --> は発表者のメモになります。',
    unreadSlides: 'この文章からはスライドを作れません。',
    noSuchPage: (address) => `「${address}」というページは、この図にありません。`,
    blankSlide: '白紙のスライドから始める',
  },
  zh: {
    sample: `# 用一句话说明要决定的事

谁来决定，何时之前决定

---

## 现在的问题

- 发生了什么，有多频繁
- 影响了谁的工作
- 放任不管会失去什么

---

## 方案比较

|  | 方案 A：保持现状 | 方案 B：拆分 |
| --- | --- | --- |
| 工作量 | 无 | 3 周 |
| 风险 | 依旧缓慢 | 数据迁移 |

---

## 方案 B 的结构

\`\`\`mermaid
flowchart LR
  web[下单页面] --> api[订单 API]
  api --> queue[队列]
  queue --> stock[库存]
  api --> db[(订单数据库)]
\`\`\`

---

## 今天要决定的事

1. 是否采用方案 B
2. 由谁、何时开始

<!-- 决定之前先听取反对意见 -->
`,
    slidesText: '演示草稿（Markdown）',
    slidesTextHint:
      '用 --- 开始下一张幻灯片。列表、表格和 Mermaid 图会直接绘制，![](#页面名) 显示此图的页面，<!-- --> 是演讲者备注。',
    unreadSlides: '无法用这段文字制作幻灯片。',
    noSuchPage: (address) => `此图中没有名为“${address}”的页面。`,
    blankSlide: '从空白幻灯片开始',
  },
};
