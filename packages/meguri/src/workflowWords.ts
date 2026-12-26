/** What the editor says about the steps of a workflow, in each language. */
export type WorkflowWords = {
  /** The list of the kinds of steps. */
  steps: string;
  /** The title over what the app asks of a line between two steps. */
  stepLine: string;
  /** Below a step or a line that there is nothing to say of. */
  noStepSettings: string;
  /** The title over what the app says is wrong. */
  problems: string;
};

export const WORKFLOW_WORDS: Readonly<Record<'en' | 'ja' | 'zh', WorkflowWords>> = {
  en: {
    steps: 'Steps',
    stepLine: 'Line between steps',
    noStepSettings: 'Nothing to set here.',
    problems: 'To put right',
  },
  ja: {
    steps: '手順',
    stepLine: '手順をつなぐ線',
    noStepSettings: '設定する項目はありません。',
    problems: '直すところ',
  },
  zh: {
    steps: '步骤',
    stepLine: '步骤之间的线',
    noStepSettings: '没有可设置的内容。',
    problems: '需要修正',
  },
};
