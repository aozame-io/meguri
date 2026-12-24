/** The words for tags. */
export type TagWords = {
  tags: string;
  /** The field for another tag, and its button. */
  tagName: string;
  addTag: string;
  /** What is in the field cannot be a tag. */
  tagRefused: string;
  /** Chooses all that have it. */
  chooseTag: (name: string, count: number) => string;
  hideTag: (name: string) => string;
  /** What a link can do, instead of going somewhere. */
  toggleTag: (name: string) => string;
  /** The link does something that cannot be chosen here. */
  otherActions: string;
};

export const TAG_WORDS: Readonly<Record<'en' | 'ja' | 'zh', TagWords>> = {
  en: {
    tags: 'Tags',
    tagName: 'New tag',
    addTag: 'Add the tag',
    tagRefused: 'A tag is one word, without spaces.',
    chooseTag: (name, count) => `Choose all with “${name}” (${String(count)})`,
    hideTag: (name) => `Hide all with “${name}”`,
    toggleTag: (name) => `Show or hide “${name}”`,
    otherActions: 'Other actions',
  },
  ja: {
    tags: 'タグ',
    tagName: '新しいタグ',
    addTag: 'タグを付ける',
    tagRefused: 'タグには空白を入れられません。',
    chooseTag: (name, count) => `「${name}」の付いたものをすべて選ぶ（${String(count)}）`,
    hideTag: (name) => `「${name}」の付いたものを隠す`,
    toggleTag: (name) => `「${name}」を出す・隠す`,
    otherActions: 'ほかの動作',
  },
  zh: {
    tags: '标签',
    tagName: '新标签',
    addTag: '添加标签',
    tagRefused: '标签中不能有空格。',
    chooseTag: (name, count) => `选择所有带“${name}”的对象（${String(count)}）`,
    hideTag: (name) => `隐藏所有带“${name}”的对象`,
    toggleTag: (name) => `显示或隐藏“${name}”`,
    otherActions: '其他动作',
  },
};
