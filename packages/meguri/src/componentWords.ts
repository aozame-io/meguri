/** What the editor says about components and their copies, in each language. */
export type ComponentWords = {
  component: string;
  /** The field with the name of a component. */
  componentName: string;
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
};

export const COMPONENT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', ComponentWords>> = {
  en: {
    component: 'Component',
    componentName: 'Name',
    unnamedComponent: 'Component without a name',
    components: 'Components',
    copyOfComponent: (name) => `Copy of “${name}”`,
    makeComponent: 'Make a component',
    showComponent: 'Show the component',
    resetCopy: 'Undo its own changes',
    detachCopy: 'Detach the copy',
    endComponent: 'Turn into a normal shape',
  },
  ja: {
    component: '部品',
    componentName: '名前',
    unnamedComponent: '名前のない部品',
    components: '部品',
    copyOfComponent: (name) => `「${name}」のコピー`,
    makeComponent: '部品にする',
    showComponent: '元の部品を表示',
    resetCopy: '元の部品と同じに戻す',
    detachCopy: '部品から切り離す',
    endComponent: '普通の図形に戻す',
  },
  zh: {
    component: '组件',
    componentName: '名称',
    unnamedComponent: '未命名的组件',
    components: '组件',
    copyOfComponent: (name) => `“${name}”的副本`,
    makeComponent: '创建组件',
    showComponent: '显示原组件',
    resetCopy: '恢复为与原组件一致',
    detachCopy: '与组件分离',
    endComponent: '还原为普通图形',
  },
};
