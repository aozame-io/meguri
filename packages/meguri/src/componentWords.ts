/** What the editor says about components and their copies, in each language. */
export type ComponentWords = {
  component: string;
  /** The field with the name of a component. */
  componentName: string;
  /** The fields for what it is for, and for the address of a page about it. */
  componentNote: string;
  componentSite: string;
  /** The link to that page. */
  aboutComponent: string;
  /** One without a name or a text. */
  unnamedComponent: string;
  /** The list of those in the drawing. */
  components: string;
  copyOfComponent: (name: string) => string;
  makeComponent: string;
  showComponent: string;
  /** Takes back what a copy has of its own. */
  resetCopy: string;
  /** Makes a copy a thing of its own. */
  detachCopy: string;
  /** Makes a component a shape like others. */
  endComponent: string;
  addVariant: string;
  /** The field for what a variant is called. */
  variant: string;
  /** Chooses the variant that a copy is. */
  variantOf: (name: string) => string;
  /** What the first one and the others are called at first. */
  firstVariant: string;
  variantName: (count: number) => string;
  /** The field with what the variants differ in, and the one for one more. */
  traitName: (name: string) => string;
  newTrait: string;
  addTrait: string;
  removeTrait: (name: string) => string;
  /** The name for one more is taken or empty. */
  traitRefused: string;
  /** Two variants have the same values. */
  hasTwin: string;
  /** What a copy becomes while the screens are tried. */
  onPress: string;
  onHover: string;
  staysVariant: string;
};

export const COMPONENT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', ComponentWords>> = {
  en: {
    component: 'Component',
    componentName: 'Name',
    componentNote: 'Description',
    componentSite: 'Web page about it',
    aboutComponent: 'More about the component',
    unnamedComponent: 'Component without a name',
    components: 'Components',
    copyOfComponent: (name) => `Copy of “${name}”`,
    makeComponent: 'Make a component',
    showComponent: 'Show the component',
    resetCopy: 'Undo its own changes',
    detachCopy: 'Detach the copy',
    endComponent: 'Turn into a normal shape',
    addVariant: 'Add a variant',
    variant: 'Variant',
    variantOf: (name) => `Variant of “${name}”`,
    firstVariant: 'Default',
    variantName: (count) => `Variant ${String(count)}`,
    traitName: (name) => `Name of the property “${name}”`,
    newTrait: 'New property, like Size',
    addTrait: 'Add a property',
    removeTrait: (name) => `Remove the property “${name}”`,
    traitRefused: 'Type a name that no other property has.',
    hasTwin: 'Another variant has the same values. A copy can only become the first of them.',
    onPress: 'When pressed',
    onHover: 'Under the pointer',
    staysVariant: 'No change',
  },
  ja: {
    component: '部品',
    componentName: '名前',
    componentNote: '説明',
    componentSite: '説明のページの URL',
    aboutComponent: '部品の説明を開く',
    unnamedComponent: '名前のない部品',
    components: '部品',
    copyOfComponent: (name) => `「${name}」のコピー`,
    makeComponent: '部品にする',
    showComponent: '元の部品を表示',
    resetCopy: '元の部品と同じに戻す',
    detachCopy: '部品から切り離す',
    endComponent: '普通の図形に戻す',
    addVariant: '種類を追加',
    variant: '種類',
    variantOf: (name) => `「${name}」の種類`,
    firstVariant: '通常',
    variantName: (count) => `種類 ${String(count)}`,
    traitName: (name) => `項目「${name}」の名前`,
    newTrait: '新しい項目（大きさなど）',
    addTrait: '項目を追加',
    removeTrait: (name) => `項目「${name}」を削除`,
    traitRefused: 'ほかの項目と違う名前を入れてください。',
    hasTwin: '同じ値の種類がほかにもあります。コピーは、そのうち最初の種類にだけ切り替えられます。',
    onPress: '押したとき',
    onHover: 'マウスを乗せたとき',
    staysVariant: '変わらない',
  },
  zh: {
    component: '组件',
    componentName: '名称',
    componentNote: '说明',
    componentSite: '说明页面的网址',
    aboutComponent: '打开组件说明',
    unnamedComponent: '未命名的组件',
    components: '组件',
    copyOfComponent: (name) => `“${name}”的副本`,
    makeComponent: '创建组件',
    showComponent: '显示原组件',
    resetCopy: '恢复为与原组件一致',
    detachCopy: '与组件分离',
    endComponent: '还原为普通图形',
    addVariant: '添加变体',
    variant: '变体',
    variantOf: (name) => `“${name}”的变体`,
    firstVariant: '默认',
    variantName: (count) => `变体 ${String(count)}`,
    traitName: (name) => `属性“${name}”的名称`,
    newTrait: '新属性（如尺寸）',
    addTrait: '添加属性',
    removeTrait: (name) => `删除属性“${name}”`,
    traitRefused: '请输入与其他属性不同的名称。',
    hasTwin: '还有取值相同的变体。副本只能切换到其中的第一个。',
    onPress: '点按时',
    onHover: '指针悬停时',
    staysVariant: '不变',
  },
};
