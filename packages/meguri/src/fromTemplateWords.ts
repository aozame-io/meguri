/** The words of the window with the drawings to begin with, in each language. */
import type { TemplateKind } from '@meguri-dev/core/internal';

export type FromTemplateWords = {
  /** The item of the File menu, and the title of the window. */
  fromTemplate: string;
  fromTemplateHint: string;
  /** On a page with nothing on it yet, above the button for this. */
  startHint: string;
  /** Other words by which that button is found. */
  templateFinds: string;
  /** The title over those that the app brings. */
  ownTemplates: string;
  templateKinds: Readonly<Record<TemplateKind, string>>;
};

export const FROM_TEMPLATE_WORDS: Readonly<Record<'en' | 'ja' | 'zh', FromTemplateWords>> = {
  en: {
    fromTemplate: 'Insert a template',
    fromTemplateHint: 'It goes on this page, below what is there already.',
    startHint: 'Choose a shape, or start from a template.',
    templateFinds: 'prototype sample example screens wireframe mockup start',
    ownTemplates: 'From this app',
    templateKinds: {
      screens: 'Prototypes to try',
      flows: 'Flows',
      software: 'Software',
      plans: 'Ideas and plans',
    },
  },
  ja: {
    fromTemplate: 'ひな形から作る',
    fromTemplateHint: '選んだひな形は、このページにある図の下に入ります。',
    startHint: '図形を選んで始めるか、ひな形から作れます。',
    templateFinds: 'プロトタイプ 試作 見本 サンプル テンプレート 画面 モックアップ',
    ownTemplates: 'このアプリのひな形',
    templateKinds: {
      screens: '画面の試作（プロトタイプ）',
      flows: '流れ',
      software: 'ソフトウェア',
      plans: 'アイデアと計画',
    },
  },
  zh: {
    fromTemplate: '从模板创建',
    fromTemplateHint: '所选模板会放在本页现有内容的下方。',
    startHint: '选一个图形开始，或从模板创建。',
    templateFinds: '原型 示例 样例 页面 线框图 模型',
    ownTemplates: '本应用的模板',
    templateKinds: { screens: '页面原型', flows: '流程', software: '软件', plans: '想法与计划' },
  },
};
