/** The words of mind maps, in each language. */
export type MindWords = {
  mind: string;
  /** On an empty page, and what its middle says until it is written over. */
  newMind: string;
  mindTopic: string;
  /** What comes from the chosen one, and one more beside it. */
  addBranch: string;
  addBeside: string;
  foldBranch: string;
  openBranch: string;
  /** Whether it keeps itself in order. */
  mindKept: string;
  /** Makes the chosen shape the middle of one. */
  makeMind: string;
};

export const MIND_WORDS: Readonly<Record<'en' | 'ja' | 'zh', MindWords>> = {
  en: {
    mind: 'Mind map',
    newMind: 'Make a mind map',
    mindTopic: 'Main idea',
    addBranch: 'Add a branch',
    addBeside: 'Add one beside it',
    foldBranch: 'Fold the branch',
    openBranch: 'Open the branch',
    mindKept: 'Arrange by itself',
    makeMind: 'Make it a mind map',
  },
  ja: {
    mind: 'マインドマップ',
    newMind: 'マインドマップを作る',
    mindTopic: 'テーマ',
    addBranch: '枝を追加',
    addBeside: '並べて追加',
    foldBranch: '枝をたたむ',
    openBranch: '枝を開く',
    mindKept: '自動で並べる',
    makeMind: 'マインドマップにする',
  },
  zh: {
    mind: '思维导图',
    newMind: '制作思维导图',
    mindTopic: '主题',
    addBranch: '添加分支',
    addBeside: '添加同级',
    foldBranch: '折叠分支',
    openBranch: '展开分支',
    mindKept: '自动排列',
    makeMind: '设为思维导图',
  },
};
