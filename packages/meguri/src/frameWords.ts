/** The words for the sizes that a frame can be given, in each language. */
import type { SizeGroup, SizeName } from './frameSizes';

export type FrameWords = {
  frameSize: string;
  turnFrame: string;
  sizeGroups: Readonly<Record<SizeGroup, string>>;
  sizeNames: Readonly<Record<SizeName, string>>;
};

export const FRAME_WORDS: Readonly<Record<'en' | 'ja' | 'zh', FrameWords>> = {
  en: {
    frameSize: 'Size of the frame',
    turnFrame: 'Swap width and height',
    sizeGroups: {
      papers: 'Paper',
      phones: 'Phones',
      tablets: 'Tablets',
      computers: 'Computers',
      posts: 'Pictures for the web',
    },
    sizeNames: {
      postcard: 'Postcard (JP)',
      card: 'Business card (JP)',
      square: 'Square post',
      tall: 'Tall post (4:5)',
      story: 'Story',
      link: 'Link preview',
      thumbnail: 'Video thumbnail',
    },
  },
  ja: {
    frameSize: 'フレームの大きさ',
    turnFrame: '縦と横を入れ替える',
    sizeGroups: {
      papers: '紙',
      phones: 'スマホ',
      tablets: 'タブレット',
      computers: 'パソコン',
      posts: 'Web と SNS の画像',
    },
    sizeNames: {
      postcard: 'はがき',
      card: '名刺',
      square: '正方形の投稿',
      tall: '縦長の投稿（4:5）',
      story: 'ストーリー',
      link: 'リンクの画像（OGP）',
      thumbnail: '動画のサムネイル',
    },
  },
  zh: {
    frameSize: '框架大小',
    turnFrame: '交换宽和高',
    sizeGroups: {
      papers: '纸张',
      phones: '手机',
      tablets: '平板',
      computers: '电脑',
      posts: '网页和社交媒体图片',
    },
    sizeNames: {
      postcard: '明信片（日本）',
      card: '名片（日本）',
      square: '方形帖子',
      tall: '竖版帖子（4:5）',
      story: '快拍',
      link: '链接预览图',
      thumbnail: '视频缩略图',
    },
  },
};
