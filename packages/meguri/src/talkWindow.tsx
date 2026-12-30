import { later } from './later';
import type { TalkProps } from './talkView';

export const TalkWindow = later<TalkProps>(() => import('./talkView'));
