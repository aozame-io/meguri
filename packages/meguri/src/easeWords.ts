/** What the editor says about how the speed of a motion goes, in each language. */
import type { NamedEase } from '@meguri-dev/core/internal';

import type { EaseChoice } from './easeRows';

export type EaseWords = {
  passageEases: Readonly<Record<NamedEase | EaseChoice, string>>;
  /** The points of the curve that one has made, across and up. */
  easePoint: (point: 1 | 2, axis: 'x' | 'y') => string;
  easeCurve: string;
  easeBounce: string;
};

export const EASE_WORDS: Readonly<Record<'en' | 'ja' | 'zh', EaseWords>> = {
  en: {
    passageEases: {
      out: 'Slower at the end',
      in: 'Slower at the start',
      both: 'Slower at both ends',
      even: 'Always the same',
      spring: 'Goes a little too far',
      back: 'Draws back first',
      backs: 'Draws back and goes too far',
      gentle: 'Gentle spring',
      quick: 'Quick spring',
      bouncy: 'Bouncy spring',
      curve: 'Your own curve',
      bounce: 'Your own spring',
    },
    easePoint: (point, axis) => `Point ${String(point)}, ${axis === 'x' ? 'time' : 'way'}`,
    easeCurve: 'Curve of the speed',
    easeBounce: 'Bounce',
  },
  ja: {
    passageEases: {
      out: '終わりをゆっくり',
      in: '始まりをゆっくり',
      both: '始まりと終わりをゆっくり',
      even: 'ずっと同じ速さ',
      spring: '少し行き過ぎて戻る',
      back: '一度引いてから動く',
      backs: '引いてから動き、行き過ぎて戻る',
      gentle: 'やわらかいばね',
      quick: '軽いばね',
      bouncy: 'よくはずむばね',
      curve: '曲線を自分で決める',
      bounce: 'ばねを自分で決める',
    },
    easePoint: (point, axis) => `点 ${String(point)} の${axis === 'x' ? '時間' : '進み'}`,
    easeCurve: '速さの曲線',
    easeBounce: 'はずみ',
  },
  zh: {
    passageEases: {
      out: '结尾放慢',
      in: '开头放慢',
      both: '开头和结尾放慢',
      even: '匀速',
      spring: '略微超出后返回',
      back: '先后退再移动',
      backs: '先后退，超出后返回',
      gentle: '柔和弹簧',
      quick: '轻快弹簧',
      bouncy: '强力弹簧',
      curve: '自定义曲线',
      bounce: '自定义弹簧',
    },
    easePoint: (point, axis) => `点 ${String(point)} 的${axis === 'x' ? '时间' : '进度'}`,
    easeCurve: '速度曲线',
    easeBounce: '弹性',
  },
};
