/** What the panel says about what copies of a component can have another of, in each language. */
import type { AskKind } from '@meguri-dev/core/internal';

export type AskWords = {
  asks: string;
  /** The fields for the names under which the copies are asked. */
  askFor: Readonly<Record<AskKind, string>>;
  /** Whether a copy can hold there what it likes. */
  isSlot: string;
  askHint: string;
};

export const ASK_WORDS: Readonly<Record<'en' | 'ja' | 'zh', AskWords>> = {
  en: {
    asks: 'What copies can change',
    askFor: {
      words: 'Its words, as',
      shown: 'Show or hide it, as',
      swap: 'Another component here, as',
    },
    isSlot: 'Copies put in here what they like',
    askHint: 'Type a name, such as “Label”. The panel of each copy has a field with it.',
  },
  ja: {
    asks: 'コピーで変えられるもの',
    askFor: {
      words: '文字を変える項目の名前',
      shown: '出す・隠す項目の名前',
      swap: '別の部品に替える項目の名前',
    },
    isSlot: 'コピーごとに好きなものを入れられる場所にする',
    askHint: '「ラベル」のような名前を入れると、コピーのパネルにその名前の欄が出ます。',
  },
  zh: {
    asks: '副本可以更改的内容',
    askFor: {
      words: '更改文字的属性名称',
      shown: '显示或隐藏的属性名称',
      swap: '换成其他组件的属性名称',
    },
    isSlot: '每个副本都可以在这里放入任意内容',
    askHint: '输入“标签”之类的名称后，每个副本的面板中都会出现同名的栏位。',
  },
};
